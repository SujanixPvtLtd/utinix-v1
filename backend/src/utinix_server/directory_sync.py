"""Start-up for Keystone's directory sync: one background task in the API process (#83, ADR 0011
decision 9). It is off unless ``UTINIX_DIRECTORY_SYNC=on``.

Environment, read once at start-up; a missing or bad value stops the API:
    UTINIX_DIRECTORY_SYNC               ``on`` or ``off`` (default)
    UTINIX_DIRECTORY_SYNC_MINUTES       minutes between two runs (default 5)
    UTINIX_DIRECTORY_CLIENT_ID          a Keycloak service account of its own (``view-users``)
    UTINIX_DIRECTORY_CLIENT_SECRET      its secret, or ``_FILE``: a file that holds it
    UTINIX_DIRECTORY_SUBJECT_ATTRIBUTE  the user attribute that holds Keystone's subject (default:
                                        ``UTINIX_OIDC_SUBJECT_CLAIM``; none when that is ``sub``)
    UTINIX_DIRECTORY_LDAP               ``on`` (default), or ``off`` for a realm with local users
                                        only

The API runs as one process, so there is one task. A second API would repeat the same changes.
How to set it up, and what to do when it logs a warning: docs/runbooks/directory-sync.md.

Owner: Keystone (Rajesh).
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import AsyncGenerator, Awaitable, Callable, Mapping
from dataclasses import dataclass
from datetime import timedelta
from typing import Final
from uuid import UUID

from utinix.keystone import KeystoneConfig
from utinix.keystone.directory import run_directory_sync
from utinix.keystone.ports import Directory, DirectorySyncStore
from utinix.relay.keycloak_directory import KeycloakDirectory
from utinix.vault import api as vault

_log = logging.getLogger("utinix.keystone.directory")
STOP_SECONDS: Final = 10.0  # a run gets this long to end; stopping between two people is safe


@dataclass(frozen=True, slots=True)
class DirectorySync:
    org_id: UUID
    directory: Directory
    store: DirectorySyncStore
    interval: timedelta
    close: Callable[[], Awaitable[None]]

    @contextlib.asynccontextmanager
    async def lifespan(self, _app: object) -> AsyncGenerator[None]:
        """The API's lifespan: the task starts with it and has ended before it does."""
        stop = asyncio.Event()
        task = asyncio.create_task(
            run_directory_sync(
                self.org_id, self.directory, self.store, interval=self.interval, stop=stop
            )
        )
        _log.info("keystone.directory_sync.started")
        try:
            yield
        finally:
            stop.set()
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(task, STOP_SECONDS)
            await self.close()
            _log.info("keystone.directory_sync.stopped")


def _switch(env: Mapping[str, str], name: str, default: str) -> bool:
    value = env.get(name, "").strip() or default
    if value not in ("on", "off"):
        raise ValueError(f"{name} must be on or off")
    return value == "on"


def directory_sync_from_env(
    env: Mapping[str, str],
    config: KeystoneConfig | None,
    secret: Callable[[Mapping[str, str], str], str | None],
) -> DirectorySync | None:
    """The job, or None when it is off. `config` is Keystone's own, for the realm and the org."""
    if not _switch(env, "UTINIX_DIRECTORY_SYNC", "off"):
        return None
    database_url = env.get("UTINIX_DATABASE_URL")
    if config is None or not database_url:
        raise ValueError("the directory sync needs UTINIX_OIDC_ISSUER and UTINIX_DATABASE_URL")
    client_id = env.get("UTINIX_DIRECTORY_CLIENT_ID", "").strip()
    client_secret = secret(env, "UTINIX_DIRECTORY_CLIENT_SECRET")
    if not client_id or not client_secret:
        raise ValueError("set UTINIX_DIRECTORY_CLIENT_ID and UTINIX_DIRECTORY_CLIENT_SECRET")
    if client_id == config.client_id:
        raise ValueError("the directory sync needs a Keycloak client of its own (view-users only)")
    minutes = env.get("UTINIX_DIRECTORY_SYNC_MINUTES", "").strip() or "5"
    if not minutes.isdecimal() or int(minutes) < 1:
        raise ValueError("UTINIX_DIRECTORY_SYNC_MINUTES must be a whole number from 1")
    claim = None if config.subject_claim == "sub" else config.subject_claim
    attribute = env.get("UTINIX_DIRECTORY_SUBJECT_ATTRIBUTE", "").strip() or claim
    ldap = _switch(env, "UTINIX_DIRECTORY_LDAP", "on")
    engine = vault.create_engine(database_url)
    keycloak = KeycloakDirectory(
        config.issuer, client_id, client_secret, subject_attribute=attribute, ldap=ldap
    )

    async def close() -> None:
        await keycloak.aclose()
        await engine.dispose()

    store = vault.create_session_store(engine)
    return DirectorySync(config.org_id, keycloak, store, timedelta(minutes=int(minutes)), close)
