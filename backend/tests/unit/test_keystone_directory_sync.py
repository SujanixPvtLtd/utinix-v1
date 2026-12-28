"""Directory sync: a removal in the directory reaches the user's next request after a run (#83)."""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import timedelta

import httpx
import pytest

from tests.unit.test_keystone import CONFIG, client, setup, sign_in
from utinix.keystone import (
    SyncReport,
    group_paths,
    run_directory_sync,
    sync_directory,
)
from utinix.keystone.fakes import FakeDirectory, FakeDirectorySyncStore
from utinix.pulse.attributes import clean

ORG = CONFIG.org_id
HR = "KP00047"  # hr-staff: all-staff and hr at sign-in
PATHS = {"/all-staff": "all-staff", "/hr": "hr", "/north/billing": "commercial"}


def person(*groups: str) -> dict[str, frozenset[str]]:
    return {HR: frozenset(groups)}


async def groups_of(http: httpx.AsyncClient) -> list[str]:
    me = await http.get("/api/v1/me")
    assert me.status_code == 200
    return me.json()["flags"]["groups"]


async def test_a_group_removed_in_the_directory_is_gone_on_the_next_request() -> None:
    provider, sessions, keystone = setup()
    store = FakeDirectorySyncStore(sessions, PATHS)
    async with client(keystone) as http:
        await sign_in(http, provider, "hr-staff")
        assert await groups_of(http) == ["all-staff", "hr"]
        report = await sync_directory(ORG, FakeDirectory(person("/all-staff")), store)
        assert await groups_of(http) == ["all-staff"]
    assert report == SyncReport(synced=1, signed_out=0, unclear=0, complete=True)


async def test_someone_disabled_or_gone_is_signed_out_and_can_return() -> None:
    provider, sessions, keystone = setup()
    store = FakeDirectorySyncStore(sessions, PATHS)
    async with client(keystone) as first, client(keystone) as second:  # two browsers
        await sign_in(first, provider, "hr-staff")
        await sign_in(second, provider, "hr-staff")
        report = await sync_directory(ORG, FakeDirectory(), store)
        assert (await first.get("/api/v1/me")).status_code == 401
        assert (await second.get("/api/v1/me")).status_code == 401
        # Enabled again: the next sign-in just works, no status is left behind.
        await sign_in(first, provider, "hr-staff")
        assert (await first.get("/api/v1/me")).status_code == 200
    assert report == SyncReport(synced=0, signed_out=1, unclear=0, complete=True)


async def test_a_directory_outage_changes_nothing() -> None:
    provider, sessions, keystone = setup()
    store = FakeDirectorySyncStore(sessions, PATHS)
    async with client(keystone) as http:
        await sign_in(http, provider, "hr-staff")
        report = await sync_directory(ORG, FakeDirectory(down=True), store)
        assert await groups_of(http) == ["all-staff", "hr"]
    assert report == SyncReport(synced=0, signed_out=0, unclear=0, complete=False)


async def test_one_unclear_person_does_not_hold_back_the_others_removals() -> None:
    provider, sessions, keystone = setup()
    store = FakeDirectorySyncStore(sessions, PATHS)
    async with client(keystone) as first, client(keystone) as second:
        await sign_in(first, provider, "hr-staff")
        await sign_in(second, provider, "commercial-staff")
        subjects = sorted(await store.live_subjects(ORG))
        report = await sync_directory(ORG, FakeDirectory(unclear=frozenset(subjects[:1])), store)
        assert await store.live_subjects(ORG) == {subjects[0]}
    assert report == SyncReport(synced=0, signed_out=1, unclear=1, complete=True)


async def test_only_people_with_a_live_session_in_this_organisation_are_looked_up() -> None:
    provider, sessions, keystone = setup()
    store = FakeDirectorySyncStore(sessions, PATHS)
    assert await sync_directory(ORG, FakeDirectory(down=True), store) == SyncReport(0, 0, 0, True)
    async with client(keystone) as http:
        await sign_in(http, provider, "hr-staff")
    assert await store.live_subjects(uuid.uuid4()) == frozenset()
    assert await store.live_subjects(ORG) == {HR}
    sessions.now += timedelta(hours=9)
    assert await store.live_subjects(ORG) == frozenset()


def test_groups_with_the_same_last_name_stay_apart() -> None:
    claim = ["/north/billing", "/south/billing", "billing", "/", "", "/a//b", "/a\n", 7, None]
    assert group_paths(claim) == {"/north/billing", "/south/billing"}
    assert group_paths(["/" + "x" * 254, "/" + "x" * 255]) == {"/" + "x" * 254}


async def test_the_logs_carry_counts_and_nobody(caplog: pytest.LogCaptureFixture) -> None:
    provider, sessions, keystone = setup()
    async with client(keystone) as http:
        await sign_in(http, provider, "hr-staff")
    with caplog.at_level(logging.DEBUG, logger="utinix.keystone"):
        await sync_directory(ORG, FakeDirectory(), FakeDirectorySyncStore(sessions, PATHS))
    people, done = caplog.records
    assert done.getMessage() == "keystone.directory_sync.completed"
    # What is left once Pulse has dropped every field it does not know.
    assert clean(vars(people)) == {"utinix.outcome": "signed_out", "utinix.items": 1}
    assert HR not in repr([vars(r) for r in caplog.records])


class SignalsWhenDone(FakeDirectorySyncStore):
    done: asyncio.Event

    async def end_user_sessions(self, org_id: uuid.UUID, subject: str) -> int:
        ended = await super().end_user_sessions(org_id, subject)
        self.done.set()
        return ended


async def test_the_job_tries_again_after_an_outage_and_stops_when_told() -> None:
    provider, sessions, keystone = setup()
    store = SignalsWhenDone(sessions, PATHS)
    store.done = asyncio.Event()
    directory, stop = FakeDirectory(down=True), asyncio.Event()
    async with client(keystone) as http:
        await sign_in(http, provider, "hr-staff")
    interval = timedelta(milliseconds=5)
    job = asyncio.create_task(
        run_directory_sync(ORG, directory, store, interval=interval, stop=stop)
    )
    await asyncio.sleep(0.03)
    assert await store.live_subjects(ORG) == {HR}
    directory.down = False  # and they are not in it
    async with asyncio.timeout(5):
        await store.done.wait()
        stop.set()
        await job
    assert await store.live_subjects(ORG) == frozenset()


async def test_the_interval_must_be_positive() -> None:
    with pytest.raises(ValueError, match="positive"):
        await run_directory_sync(
            ORG, FakeDirectory(), FakeDirectorySyncStore(setup()[1]),
            interval=timedelta(0), stop=asyncio.Event(),
        )  # fmt: skip
