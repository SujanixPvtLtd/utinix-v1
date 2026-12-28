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

If the directory cannot be reached the run stops and changes nothing more: an outage is not a
removal. If it answers but cannot say who one person is, only that person is passed over, so one
bad record does not hold back everyone else's removals.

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
    complete: bool  # False: the directory or the store failed part of the way


async def sync_directory(
    org_id: UUID, directory: Directory, store: DirectorySyncStore
) -> SyncReport:
    """One run over everyone who is signed in. Logs counts only, never who (I-1)."""
    synced = signed_out = unclear = 0
    complete = True
    try:
        for subject in sorted(await store.live_subjects(org_id)):
            try:
                groups = await directory.groups_of(subject)
            except LookupError:
                unclear += 1
                continue
            if groups is None:
                await store.end_user_sessions(org_id, subject)
                signed_out += 1
            else:
                await store.sync_groups(org_id, subject, group_paths(groups))
                synced += 1
    except ConnectionError:
        complete = False
    # One event per count: Pulse keeps only the fields on its allowlist.
    for outcome, people in (("synced", synced), ("signed_out", signed_out), ("unclear", unclear)):
        if people:
            extra = {"utinix.outcome": outcome, "utinix.items": people}
            level = logging.WARNING if outcome == "unclear" else logging.INFO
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
        await sync_directory(org_id, directory, store)
        try:
            await asyncio.wait_for(stop.wait(), interval.total_seconds())
        except TimeoutError:
            continue


__all__ = [
    "Directory",
    "DirectorySyncStore",
    "SyncReport",
    "group_paths",
    "run_directory_sync",
    "sync_directory",
]
