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
ADMIN: dict[str, object] = {"id": "kc-9", "attributes": {"employee_id": ["KP9"]}}
OTHER: dict[str, object] = {**ADMIN, "federationLink": "ldap-1"}


@dataclass
class Keycloak:
    """A realm with `users`; `groups` are the paths of whoever is asked about."""

    users: list[dict[str, object]] = field(default_factory=lambda: [dict(PERSON)])
    groups: list[str] = field(default_factory=lambda: ["/hr", "/north/billing"])
    answer: Callable[[httpx.Request], httpx.Response | None] = lambda _: None
    tokens: int = 0
    lifetime: object = 60
    seen: list[httpx.Request] = field(default_factory=list[httpx.Request])

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        special = self.answer(request)
        if special is not None:
            return special
        path, query = request.url.path, request.url.params
        if path == "/realms/utinix/protocol/openid-connect/token":
            self.tokens += 1
            return httpx.Response(
                200, json={"access_token": f"t{self.tokens}", "expires_in": self.lifetime}
            )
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


def directory(
    keycloak: Keycloak,
    attribute: str | None = "employee_id",
    *,
    ldap: bool = True,
    clock: Callable[[], float] = lambda: 0.0,
) -> KeycloakDirectory:
    return KeycloakDirectory(
        ISSUER, "sync", "not-a-real-one",
        subject_attribute=attribute, ldap=ldap, clock=clock,
        transport=httpx.MockTransport(keycloak.handle),
    )  # fmt: skip


async def test_an_enabled_person_has_their_full_group_paths() -> None:
    assert await directory(Keycloak()).groups_of("KP1") == {"/hr", "/north/billing"}


async def test_groups_are_read_to_the_last_page() -> None:
    paths = [f"/g{n}" for n in range(250)]
    assert await directory(Keycloak(groups=paths)).groups_of("KP1") == set(paths)


async def test_a_server_that_repeats_one_page_of_groups_is_an_error() -> None:
    page = [{"path": f"/g{n}"} for n in range(100)]
    same = Keycloak(
        answer=lambda r: httpx.Response(200, json=page) if r.url.path.endswith("/groups") else None
    )
    with pytest.raises(ConnectionError):
        await directory(same).groups_of("KP1")
    assert len(same.seen) < 30


async def test_the_search_is_quoted_and_exact() -> None:
    """Keycloak reads the subject as one value only when it is quoted (checked on 26.8.2)."""
    keycloak = Keycloak()
    await directory(keycloak).groups_of("KP1")
    [search] = [r.url.params for r in keycloak.seen if "q" in r.url.params]
    assert (search["q"], search["exact"]) == ('employee_id:"KP1"', "true")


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


@pytest.mark.parametrize("attribute", ["employee_id", None])
async def test_someone_missing_during_an_ldap_outage_is_not_gone(attribute: str | None) -> None:
    subject = "KP1" if attribute else "kc-1"
    down = Keycloak([OTHER], answer=lambda r: answers(500)(r) if "/cred" in r.url.path else None)
    with pytest.raises(ConnectionError):  # another LDAP person cannot be read
        await directory(down, attribute).groups_of(subject)
    with pytest.raises(ConnectionError):  # Keycloak shows no LDAP person at all, only its own
        await directory(Keycloak([ADMIN]), attribute).groups_of(subject)
    assert await directory(Keycloak([ADMIN]), attribute, ldap=False).groups_of(subject) is None


async def test_someone_missing_only_until_ldap_is_back_is_not_gone() -> None:
    def back(request: httpx.Request) -> None:  # LDAP answers from the first credentials read on
        if request.url.path.endswith("/credentials"):
            keycloak.users = [OTHER, PERSON]

    keycloak = Keycloak([OTHER], answer=back)
    assert await directory(keycloak).groups_of("KP1") == {"/hr", "/north/billing"}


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


async def test_a_token_is_replaced_shortly_before_it_expires() -> None:
    now, keycloak = [0.0], Keycloak()
    reader = directory(keycloak, clock=lambda: now[0])
    for at, tokens in ((0.0, 1), (29.0, 1), (31.0, 2)):  # it lasts 60 s, less 30 s to spare
        now[0] = at
        await reader.groups_of("KP1")
        assert keycloak.tokens == tokens


async def test_a_token_with_a_nonsense_lifetime_is_an_error() -> None:
    with pytest.raises(ConnectionError):
        await directory(Keycloak(lifetime=True)).groups_of("KP1")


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
    assert not [secret for secret in ("KP1", "kc-1", "not-a-real-one") if secret in logged]


async def test_a_refusal_is_logged_with_its_http_status(caplog: pytest.LogCaptureFixture) -> None:
    refusing = Keycloak(answer=lambda r: answers(403)(r) if r.url.path == USERS else None)
    with caplog.at_level(logging.WARNING, logger="utinix"), pytest.raises(ConnectionError):
        await directory(refusing).groups_of("KP1")
    assert vars(caplog.records[-1])["http.response.status_code"] == 403


@pytest.mark.parametrize("issuer", ["https://idp.test", "https://idp.test/realms/", "/realms/x"])
def test_an_issuer_that_is_not_a_realm_is_refused(issuer: str) -> None:
    with pytest.raises(ValueError, match="realms"):
        KeycloakDirectory(issuer, "sync", "s")
