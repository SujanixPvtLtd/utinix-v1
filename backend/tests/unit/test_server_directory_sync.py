"""The directory sync in the API process: off by default, one task, a clean stop (#83)."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta
from typing import Any

import httpx
import pytest
import uvicorn

from utinix.relay import keycloak_directory
from utinix_server import directory_sync, main
from utinix_server.directory_sync import DirectorySync, directory_sync_from_env

ORG = uuid.uuid4()
KEYCLOAK = {
    "UTINIX_OIDC_ISSUER": "https://idp.test/realms/utinix",
    "UTINIX_OIDC_CLIENT_ID": "utinix-api",
    "UTINIX_OIDC_REDIRECT_URI": "https://utinix.test/auth/callback",
    "UTINIX_OIDC_SUBJECT_CLAIM": "employee_id",
    "UTINIX_ORG_ID": str(ORG),
}
ON = {
    **KEYCLOAK,
    "UTINIX_DATABASE_URL": "postgresql+psycopg://nobody@127.0.0.1:1/none",  # never opened
    "UTINIX_DIRECTORY_SYNC": "on",
    "UTINIX_DIRECTORY_CLIENT_ID": "utinix-directory-sync",
    "UTINIX_DIRECTORY_CLIENT_SECRET": "not-a-real-one",
}


def build(env: dict[str, str]) -> DirectorySync | None:
    config = main.keystone_config_from_env(env)
    return directory_sync_from_env(env, config, main._secret)  # pyright: ignore[reportPrivateUsage]


@pytest.mark.parametrize("value", [{}, {"UTINIX_DIRECTORY_SYNC": "off"}])
def test_it_is_off_by_default(value: dict[str, str]) -> None:
    assert build({**KEYCLOAK, **value}) is None
    assert build(value) is None  # dev identity, with no Keycloak


@pytest.mark.parametrize(
    "change",
    [
        {"UTINIX_DIRECTORY_SYNC": "1"},
        {"UTINIX_DATABASE_URL": ""},
        {"UTINIX_OIDC_ISSUER": ""},
        {"UTINIX_DIRECTORY_CLIENT_ID": ""},
        {"UTINIX_DIRECTORY_CLIENT_ID": "utinix-api"},  # the sign-in client
        {"UTINIX_DIRECTORY_CLIENT_SECRET": ""},
        {"UTINIX_DIRECTORY_SYNC_MINUTES": "0"},
        {"UTINIX_DIRECTORY_SYNC_MINUTES": "2.5"},
        {"UTINIX_DIRECTORY_LDAP": "no"},
    ],
    ids=str,
)
def test_a_bad_setting_stops_start_up(change: dict[str, str]) -> None:
    with pytest.raises(ValueError, match=r"UTINIX_|client of its own") as refused:
        build({**ON, **change})
    assert "not-a-real-one" not in str(refused.value)


@pytest.mark.parametrize(
    ("change", "attribute", "ldap", "minutes"),
    [
        ({}, "employee_id", True, 5),
        ({"UTINIX_OIDC_SUBJECT_CLAIM": "sub"}, None, True, 5),
        ({"UTINIX_DIRECTORY_SUBJECT_ATTRIBUTE": "staff_no"}, "staff_no", True, 5),
        ({"UTINIX_DIRECTORY_LDAP": "off", "UTINIX_DIRECTORY_SYNC_MINUTES": "15"},
         "employee_id", False, 15),
    ],
)  # fmt: skip
async def test_the_settings_reach_the_keycloak_client(
    monkeypatch: pytest.MonkeyPatch,
    change: dict[str, str],
    attribute: str | None,
    ldap: bool,
    minutes: int,
) -> None:
    seen: list[tuple[tuple[str, ...], dict[str, Any]]] = []
    real = keycloak_directory.KeycloakDirectory

    def client(*args: str, **options: Any) -> object:
        seen.append((args, options))
        return real(*args, **options)

    monkeypatch.setattr(directory_sync, "KeycloakDirectory", client)
    sync = build({**ON, **change})
    assert sync is not None
    assert (sync.org_id, sync.interval) == (ORG, timedelta(minutes=minutes))
    who = ("https://idp.test/realms/utinix", "utinix-directory-sync", "not-a-real-one")
    assert seen == [(who, {"subject_attribute": attribute, "ldap": ldap})]
    await sync.close()


class World:
    """The directory and the store in one, noting what the job does and when."""

    def __init__(self, *, stuck: bool = False) -> None:
        self.log: list[str] = []
        self.stuck = stuck
        self.read = asyncio.Event()

    async def live_subjects(self, org_id: uuid.UUID) -> frozenset[str]:
        assert org_id == ORG
        return frozenset({"KP1"})

    async def groups_of(self, subject: str) -> frozenset[str] | None:
        self.log.append("read")
        self.read.set()
        try:
            await asyncio.sleep(3600 if self.stuck else 0)
        finally:
            self.log.append("read ended")
        return frozenset({"/hr"})

    async def sync_groups(self, org_id: uuid.UUID, subject: str, groups: frozenset[str]) -> None:
        self.log.append("written")

    async def end_user_sessions(self, org_id: uuid.UUID, subject: str) -> int:
        raise AssertionError("nobody left")

    async def close(self) -> None:
        self.log.append("closed")


@pytest.mark.parametrize("stuck", [False, True], ids=["between runs", "in a run that hangs"])
async def test_main_runs_one_job_with_the_api_and_closes_it_last(
    monkeypatch: pytest.MonkeyPatch, stuck: bool
) -> None:
    world, apps = World(stuck=stuck), list[Any]()
    sync = DirectorySync(ORG, world, world, timedelta(hours=1), world.close)
    monkeypatch.setattr(directory_sync, "STOP_SECONDS", 0.05)
    monkeypatch.setattr(main.os, "environ", {})

    def built(*_: object) -> DirectorySync:
        return sync

    def serve(app: object, **_: object) -> None:
        apps.append(app)

    monkeypatch.setattr(main, "configure", built)
    monkeypatch.setattr(main, "directory_sync_from_env", built)
    monkeypatch.setattr(uvicorn, "run", serve)
    main.main()
    [app] = apps
    assert world.log == []  # nothing before the server starts

    async with app.router.lifespan_context(app):
        await asyncio.wait_for(world.read.wait(), 5)
        await asyncio.sleep(0.01)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            assert (await http.get("/api/v1/healthz")).status_code == 200
    ended = [] if stuck else ["written"]
    assert world.log == ["read", "read ended", *ended, "closed"]
