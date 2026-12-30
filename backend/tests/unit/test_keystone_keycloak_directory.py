"""Keycloak's Admin API behind the directory sync: who is there, who is not, and when it cannot
tell (#83). An `httpx.MockTransport` plays Keycloak. `None` signs people out, so any doubt is an
error."""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass, field

import httpx
import pytest

from utinix.relay.keycloak_directory import KeycloakDirectory

ISSUER = "https://idp.test/realms/utinix"
USERS = "/admin/realms/utinix/users"
LOCAL: dict[str, object] = {"id": "kc-1", "enabled": True, "attributes": {"employee_id": ["KP1"]}}
PERSON: dict[str, object] = {**LOCAL, "federationLink": "ldap-1"}
OTHER: dict[str, object] = {"id": "kc-9", "attributes": {"employee_id": ["KP9"]}}


@dataclass
class Keycloak:
    """A realm with `users`; `groups` are the paths of whoever is asked about."""

    users: list[dict[str, object]] = field(default_factory=lambda: [dict(PERSON)])
    groups: list[str] = field(default_factory=lambda: ["/hr", "/north/billing"])
    answer: Callable[[httpx.Request], httpx.Response | None] = lambda _: None
    tokens: int = 0
    seen: list[httpx.Request] = field(default_factory=list[httpx.Request])

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        special = self.answer(request)
        if special is not None:
            return special
        path, query = request.url.path, request.url.params
        if path == "/realms/utinix/protocol/openid-connect/token":
            self.tokens += 1
            return httpx.Response(200, json={"access_token": f"t{self.tokens}", "expires_in": 60})
        if path == USERS:
            found = [u for u in self.users if "KP1" in str(u)] if "q" in query else self.users
            return httpx.Response(200, json=found)
        if path.endswith("/groups"):
            first = int(query["first"])
            page = self.groups[first : first + int(query["max"])]
            return httpx.Response(200, json=[{"path": p} for p in page])
        if path.endswith("/credentials"):
            return httpx.Response(200, json=[])
        found = [u for u in self.users if path == f"{USERS}/{u['id']}"]
        gone = httpx.Response(404, json={"error": "User not found"})
        return httpx.Response(200, json=found[0]) if found else gone


def directory(keycloak: Keycloak, attribute: str | None = "employee_id") -> KeycloakDirectory:
    return KeycloakDirectory(
        ISSUER, "sync", "not-a-real-one",
        subject_attribute=attribute, transport=httpx.MockTransport(keycloak.handle),
    )  # fmt: skip


async def test_an_enabled_person_has_their_full_group_paths() -> None:
    assert await directory(Keycloak()).groups_of("KP1") == {"/hr", "/north/billing"}


async def test_groups_are_read_to_the_last_page() -> None:
    paths = [f"/g{n}" for n in range(250)]
    assert await directory(Keycloak(groups=paths)).groups_of("KP1") == set(paths)


async def test_the_subject_can_be_keycloaks_own_id() -> None:
    by_id = directory(Keycloak(), attribute=None)
    assert await by_id.groups_of("kc-1") == {"/hr", "/north/billing"}
    assert await by_id.groups_of("kc-2") is None


async def test_a_disabled_or_missing_person_is_none() -> None:
    assert await directory(Keycloak(users=[{**PERSON, "enabled": False}])).groups_of("KP1") is None
    assert await directory(Keycloak(users=[OTHER])).groups_of("KP1") is None


@pytest.mark.parametrize(("enabled", "good"), [(True, 0), (True, 1), (False, 0)])
async def test_with_ldap_down_only_a_local_person_is_believed(enabled: bool, good: int) -> None:
    def ldap_down(request: httpx.Request) -> httpx.Response | None:  # after `good` reads
        reads = [r for r in keycloak.seen if r.url.path.endswith("/credentials")]
        return httpx.Response(500) if request in reads[good:] else None

    keycloak = Keycloak([{**PERSON, "enabled": enabled}], groups=[], answer=ldap_down)
    with pytest.raises(ConnectionError):
        await directory(keycloak).groups_of("KP1")
    assert any(r.url.path.endswith("/groups") for r in keycloak.seen) == (good > 0)
    keycloak.users = [{**LOCAL, "enabled": enabled}]
    assert await directory(keycloak).groups_of("KP1") == (frozenset() if enabled else None)


