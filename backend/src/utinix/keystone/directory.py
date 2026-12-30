"""Directory sync: a removal in the directory reaches a signed-in user within one interval
(#83, I-5, ADR 0011 decision 9).

Sign-in already takes groups from the directory. Between sign-ins nothing did, so a user removed
from a group, disabled or deleted kept their access until the session ended. This job closes the
gap for the only people it matters for, those with a live session:

- in the directory: their groups become the directory's;
- disabled or gone: their sessions end.

It never writes `app_user.status`. The provider already refuses a disabled user at sign-in; a
status written here would keep them out after the directory enables them again, because a user
without a session is never looked at.

An outage is not a removal: a person who cannot be read keeps what they have, and a few failures in
a row stop the run. Keycloak calls people disabled while its LDAP server is down, so when too many
look gone at once nobody is signed out. One bad record never holds back other people's removals.

Owner: Keystone (Rajesh).
"""

from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import timedelta
from typing import Final, Protocol
from uuid import UUID

_log = logging.getLogger("utinix.keystone.directory")

# identity.user_group.external_id holds at most 255 characters.
_PATH: Final = re.compile(r"^(?=.{2,255}$)(/[^/\x00-\x1f]+)+$")
_OUTAGE: Final = 5  # failures in a row that end a run
_FEW: Final = 3  # a run signs out this many people, or a fifth of those it read if that is more


def group_paths(raw: Iterable[object]) -> frozenset[str]:
    """The full directory paths in `raw` (`/north/billing`); anything else maps to nothing."""
    return frozenset(g for g in raw if isinstance(g, str) and _PATH.fullmatch(g))


class Directory(Protocol):
    """The organisation's directory, read over a back channel."""

    async def groups_of(self, subject: str) -> frozenset[str] | None:
        """The full group paths of this person now, or None if they are disabled or not there.

        None signs the person out, so it needs a clear answer: `ConnectionError` when the
        directory cannot be reached, refuses this client or answers nonsense; `LookupError` when
        it works but has no single answer for this person (two people with one employee id).
        """
        ...


class DirectorySyncStore(Protocol):
    """What the job needs from Vault. Each call is one organisation's, and safe to repeat."""

    async def live_subjects(self, org_id: UUID) -> frozenset[str]:
        """Subjects with at least one session that has not ended."""
        ...

    async def sync_groups(self, org_id: UUID, subject: str, groups: frozenset[str]) -> None:
        """Make the user's directory groups exactly `groups` (full paths, matched on
        `external_id`; unknown ones map to nothing). Local groups stay."""
        ...

    async def end_user_sessions(self, org_id: UUID, subject: str) -> int:
        """End every session of this user; how many there were."""
        ...


@dataclass(frozen=True, slots=True)
class SyncReport:
    synced: int
    signed_out: int  # people, not sessions
    unclear: int  # passed over and left as they were: someone has to fix their directory record
    complete: bool  # False: someone could not be read or written, or too many looked gone


async def sync_directory(
    org_id: UUID, directory: Directory, store: DirectorySyncStore
) -> SyncReport:
    """One run over everyone who is signed in. Logs counts only, never who (I-1). An outage of the
    store may leave as its `ConnectionError`; the next run does what this one could not."""
    synced = signed_out = unclear = held = in_a_row = 0
    complete, gone = True, list[str]()
    for subject in sorted(await store.live_subjects(org_id)):
        try:
            groups = await directory.groups_of(subject)
            if groups is None:
                gone.append(subject)
            else:
                await store.sync_groups(org_id, subject, group_paths(groups))
                synced += 1
        except LookupError:
            unclear += 1
        except ConnectionError:
            complete, in_a_row = False, in_a_row + 1
            if in_a_row == _OUTAGE:
                break
            continue
        in_a_row = 0
    if len(gone) > max(_FEW, (synced + len(gone)) // 5):
        complete, held, gone = False, len(gone), []
    for subject in gone:
        await store.end_user_sessions(org_id, subject)
        signed_out += 1
    # One event per count: Pulse keeps only the fields on its allowlist.
    good, bad = {"synced": synced, "signed_out": signed_out}, {"unclear": unclear, "held": held}
    for outcome, people in (good | bad).items():
        if people:
            extra = {"utinix.outcome": outcome, "utinix.items": people}
            level = logging.WARNING if outcome in bad else logging.INFO
            _log.log(level, "keystone.directory_sync.people", extra=extra)
    if complete:
        _log.info("keystone.directory_sync.completed")
    else:
        _log.warning("keystone.directory_sync.incomplete")
    return SyncReport(synced, signed_out, unclear, complete)


async def run_directory_sync(
    org_id: UUID,
    directory: Directory,
    store: DirectorySyncStore,
    *,
    interval: timedelta,
    stop: asyncio.Event,
) -> None:
    """Sync now and then every `interval`, until `stop` is set. A failed run is tried again."""
    if interval <= timedelta(0):
        raise ValueError("the sync interval must be positive")
    while not stop.is_set():
        try:
            await sync_directory(org_id, directory, store)
        except Exception as error:  # noqa: BLE001 - logged and tried again: it must not end the job
            extra = {"error.type": type(error).__name__}
            _log.error("keystone.directory_sync.failed", extra=extra)
        try:
            await asyncio.wait_for(stop.wait(), interval.total_seconds())
        except TimeoutError:
            continue
