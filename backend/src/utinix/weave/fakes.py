"""In-memory fakes for Weave ports."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer, Lane, LaneDecision
from utinix.weave.internal.verification import verify_citations


def _empty_chunks() -> list[EvidenceChunk]:
    return []


def _empty_answers() -> list[GroundedAnswer]:
    return []


def _empty_queries() -> list[str]:
    return []


def _default_lane_decision() -> LaneDecision:
    return LaneDecision(lane=Lane.POLICY)


@dataclass(slots=True)
class FakeRetriever:
    """Returns preconfigured evidence chunks."""

    chunks: list[EvidenceChunk] = field(default_factory=_empty_chunks)

    def retrieve(self, query: str, *, as_of: str | None = None) -> Sequence[EvidenceChunk]:
        del query, as_of
        return list(self.chunks)


@dataclass(slots=True)
class FakeGenerator:
    """Returns preconfigured answers in sequence."""

    answers: list[GroundedAnswer] = field(default_factory=_empty_answers)
    calls: int = 0

    def generate(
        self,
        *,
        query: str,
        evidence: Sequence[EvidenceChunk],
        lane: str,
        as_of: str | None = None,
    ) -> GroundedAnswer:
        del query, evidence, lane, as_of
        index = min(self.calls, len(self.answers) - 1)
        self.calls += 1
        if not self.answers:
            return GroundedAnswer(answer="", citations=())
        return self.answers[index]


@dataclass(slots=True)
class FakeQuoteVerifier:
    """Delegates to the real deterministic verifier."""

    def verify(self, citations: Sequence[Citation], evidence: Sequence[EvidenceChunk]) -> bool:
        return verify_citations(citations, evidence).ok


@dataclass(slots=True)
class FakeLaneClassifier:
    """Returns a preconfigured lane decision; records the queries it saw."""

    decision: LaneDecision = field(default_factory=_default_lane_decision)
    queries: list[str] = field(default_factory=_empty_queries)

    def classify(self, query: str) -> LaneDecision:
        self.queries.append(query)
        return self.decision


@dataclass(slots=True)
class FakeClock:
    """Deterministic clock for tests.

    Starts at ``start``; ``advance`` moves it forward. ``now`` is a pure
    function of the current state, so an event stream re-played against a
    FakeClock seeded to the same start produces byte-identical timestamps.
    """

    start: datetime
    _current: datetime = field(init=False)

    def __post_init__(self) -> None:
        self._current = self.start

    def now(self) -> datetime:
        return self._current

    def advance(self, delta: timedelta) -> None:
        self._current = self._current + delta
