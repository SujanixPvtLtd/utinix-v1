"""In-memory fakes for Weave ports."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer
from utinix.weave.internal.verification import verify_citations


@dataclass(slots=True)
class FakeRetriever:
    """Returns preconfigured evidence chunks."""

    chunks: list[EvidenceChunk] = field(default_factory=list)

    def retrieve(self, query: str, *, as_of: str | None = None) -> Sequence[EvidenceChunk]:
        del query, as_of
        return list(self.chunks)


@dataclass(slots=True)
class FakeGenerator:
    """Returns preconfigured answers in sequence."""

    answers: list[GroundedAnswer] = field(default_factory=list)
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

    def verify(
        self, citations: Sequence[Citation], evidence: Sequence[EvidenceChunk]
    ) -> bool:
        return verify_citations(citations, evidence).ok
