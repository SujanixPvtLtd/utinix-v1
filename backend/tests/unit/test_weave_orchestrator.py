"""Unit tests for CH-32 orchestration."""

from __future__ import annotations

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer, RefusalType
from utinix.weave.fakes import FakeGenerator, FakeRetriever
from utinix.weave.internal.orchestrator import run_grounded_answer


def _evidence() -> list[EvidenceChunk]:
    return [EvidenceChunk(chunk_id="c1", text="Maternity leave is 180 days for eligible staff.")]


def _good_answer() -> GroundedAnswer:
    return GroundedAnswer(
        answer="Eligible staff get 180 days of maternity leave. [1]",
        citations=(Citation(ref=1, chunk_id="c1", quote="180 days for eligible staff"),),
    )


def _bad_answer() -> GroundedAnswer:
    return GroundedAnswer(
        answer="Eligible staff get 90 days. [1]",
        citations=(Citation(ref=1, chunk_id="c1", quote="90 days"),),
    )


def test_run_grounded_answer_returns_verified_answer() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever(_evidence()),
        generator=FakeGenerator([_good_answer()]),
    )

    assert result.decision.outcome == "answered"
    assert result.answer is not None
    assert result.answer.answer.startswith("Eligible staff")


def test_run_grounded_answer_regenerates_once_then_answers() -> None:
    generator = FakeGenerator([_bad_answer(), _good_answer()])

    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever(_evidence()),
        generator=generator,
    )

    assert result.decision.outcome == "answered"
    assert result.answer == _good_answer()
    assert generator.calls == 2


def test_run_grounded_answer_refuses_after_second_invalid_answer() -> None:
    generator = FakeGenerator([_bad_answer(), _bad_answer()])

    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever(_evidence()),
        generator=generator,
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.NOT_FOUND
    assert result.answer is None
    assert generator.calls == 2


def test_run_grounded_answer_refuses_when_no_evidence() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever([]),
        generator=FakeGenerator([_good_answer()]),
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.NOT_FOUND


def test_run_grounded_answer_refuses_when_not_permitted() -> None:
    result = run_grounded_answer(
        query="What is maternity leave?",
        lane="policy",
        retriever=FakeRetriever(_evidence()),
        generator=FakeGenerator([_good_answer()]),
        has_permitted_evidence=False,
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.NOT_PERMITTED
