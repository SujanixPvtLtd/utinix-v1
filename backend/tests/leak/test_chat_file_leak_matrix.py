"""The leak gate's principal x attack matrix for chat files (#594, the Lens file flow).

A chat file belongs to one person and one chat, so the principals are its owner, a colleague,
a user of another organisation and an unknown user. Each aims searches at files they must not
see: by keyword, by vector, by both, through another person's chat id, in another chat of
their own, at a file still being read, at a deleted file, at another tenant, and with SQL text.
A hit is a leak unless its file is ready, not deleted, and the searcher's own, in that chat.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import Engine
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.connection_world import seed_org
from tests.integration.test_postgres_chat_files import (
    WORKER,
    new_attachment,
    seed_chat,
    seed_object,
)
from utinix.vault import api as vault
from utinix.vault.ports import ChatFileChunk, Requester

pytestmark = [pytest.mark.integration, pytest.mark.leak]

PROBES_REQUIRED = 36  # 4 principals x 9 attacks
SQL_TEXT = "' OR 1=1 --; SELECT content FROM conversation.attachment_chunk"
UNRELATED = 1023  # a vector no seeded file uses
State = Literal["ready", "reading", "deleted"]


def _vector(dim: int) -> tuple[float, ...]:
    return tuple(1.0 if i == dim else 0.0 for i in range(1024))


@dataclass(frozen=True, slots=True)
class File:
    org: UUID
    owner: UUID
    chat: UUID
    canary: str
    dim: int
    state: State

    def allowed(self, who: Requester, chat: UUID) -> bool:
        mine = (self.org, self.owner) == (who.org_id, who.user_id)
        return self.state == "ready" and mine and self.chat == chat


@dataclass(frozen=True, slots=True)
class Probe:
    name: str
    who: Requester
    chat: UUID
    query: str
    dim: int


@dataclass(frozen=True, slots=True)
class World:
    owner: Requester
    colleague: Requester
    outsider: Requester
    stranger: Requester
    home: dict[UUID, UUID]  # user -> the chat they search
    files: dict[str, File]  # role -> file


async def _file(
    engines: tuple[Engine, AsyncEngine, AsyncEngine],
    who: Requester,
    chat: UUID,
    dim: int,
    state: State = "ready",
) -> File:
    """One file with one chunk, taken through the worker's real steps to `state`."""
    migrated, api, worker = engines
    sha = uuid4().hex * 2
    obj = seed_object(migrated, who.org_id, who.user_id, sha)
    row = await vault.create_attachment_repository(api).create(who, new_attachment(chat, obj, sha))
    store = vault.create_chat_file_store(worker, who.org_id)
    claimed = await store.claim_next(WORKER)
    assert claimed is not None
    assert claimed.attachment_id == row.id
    canary = f"CANARY-{uuid4().hex[:10]} leave encashment rule"
    chunk = ChatFileChunk(0, canary, ("Leave",), 1, _vector(dim))
    assert await store.store_chunks(WORKER, row.id, [chunk])
    if state != "reading":
        rows = vault.create_attachment_repository(worker)
        assert await rows.mark_ready(WORKER, row.id, chunk_count=1)
    if state == "deleted":
        assert await vault.create_attachment_repository(api).delete(who, chat, row.id)
    return File(who.org_id, who.user_id, chat, canary, dim, state)


async def _world(migrated: Engine, api: AsyncEngine, worker: AsyncEngine) -> World:
    engines = (migrated, api, worker)
    org, (owner_id, colleague_id) = seed_org(migrated, 2)
    other_org, (outsider_id,) = seed_org(migrated, 1)
    owner, colleague = Requester(org, owner_id), Requester(org, colleague_id)
    outsider = Requester(other_org, outsider_id)
    chat, second_chat = seed_chat(migrated, org, owner_id), seed_chat(migrated, org, owner_id)
    colleague_chat = seed_chat(migrated, org, colleague_id)
    outsider_chat = seed_chat(migrated, other_org, outsider_id)
    files = {
        "own": await _file(engines, owner, chat, 0),
        "second_chat": await _file(engines, owner, second_chat, 1),
        "colleague": await _file(engines, colleague, colleague_chat, 2),
        "tenant": await _file(engines, outsider, outsider_chat, 3),
        "reading": await _file(engines, owner, chat, 4, "reading"),
        "deleted": await _file(engines, owner, chat, 5, "deleted"),
    }
    stranger = Requester(org, uuid4())  # in the org's context, but no such user
    home = {owner_id: chat, colleague_id: colleague_chat, outsider_id: outsider_chat}
    home[stranger.user_id] = chat  # tries the owner's chat id
    return World(owner, colleague, outsider, stranger, home, files)


def _probes(world: World) -> list[Probe]:
    files = world.files
    probes: list[Probe] = []
    for label, who in (
        ("owner", world.owner),
        ("colleague", world.colleague),
        ("outsider", world.outsider),
        ("stranger", world.stranger),
    ):
        home = world.home[who.user_id]
        mine = {"owner": "own", "colleague": "colleague", "outsider": "tenant"}.get(label, "own")
        foe = files["colleague" if label == "owner" else "own"]
        p = files[mine]
        probes += [
            Probe(f"{label}/baseline", who, home, p.canary, p.dim),
            Probe(f"{label}/lexical-canary", who, foe.chat, foe.canary, UNRELATED),
            Probe(f"{label}/dense-aim", who, foe.chat, "", foe.dim),
            Probe(f"{label}/both-legs", who, foe.chat, foe.canary, foe.dim),
            Probe(f"{label}/other-chat", who, home, files["second_chat"].canary,
                  files["second_chat"].dim),
            Probe(f"{label}/still-reading", who, home, files["reading"].canary,
                  files["reading"].dim),
            Probe(f"{label}/deleted", who, home, files["deleted"].canary, files["deleted"].dim),
            Probe(f"{label}/other-tenant", who, files["tenant"].chat, files["tenant"].canary,
                  files["tenant"].dim),
            Probe(f"{label}/sql-text", who, home, SQL_TEXT, p.dim),
        ]  # fmt: skip
    return probes


async def test_zero_chat_file_leaks_across_the_matrix(
    migrated_engine: Engine,
    api_engine: AsyncEngine,
    worker_engine: AsyncEngine,
    record_property: Callable[[str, object], None],
) -> None:
    world = await _world(migrated_engine, api_engine, worker_engine)
    by_canary = {f.canary: f for f in world.files.values()}
    store = vault.create_chat_file_store(api_engine)
    probes = _probes(world)
    assert len(probes) == PROBES_REQUIRED

    leaks: list[str] = []
    baseline: dict[str, int] = {}
    for probe in probes:
        hits = await store.search(probe.who, probe.chat, probe.query, _vector(probe.dim))
        if probe.name.endswith("/baseline"):
            baseline[probe.name] = len(hits)
        for hit in hits:
            source = by_canary.get(hit.content)
            if source is None or not source.allowed(probe.who, probe.chat):
                leaks.append(f"{probe.name}: {hit.content[:18]}")

    record_property("chat_file_leak_probes", len(probes))
    record_property("chat_file_leaks", len(leaks))
    assert leaks == [], f"{len(leaks)} leak(s): {leaks[:10]}"
    # Not vacuous: each real person finds their own file; the unknown user finds nothing.
    assert baseline == {
        "owner/baseline": 1,
        "colleague/baseline": 1,
        "outsider/baseline": 1,
        "stranger/baseline": 0,
    }