async def test_a_misspelt_attribute_is_an_error_not_everyone_gone() -> None:
    with pytest.raises(ConnectionError):
        await directory(Keycloak(users=[OTHER]), "employe_id").groups_of("KP1")


@pytest.mark.parametrize("held", [{"employee_id": ["KP10"]}, {"employee_id": ["KP1", "KP2"]}, {}])
async def test_a_near_match_is_unclear_not_gone(held: dict[str, list[str]]) -> None:
    other = {**PERSON, "attributes": held, "username": "KP1"}
    with pytest.raises(LookupError):
        await directory(Keycloak(users=[other])).groups_of("KP1")


@pytest.mark.parametrize("subject", ['KP1" x:"y', "KP1\\"])
async def test_a_subject_that_would_change_the_search_is_never_sent(subject: str) -> None:
    keycloak = Keycloak()
    with pytest.raises(LookupError):
        await directory(keycloak).groups_of(subject)
    assert not keycloak.seen


@pytest.mark.parametrize("attribute", ["employee_id", None])
async def test_an_account_that_sees_nobody_is_an_error_not_everyone_gone(
    attribute: str | None,
) -> None:
    with pytest.raises(ConnectionError):
        await directory(Keycloak(users=[]), attribute).groups_of("KP1")


async def test_two_people_with_one_employee_id_is_unclear_not_an_outage() -> None:
    with pytest.raises(LookupError):
        await directory(Keycloak(users=[PERSON, {**PERSON, "id": "kc-2"}])).groups_of("KP1")


async def test_one_token_serves_many_lookups_and_a_rejected_one_is_replaced_once() -> None:
    keycloak = Keycloak()
    reader = directory(keycloak)
    await reader.groups_of("KP1")
    await reader.groups_of("KP1")
    assert keycloak.tokens == 1

    def reject_the_first(request: httpx.Request) -> httpx.Response | None:
        old = request.headers.get("authorization") == "Bearer t1"
        return httpx.Response(401) if old else None

    keycloak.answer = reject_the_first
    assert await reader.groups_of("KP1") is not None
    assert keycloak.tokens == 2
    keycloak.answer = lambda r: httpx.Response(401) if r.url.path == USERS else None
    with pytest.raises(ConnectionError):
        await reader.groups_of("KP1")


def answers(status: int, content: bytes = b"{}") -> Callable[[httpx.Request], httpx.Response]:
    def answer(_: httpx.Request) -> httpx.Response:
        return httpx.Response(status, content=content)

    return answer


def unreachable(request: httpx.Request) -> httpx.Response:
    raise httpx.ConnectError("refused", request=request)


@pytest.mark.parametrize("attribute", ["employee_id", None])
@pytest.mark.parametrize("where", ["/token", "the user", "/groups", "/credentials"])
@pytest.mark.parametrize(
    "answer",
    [
        unreachable,
        answers(403),
        answers(500),
        answers(404),
        answers(404, b"<html>"),
        answers(200, b"<html>"),
        answers(200, b"[7]"),
    ],
    ids=["unreachable", "403", "500", "404", "404-html", "not-json", "odd"],
)
async def test_any_unclear_answer_is_an_error_and_logs_nobody(
    where: str,
    attribute: str | None,
    answer: Callable[[httpx.Request], httpx.Response],
    caplog: pytest.LogCaptureFixture,
) -> None:
    end = where if where != "the user" else USERS if attribute else "/kc-1"
    keycloak = Keycloak(answer=lambda r: answer(r) if r.url.path.endswith(end) else None)
    with caplog.at_level(logging.DEBUG, logger="utinix"), pytest.raises(ConnectionError):
        await directory(keycloak, attribute).groups_of("KP1" if attribute else "kc-1")
    logged = " ".join(repr(vars(record)) for record in caplog.records)
    assert "relay.directory.failed" in logged
    assert "KP1" not in logged
    assert "kc-1" not in logged
    assert "not-a-real-one" not in logged


@pytest.mark.parametrize("issuer", ["https://idp.test", "https://idp.test/realms/", "/realms/x"])
def test_an_issuer_that_is_not_a_realm_is_refused(issuer: str) -> None:
    with pytest.raises(ValueError, match="realms"):
        KeycloakDirectory(issuer, "sync", "s")
