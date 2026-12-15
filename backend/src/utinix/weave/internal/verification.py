"""Deterministic CH-32 verification and refusal logic.

This code is pure: no I/O, no logging, no network, no database.
"""

from __future__ import annotations

from collections.abc import Sequence

from utinix.weave.api import (
    Citation,
    Decision,
    EvidenceChunk,
    GroundedAnswer,
    RefusalType,
    VerificationResult,
)

OUT_OF_SCOPE_LANES = frozenset({"out_of_scope", "chit_chat"})


def verify_citations(
    citations: Sequence[Citation], evidence: Sequence[EvidenceChunk]
) -> VerificationResult:
    """Check every citation against retrieved evidence.

    Rules (fail closed):
    - there must be at least one citation
    - cited chunk must exist in the provided evidence
    - quote must be a non-empty exact substring of that chunk's text
    """
    if not citations:
        return VerificationResult(ok=False, reason="no_citations")

    chunks_by_id = {chunk.chunk_id: chunk for chunk in evidence}
    invalid: list[int] = []
    for citation in citations:
        chunk = chunks_by_id.get(citation.chunk_id)
        if chunk is None:
            invalid.append(citation.ref)
            continue
        quote = citation.quote
        if not quote or quote not in chunk.text:
            invalid.append(citation.ref)

    if invalid:
        return VerificationResult(ok=False, reason="invalid_citation", invalid_refs=tuple(invalid))
    return VerificationResult(ok=True)


def decide_answer(
    *,
    answer: GroundedAnswer,
    evidence: Sequence[EvidenceChunk],
    lane: str,
    has_permitted_evidence: bool,
) -> Decision:
    """Decide whether an answer can be emitted or must be refused.

    CH-32 / I-4: policy answers need verified citations, otherwise a typed refusal.
    Permission is signalled by the caller (Vault decides access in SQL, I-5).
    """
    if lane in OUT_OF_SCOPE_LANES:
        return Decision(outcome="refused", refusal_type=RefusalType.OUT_OF_SCOPE, reason="lane")

    if not has_permitted_evidence or not evidence:
        # Caller indicates access was denied, or retrieval returned nothing usable.
        refusal = RefusalType.NOT_PERMITTED if not has_permitted_evidence else RefusalType.NOT_FOUND
        return Decision(outcome="refused", refusal_type=refusal, reason="no_evidence")

    if not answer.answer.strip():
        return Decision(
            outcome="refused", refusal_type=RefusalType.NOT_FOUND, reason="empty_answer"
        )

    verification = verify_citations(answer.citations, evidence)
    if not verification.ok:
        return Decision(
            outcome="refused",
            refusal_type=RefusalType.NOT_FOUND,
            reason=verification.reason,
        )

    return Decision(outcome="answered")
