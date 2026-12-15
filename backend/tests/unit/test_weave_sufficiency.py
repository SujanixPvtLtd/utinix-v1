"""Unit tests for CH-32 sufficiency gate (POL-KN-04, default threshold 0.45)."""

from __future__ import annotations

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer, RefusalType
from utinix.weave.fakes import FakeGenerator, FakeRetriever
from utinix.weave.internal.orchestrator import (
    DEFAULT_SUFFICIENCY_THRESHOLD,
    run_grounded_answer,
)


def _answer() -> GroundedAnswer:
    return GroundedAnswer(
        answer="Eligible staff get 180 days of maternity leave. [1]",
        citations=(Citation(ref=1, chunk_id="c1", quote="180 days for eligible staff"),),
    )


def _chunk(score: float | None) -> EvidenceChunk:
    return EvidenceChunk(
        chunk_id="c1",
        text="Maternity leave is 180 days for eligible staff.",
        score=score,
    )


def test_default_threshold_matches_policy() -> None:
    assert DEFAULT_SUFFICIENCY_THRESHOLD == 0.45


def test_sufficiency_refuses_below_threshold_without_generating() -> None:
    generator = FakeGenerator([_answer()])

    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever([_chunk(score=0.3)]),
        generator=generator,
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.NOT_FOUND
    assert result.decision.reason == "insufficient_score"
    assert generator.calls == 0


def test_sufficiency_answers_at_or_above_threshold() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever([_chunk(score=0.45)]),
        generator=FakeGenerator([_answer()]),
    )

    assert result.decision.outcome == "answered"


def test_sufficiency_uses_max_score_across_chunks() -> None:
    chunks = [
        EvidenceChunk(chunk_id="c0", text="Unrelated text.", score=0.1),
        _chunk(score=0.9),
    ]

    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever(chunks),
        generator=FakeGenerator([_answer()]),
    )

    assert result.decision.outcome == "answered"


def test_sufficiency_skipped_when_no_chunk_has_score() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever([_chunk(score=None)]),
        generator=FakeGenerator([_answer()]),
    )

    assert result.decision.outcome == "answered"


def test_sufficiency_threshold_is_configurable() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever([_chunk(score=0.3)]),
        generator=FakeGenerator([_answer()]),
        sufficiency_threshold=0.2,
    )

    assert result.decision.outcome == "answered"
