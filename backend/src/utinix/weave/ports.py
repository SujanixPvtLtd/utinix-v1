"""Protocols Weave depends on."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Protocol

from utinix.weave.api import Citation, EvidenceChunk, GroundedAnswer


class Retriever(Protocol):
    """Returns evidence chunks the caller is allowed to see.

    Permission filtering is enforced by the Vault implementation (I-5), not by Weave.
    """

    def retrieve(self, query: str, *, as_of: str | None = None) -> Sequence[EvidenceChunk]: ...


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


class QuoteVerifier(Protocol):
    """Verifies that citations are supported by retrieved evidence."""

    def verify(
        self, citations: Sequence[Citation], evidence: Sequence[EvidenceChunk]
    ) -> bool: ...
