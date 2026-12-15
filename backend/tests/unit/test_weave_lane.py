"""Unit tests for CH-32 lane classification wiring (plan §4.4 step 4)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field

import pytest

from utinix.weave.api import (
    Citation,
    EvidenceChunk,
    GroundedAnswer,
    Lane,
    LaneDecision,
    RefusalType,
)
from utinix.weave.fakes import FakeGenerator, FakeLaneClassifier, FakeRetriever
from utinix.weave.internal.orchestrator import run_grounded_answer


def _evidence() -> list[EvidenceChunk]:
    return [EvidenceChunk(chunk_id="c1", text="Maternity leave is 180 days for eligible staff.")]


def _good_answer() -> GroundedAnswer:
    return GroundedAnswer(
        answer="Eligible staff get 180 days of maternity leave. [1]",
        citations=(Citation(ref=1, chunk_id="c1", quote="180 days for eligible staff"),),
    )


def test_classifier_drives_policy_lane_and_as_of() -> None:
    classifier = FakeLaneClassifier(
        decision=LaneDecision(lane=Lane.POLICY, as_of="2024-07-01"),
    )
    retriever = FakeRetriever(_evidence())

    result = run_grounded_answer(
        query="What is maternity leave as of July 2024?",
        classifier=classifier,
        retriever=retriever,
        generator=FakeGenerator([_good_answer()]),
    )

    assert result.decision.outcome == "answered"
    assert classifier.queries == ["What is maternity leave as of July 2024?"]


def test_classifier_out_of_scope_refuses_without_retrieval() -> None:
    classifier = FakeLaneClassifier(decision=LaneDecision(lane=Lane.OUT_OF_SCOPE))
    retriever = FakeRetriever(_evidence())
    generator = FakeGenerator([_good_answer()])

    result = run_grounded_answer(
        query="tell me a joke",
        classifier=classifier,
        retriever=retriever,
        generator=generator,
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.OUT_OF_SCOPE
    assert generator.calls == 0


def test_classifier_chit_chat_refuses() -> None:
    classifier = FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT))

    result = run_grounded_answer(
        query="hi",
        classifier=classifier,
        retriever=FakeRetriever(_evidence()),
        generator=FakeGenerator([_good_answer()]),
    )

    assert result.decision.outcome == "refused"
    assert result.decision.refusal_type == RefusalType.OUT_OF_SCOPE


def test_explicit_lane_overrides_classifier() -> None:
    classifier = FakeLaneClassifier(decision=LaneDecision(lane=Lane.OUT_OF_SCOPE))

    result = run_grounded_answer(
        query="What is maternity leave?",
        classifier=classifier,
        lane="policy",
        retriever=FakeRetriever(_evidence()),
        generator=FakeGenerator([_good_answer()]),
    )

    assert result.decision.outcome == "answered"
    assert classifier.queries == []


@dataclass(slots=True)
class _RecordingRetriever:
    seen: list[str | None] = field(default_factory=list[str | None])

    def retrieve(self, query: str, *, as_of: str | None = None) -> Sequence[EvidenceChunk]:
        del query
        self.seen.append(as_of)
        return _evidence()


def test_explicit_as_of_overrides_classifier() -> None:
    retriever = _RecordingRetriever()
    classifier = FakeLaneClassifier(
        decision=LaneDecision(lane=Lane.POLICY, as_of="2023-01-01"),
    )

    run_grounded_answer(
        query="What is maternity leave?",
        classifier=classifier,
        as_of="2025-06-30",
        retriever=retriever,
        generator=FakeGenerator([_good_answer()]),
    )

    assert retriever.seen == ["2025-06-30"]


def test_requires_lane_or_classifier() -> None:
    with pytest.raises(ValueError, match="lane or classifier"):
        run_grounded_answer(
            query="hello",
            retriever=FakeRetriever(_evidence()),
            generator=FakeGenerator([_good_answer()]),
        )
