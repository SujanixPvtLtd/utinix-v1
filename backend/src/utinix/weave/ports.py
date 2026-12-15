"""Protocols Weave depends on."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime
from typing import Protocol, runtime_checkable

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer, LaneDecision


@runtime_checkable
class Clock(Protocol):
    """Source of wall-clock time.

    The orchestrator must never call ``datetime.now`` directly (so the
    replay-driven executor in WK4 stays deterministic). Every ``ts`` on an
    emitted ``WeaveEvent`` is sourced from this port.
    """

    def now(self) -> datetime: ...


@runtime_checkable
class Retriever(Protocol):
    """Returns evidence chunks the caller is allowed to see.

    Permission filtering is enforced by the Vault implementation (I-5), not by Weave.
    """

    def retrieve(self, query: str, *, as_of: str | None = None) -> Sequence[EvidenceChunk]: ...


@runtime_checkable
class Generator(Protocol):
    """Produces a structured grounded answer candidate."""

    def generate(
        self,
        *,
        query: str,
        evidence: Sequence[EvidenceChunk],
        lane: str,
        as_of: str | None = None,
    ) -> GroundedAnswer: ...


@runtime_checkable
class QuoteVerifier(Protocol):
    """Verifies that citations are supported by retrieved evidence."""

    def verify(self, citations: Sequence[Citation], evidence: Sequence[EvidenceChunk]) -> bool: ...


@runtime_checkable
class LaneClassifier(Protocol):
    """Classifies a query into a lane and extracts any as-of cue.

    Implemented by Cortex using the Swift tier (plan §3.3, §4.4 step 4).
    """

    def classify(self, query: str) -> LaneDecision: ...
