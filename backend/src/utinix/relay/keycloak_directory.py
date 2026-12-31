"""Keycloak's people and groups, for Keystone's directory sync (its `Directory` port, #83).

Reads the Admin REST API as a service account that may only view users: the `view-users` role of
the realm's `realm-management` client, and `kc-admin-api` as a default client scope, without which
Keycloak 26.8.2 and later answer 401. It never writes. Nothing here logs who was looked up, a token
or a response body (I-1).

`ConnectionError` means "could not find out", so the sync changes nothing. `None` means Keycloak
answered that the person is disabled or not there, and the sync then ends their sessions; so
every answer that is not clearly one or the other is an error. A 404 counts only in Keycloak's own
words, since a proxy that hides the Admin API says 404 too. `LookupError` is a doubt about a single
person, such as two users with the same subject: the sync passes over them and goes on.

With LDAP down Keycloak still answers 200, but may call people disabled, leave out their groups or
leave them out altogether. Only reading an LDAP person's credentials fails (500 on 26.8.2;
undocumented, so check it at each upgrade). So someone missing counts as gone only once LDAP has
answered for another person and they are still missing (ADR 0011 decision 9).

Owner: Relay (Joel), for Keystone (Rajesh).
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable, Mapping
from typing import Final, cast
from urllib.parse import quote, urlsplit

import httpx

_log = logging.getLogger("utinix.relay.directory")
_TIMEOUT: Final = httpx.Timeout(10.0, connect=5.0)
_PAGE: Final = 100
_PAGES: Final = 20  # of one person's groups; more means the server ignores `first`
_UNAUTHORIZED: Final = 401
_NOT_FOUND: Final = 404
_EARLY: Final = 30.0  # seconds before its expiry that a token is replaced


class KeycloakDirectory:
    """`Directory` over one Keycloak realm.

    `subject_attribute` is the user attribute Keystone takes as the subject (`employee_id`);
    None when the subject is Keycloak's own user id (the `sub` claim). `ldap=False` is for a realm
    whose people are all Keycloak's own, where nobody is there to show that LDAP answers.
    """

    def __init__(  # noqa: PLR0913 - keyword-only past the credentials
        self,
        issuer: str,
        client_id: str,
        client_secret: str,
        *,
        subject_attribute: str | None = None,
        ldap: bool = True,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        issuer = issuer.rstrip("/")
        base, found, realm = issuer.rpartition("/realms/")
        if not found or not realm or not urlsplit(base).netloc:
            raise ValueError("a Keycloak issuer ends in /realms/<realm>")
        self._token_url = f"{issuer}/protocol/openid-connect/token"
        self._users = f"{base}/admin/realms/{realm}/users"
        self._auth = httpx.BasicAuth(client_id, client_secret)
        self._attribute = subject_attribute
        self._ldap = ldap
        self._http = httpx.AsyncClient(timeout=_TIMEOUT, transport=transport)
        self._clock = clock
        self._token: tuple[str, float] | None = None  # the token, and when to replace it

    async def groups_of(self, subject: str) -> frozenset[str] | None:
        find = self._by_attribute if self._attribute else self._by_id
        user = await find(subject)
        if user is None:
            await self._check_a_miss()
            user = await find(subject)  # again: LDAP may have come back between the two
        if user is None:
            return None
        key, enabled = user.get("id"), user.get("enabled")
        if not isinstance(key, str) or not isinstance(enabled, bool):
            raise self._odd("user")
        await self._ldap_answers(user, key)  # before: Keycloak would cache an outage's empty list
        if not enabled:
            return None
        groups = await self._groups(key)
        await self._ldap_answers(user, key)  # after: an outage during that read shows too
        return groups

    async def _ldap_answers(self, user: Mapping[str, object], key: str) -> None:
        if user.get("federationLink"):
            self._list(await self._get(f"{self._users}/{key}/credentials"))

    async def _by_id(self, subject: str) -> Mapping[str, object] | None:
        response = await self._get(f"{self._users}/{quote(subject, safe='')}")
        if response.status_code != _NOT_FOUND:
            return self._object(response)
        body = self._json(response)
        said = cast("dict[str, object]", body).get("error") if isinstance(body, dict) else None
        if said != "User not found":
            raise self._odd("not_found", _NOT_FOUND)
        return None

    async def _by_attribute(self, subject: str) -> Mapping[str, object] | None:
        if '"' in subject or "\\" in subject:
            raise LookupError("this subject cannot be searched for")
        params = {"q": f'{self._attribute}:"{subject}"', "max": _PAGE, "exact": "true"}
        users = self._list(await self._get(self._users, params))
        # Keycloak's match is by its own rules (case, quoting); only an equal value is this person.
        same = [u for u in users if self._attribute_of(u) == [subject]]
        if len(same) > 1:
            _log.warning("relay.directory.failed", extra={"error.type": "duplicate_subject"})
            raise LookupError("the directory has more than one user for this subject")
        if users and not same:  # another case, two values, or the attribute is hidden from us
            _log.warning("relay.directory.failed", extra={"error.type": "no_clean_match"})
            raise LookupError("the directory has no clear match for this subject")
        return same[0] if same else None

    def _attribute_of(self, user: Mapping[str, object]) -> object:
        attributes = user.get("attributes")
        if not isinstance(attributes, dict):
            return None
        return cast("dict[str, object]", attributes).get(self._attribute or "")

    async def _check_a_miss(self) -> None:
        """An error unless "not there" can be believed. Without the right role, or with a misspelt
        attribute, an empty list must not read as "everyone has left"; nor may an LDAP outage, so
        one person of each LDAP provider in the list has to be readable."""
        users = self._list(await self._get(self._users, {"max": _PAGE}))
        if not any(not self._attribute or self._attribute_of(u) for u in users):
            raise self._odd("no_users_visible")
        people = {str(u["federationLink"]): u for u in users if u.get("federationLink")}
        if self._ldap and not people:
            raise self._odd("no_ldap_users_visible")
        for user in people.values():
            await self._ldap_answers(user, str(user.get("id")))

    async def _groups(self, key: str) -> frozenset[str]:
        paths: list[str] = []
        for _ in range(_PAGES):
            params = {"first": len(paths), "max": _PAGE}
            page = self._list(await self._get(f"{self._users}/{key}/groups", params))
            for group in page:
                path = group.get("path")
                if not isinstance(path, str):
                    raise self._odd("group")
                paths.append(path)
            if len(page) < _PAGE:
                return frozenset(paths)
        raise self._odd("too_many_groups")

    async def _get(self, url: str, params: Mapping[str, str | int] | None = None) -> httpx.Response:
        """A GET as the service account; a rejected token is replaced once. 404 is returned."""
        for fresh in (False, True):
            token = await self._access_token(fresh=fresh)
            response = await self._send(
                self._http.build_request(
                    "GET", url, params=params, headers={"Authorization": f"Bearer {token}"}
                )
            )
            if response.status_code != _UNAUTHORIZED:
                break
        if not response.is_success and response.status_code != _NOT_FOUND:
            raise self._odd("status", response.status_code)
        return response

    async def _access_token(self, *, fresh: bool) -> str:
        if self._token is not None and not fresh and self._clock() < self._token[1]:
            return self._token[0]
        asked = self._clock()
        response = await self._send(
            self._http.build_request(
                "POST", self._token_url, data={"grant_type": "client_credentials"}
            ),
            self._auth,
        )
        if not response.is_success:
            raise self._odd("token_refused", response.status_code)
        body = self._object(response)
        token, seconds = body.get("access_token"), body.get("expires_in")
        if not isinstance(token, str) or type(seconds) is not int:  # a bool is an int too
            raise self._odd("token")
        self._token = (token, asked + max(0.0, seconds - _EARLY))
        return token

    async def _send(
        self, request: httpx.Request, auth: httpx.BasicAuth | None = None
    ) -> httpx.Response:
        try:
            return await self._http.send(request, auth=auth)
        except httpx.HTTPError as failure:
            raise self._odd(type(failure).__name__) from failure

    def _json(self, response: httpx.Response) -> object:
        try:
            return response.json()
        except ValueError as failure:
            raise self._odd("not_json") from failure

    def _object(self, response: httpx.Response) -> Mapping[str, object]:
        body = self._json(response)
        if not response.is_success or not isinstance(body, dict):
            raise self._odd("shape", response.status_code)
        return cast("dict[str, object]", body)

    def _list(self, response: httpx.Response) -> list[Mapping[str, object]]:
        body = self._json(response)
        if not response.is_success or not isinstance(body, list):
            raise self._odd("shape", response.status_code)
        items = cast("list[object]", body)
        if not all(isinstance(i, dict) for i in items):
            raise self._odd("shape")
        return cast("list[Mapping[str, object]]", items)

    def _odd(self, kind: str, status: int | None = None) -> ConnectionError:
        extra = {"error.type": kind, "http.response.status_code": status}
        _log.warning("relay.directory.failed", extra=extra)
        return ConnectionError("the directory could not be read")

    async def aclose(self) -> None:
        await self._http.aclose()
