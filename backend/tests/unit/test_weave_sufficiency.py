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
from utinix.weave.api import Lane, RefusalType
from utinix.weave.fakes import FakeAuditSink, FakeGenerator, FakeRetriever
from utinix.weave.internal.events import CitationEvent, TextDelta
from utinix.weave.internal.fsm import (
    DEFAULT_PARTIAL_FLOOR,
    DEFAULT_SUFFICIENCY_THRESHOLD,
    run_chat_answer,
)


def test_default_threshold_matches_policy() -> None:
    assert DEFAULT_SUFFICIENCY_THRESHOLD == 0.45


def test_default_partial_floor_matches_tuning() -> None:
    """#510 item 5: a top score below this is too weak to cite as the closest clause."""
    assert DEFAULT_PARTIAL_FLOOR == 0.2


async def test_sufficiency_below_threshold_partial_cites_closest_clause() -> None:
    """#510 item 5 (EX-07): retrieval found an on-topic clause scoring in the
    partial band (>= floor, < threshold). Finish ``partial`` with the closest
    clause cited so the reader can see the nearest match without the model
    guessing, and record the audit row as ``refused not_found`` so answer-rate
    metrics stay honest (Lourdu live test on Spark A)."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    closest = good_chunk(chunk_id="ev-day", score=0.3, text="Daytime EV charging tariff: ₹7/kWh.")
    audit = FakeAuditSink()
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[closest]),
        generator=generator,
        audit=audit,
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
    # #510 item 5 audit fix: a partial-with-closest-clause is not an answer. The
    # audit row is `refused not_found`, so staff-visible answer-rate metrics are
    # not inflated by a weak retrieval that the reader saw as "I couldn't find".
    assert audit.answered == []
    assert len(audit.refused) == 1
    assert audit.refused[0][3] == RefusalType.NOT_FOUND


async def test_sufficiency_below_partial_floor_refuses_not_found_without_citation() -> None:
    """#510 item 5 blocker (Lourdu, 29 Dec): a top score below the partial floor —
    Lourdu saw 0.03 on an off-topic retrieval — is not close enough to cite. Fall
    back to a bare `refused not_found` with no citation."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    off_topic = good_chunk(chunk_id="far", score=0.03, text="Unrelated procurement rule.")
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[off_topic]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY, query="Night-time EV tariff?")

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_refused(events, "not_found")
    assert generator.stream_calls == 0
    assert not [e for e in events if isinstance(e, TextDelta)]
    assert not [e for e in events if isinstance(e, CitationEvent)]


async def test_sufficiency_at_partial_floor_still_emits_partial() -> None:
    """The floor is inclusive: a top score equal to ``partial_floor`` is enough
    to cite the closest clause. The threshold is exclusive on the other side."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    at_floor = good_chunk(chunk_id="borderline", score=DEFAULT_PARTIAL_FLOOR, text="Close clause.")
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[at_floor]),
        generator=generator,
    )
    req = make_request(lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_partial(events)
    cites = [e for e in events if isinstance(e, CitationEvent)]
    assert len(cites) == 1
    assert cites[0].chunk_id == "borderline"


async def test_partial_path_off_refuses_not_found_without_closest_clause() -> None:
    """#694: with ``partial_path_enabled=False`` the FSM refuses not_found on a
    below-threshold retrieval, matching main's pre-#510 behaviour. The flag ships
    off by default in the chat API until the Proof gate (#133) measures it."""
    generator = FakeGenerator(token_batches=[tokens_for("x")], outputs=[good_output()])
    closest = good_chunk(chunk_id="ev-day", score=0.3, text="Daytime EV charging tariff: ₹7/kWh.")
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[closest]),
        generator=generator,
    )
    req = make_request(
        lane_override=Lane.POLICY, query="Night-time EV tariff?", partial_path_enabled=False
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert_refused(events, "not_found")
    assert generator.stream_calls == 0
    assert not [e for e in events if isinstance(e, TextDelta)]
    assert not [e for e in events if isinstance(e, CitationEvent)]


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
