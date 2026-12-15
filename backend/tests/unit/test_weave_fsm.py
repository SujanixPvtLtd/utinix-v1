"""Review-Focus tests for the async Weave FSM (WK1 Task 7, plan §Review Focus)."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Sequence
from dataclasses import dataclass, field
from typing import cast
from datetime import UTC, datetime

import pytest

from tests.unit._asserts import (
    assert_answered,
    assert_refused,
    bad_output,
    good_chunk,
    good_output,
    make_ports,
    make_request,
    policy_classifier,
    tokens_for,
)
from utinix.weave.api import (
    EvidenceChunk,
    GenToken,
    Lane,
    LaneDecision,
    WeavePorts,
)
from utinix.weave.fakes import (
    FakeClock,
    FakeGenerator,
    FakeLaneClassifier,
    FakeQuoteVerifier,
    FakeRetriever,
)
from utinix.weave.internal.events import (
    CitationEvent,
    MessageCompleted,
    MessageStopped,
    TextDelta,
    WeaveEvent,
)
from utinix.weave.internal.fsm import run_chat_answer

pytestmark = pytest.mark.asyncio


async def test_fsm_cancel_mid_generation_emits_message_stopped() -> None:
    """Cancellation inside the FSM yields message.stopped{user} and re-raises.

    Uses ``agen.athrow(CancelledError)`` to deliver the cancel the way an
    asyncio task cancel reaches an async generator — into its current
    await point — so the FSM's ``except CancelledError`` runs.
    """
    tokens: list[GenToken] = [GenToken(kind="text", delta=f"t{i}") for i in range(50)]
    tokens.append(GenToken(kind="done"))

    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(token_batches=[tokens], outputs=[good_output()]),
    )
    req = make_request(lane_override=Lane.POLICY)

    agen = cast(
        "AsyncGenerator[WeaveEvent, None]",
        run_chat_answer(request=req, ports=ports),
    )
    events: list[WeaveEvent] = []
    # Pump until we have at least three text.delta events.
    while sum(1 for e in events if isinstance(e, TextDelta)) < 3:
        events.append(await agen.__anext__())

    stopped_event = await agen.athrow(asyncio.CancelledError)
    assert isinstance(stopped_event, MessageStopped)
    assert stopped_event.reason == "user"
    events.append(stopped_event)

    with pytest.raises((asyncio.CancelledError, StopAsyncIteration)):
        await agen.__anext__()


async def test_fsm_regenerate_once_then_refuse_on_second_invalid() -> None:
    """Two failing verify attempts → not_found refuse, zero citation events."""
    generator = FakeGenerator(
        token_batches=[tokens_for("first", quote="90 days"), tokens_for("second", quote="90 days")],
        outputs=[bad_output(), bad_output()],
    )
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_refused(events, "not_found")
    assert generator.parse_calls == 2
    assert not [e for e in events if isinstance(e, CitationEvent)]


async def test_fsm_regenerate_then_answer() -> None:
    """First output fails verify, second succeeds; exactly one citation event emitted."""
    generator = FakeGenerator(
        token_batches=[
            tokens_for("first", quote="90 days"),
            tokens_for("Eligible staff get 180 days.", quote="180 days for eligible staff"),
        ],
        outputs=[bad_output(), good_output()],
    )
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_answered(events)
    assert generator.parse_calls == 2
    citations = [e for e in events if isinstance(e, CitationEvent)]
    assert len(citations) == 1
    assert citations[0].ref == 1


async def test_fsm_skips_sufficiency_when_no_scores() -> None:
    """A chunk with ``score=None`` must not fall through the sufficiency gate."""
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk(score=None)]),
        generator=FakeGenerator(
            token_batches=[tokens_for("ok", quote="180 days for eligible staff")],
            outputs=[good_output()],
        ),
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_answered(events)


def _no_chunks() -> list[EvidenceChunk]:
    return []


@dataclass(slots=True)
class _YieldingRetriever:
    """Retriever that yields the event loop between its await points."""

    chunks: list[EvidenceChunk] = field(default_factory=_no_chunks)

    async def retrieve(  # noqa: PLR0913 - matches Retriever port signature
        self,
        *,
        query: str,
        lane: Lane,
        as_of: str | None = None,
        user_hash: bytes = b"",
        groups: frozenset[str] = frozenset(),
        collections: frozenset[str] = frozenset(),
        limit: int = 20,
    ) -> Sequence[EvidenceChunk]:
        del query, lane, as_of, user_hash, groups, collections, limit
        await asyncio.sleep(0)
        await asyncio.sleep(0)
        return list(self.chunks)


async def test_fsm_seq_monotonic_through_overlap() -> None:
    """``seq`` must be strictly increasing across every event, even under overlap."""
    ports = WeavePorts(
        classifier=policy_classifier(),
        retriever=_YieldingRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for("abc", quote="180 days for eligible staff")],
            outputs=[good_output()],
        ),
        verifier=FakeQuoteVerifier(),
        clock=FakeClock(start=datetime(2026, 12, 15, 10, 0, tzinfo=UTC)),
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]
    seqs = [e.seq for e in events]
    assert seqs == sorted(seqs)
    assert len(seqs) == len(set(seqs))


@dataclass(slots=True)
class _CountingRetriever:
    """Retriever that counts how many times ``retrieve`` is called."""

    chunks: list[EvidenceChunk] = field(default_factory=_no_chunks)
    calls: int = 0

    async def retrieve(  # noqa: PLR0913 - matches Retriever port signature
        self,
        *,
        query: str,
        lane: Lane,
        as_of: str | None = None,
        user_hash: bytes = b"",
        groups: frozenset[str] = frozenset(),
        collections: frozenset[str] = frozenset(),
        limit: int = 20,
    ) -> Sequence[EvidenceChunk]:
        del query, lane, as_of, user_hash, groups, collections, limit
        self.calls += 1
        return list(self.chunks)


async def test_fsm_out_of_scope_refuses_without_retrieval() -> None:
    """``Lane.OUT_OF_SCOPE`` short-circuits before retrieval runs."""
    classifier = FakeLaneClassifier(decision=LaneDecision(lane=Lane.OUT_OF_SCOPE))
    counting = _CountingRetriever(chunks=[good_chunk()])
    ports = WeavePorts(
        classifier=classifier,
        retriever=counting,
        generator=FakeGenerator(),
        verifier=FakeQuoteVerifier(),
        clock=FakeClock(start=datetime(2026, 12, 15, 10, 0, tzinfo=UTC)),
    )
    req = make_request()

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_refused(events, "out_of_scope")
    assert counting.calls == 0
    assert isinstance(events[-1], MessageCompleted)
