"""Unit tests for the POL-KN-04 sufficiency gate (default threshold 0.45)."""

from __future__ import annotations

from tests.unit._asserts import (
    assert_answered,
    assert_partial,
    assert_refused,
    good_chunk,
    good_output,
    make_ports,
    make_request,
    policy_classifier,
    tokens_for,
)
from utinix.weave.api import Lane
from utinix.weave.fakes import FakeGenerator, FakeRetriever
from utinix.weave.internal.events import CitationEvent, TextDelta
from utinix.weave.internal.fsm import DEFAULT_SUFFICIENCY_THRESHOLD, run_chat_answer


def test_default_threshold_matches_policy() -> None:
    assert DEFAULT_SUFFICIENCY_THRESHOLD == 0.45


async def test_sufficiency_below_threshold_partial_cites_closest_clause() -> None:
    """#510 item 5 (EX-07): retrieval found an on-topic clause scoring below the
    sufficiency bar. Instead of a bare refusal, finish ``partial`` with the closest
    clause cited so the reader can see the nearest match without the model guessing."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    closest = good_chunk(chunk_id="ev-day", score=0.3, text="Daytime EV charging tariff: ₹7/kWh.")
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[closest]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY, query="Night-time EV tariff?")

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_partial(events)
    # Generator is never called — plan 03 §7.1 demo step 6: "won't guess a rate".
    assert generator.stream_calls == 0
    # One text.delta carrying the helpful line, one citation to the closest clause.
    texts = [e for e in events if isinstance(e, TextDelta)]
    cites = [e for e in events if isinstance(e, CitationEvent)]
    assert len(texts) == 1
    assert "closest related clause" in texts[0].text
    assert "[1]" in texts[0].text
    assert len(cites) == 1
    assert cites[0].ref == 1
    assert cites[0].chunk_id == "ev-day"


async def test_sufficiency_missing_score_still_refuses_not_found() -> None:
    """A missing rerank score is a retrieval bug (POL-KN-04): fail closed as
    not_found rather than hiding the bug behind a partial-with-cite."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk(score=None)]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_refused(events, "not_found")
    assert generator.stream_calls == 0
    assert not [e for e in events if isinstance(e, TextDelta)]
    assert not [e for e in events if isinstance(e, CitationEvent)]


async def test_sufficiency_answers_at_threshold() -> None:
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk(score=0.45)]),
        generator=FakeGenerator(
            token_batches=[tokens_for("ok")],
            outputs=[good_output()],
        ),
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]
    assert_answered(events)


async def test_sufficiency_uses_max_score_across_chunks() -> None:
    chunks = [
        good_chunk(chunk_id="c0", text="Unrelated text.", score=0.1),
        good_chunk(score=0.9),
    ]
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=chunks),
        generator=FakeGenerator(
            token_batches=[tokens_for("ok")],
            outputs=[good_output()],
        ),
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]
    assert_answered(events)


async def test_sufficiency_configurable_threshold() -> None:
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk(score=0.3)]),
        generator=FakeGenerator(
            token_batches=[tokens_for("ok")],
            outputs=[good_output()],
        ),
    )
    req = make_request(lane_override=Lane.POLICY, sufficiency_threshold=0.2)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]
    assert_answered(events)
