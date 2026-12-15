"""Public surface for the Weave answer engine.

This module exposes the CH-32 grounding primitives: citation verification,
sufficiency checks, and typed refusals.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Literal


class RefusalType(StrEnum):
    """Typed refusal reasons (contracts/sse refusal_type)."""

    NOT_FOUND = "not_found"
    NOT_PERMITTED = "not_permitted"
    OUT_OF_SCOPE = "out_of_scope"


@dataclass(frozen=True, slots=True)
class EvidenceChunk:
    """A retrieved chunk the model may cite."""

    chunk_id: str
    text: str


@dataclass(frozen=True, slots=True)
class Citation:
    """A model-proposed citation to a retrieved chunk."""

    ref: int
    chunk_id: str
    quote: str


Outcome = Literal["answered", "refused"]


@dataclass(frozen=True, slots=True)
class VerificationResult:
    """Result of deterministic citation verification."""

    ok: bool
    reason: str | None = None
    invalid_refs: tuple[int, ...] = ()


@dataclass(frozen=True, slots=True)
class GroundedAnswer:
    """A structured answer candidate produced by generation."""

    answer: str
    citations: tuple[Citation, ...]
    outcome: Outcome = "answered"
    refusal_type: RefusalType | None = None


@dataclass(frozen=True, slots=True)
class Decision:
    """Final Weave decision after verification/sufficiency checks."""

    outcome: Outcome
    refusal_type: RefusalType | None = None
    reason: str | None = None


def verify_citations(
    citations: tuple[Citation, ...] | list[Citation],
    evidence: tuple[EvidenceChunk, ...] | list[EvidenceChunk],
) -> VerificationResult:
    """Verify that every citation quote is an exact substring of its cited chunk."""
    from utinix.weave.internal.verification import verify_citations as _verify

    return _verify(tuple(citations), tuple(evidence))


def decide_answer(
    *,
    answer: GroundedAnswer,
    evidence: tuple[EvidenceChunk, ...] | list[EvidenceChunk],
    lane: str,
    has_permitted_evidence: bool,
) -> Decision:
    """Apply CH-32 grounding rules: verified citation or typed refusal."""
    from utinix.weave.internal.verification import decide_answer as _decide

    return _decide(
        answer=answer,
        evidence=tuple(evidence),
        lane=lane,
        has_permitted_evidence=has_permitted_evidence,
    )
