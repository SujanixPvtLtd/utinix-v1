"""Orchestration for CH-32 grounded answers.

Pure application logic: no HTTP, no DB, no model SDKs. Dependencies come from ports.
"""

from __future__ import annotations

from collections.abc import Sequence

from utinix.weave.api import Decision, EvidenceChunk, GroundedAnswer, RefusalType, RunResult
from utinix.weave.internal.verification import decide_answer
from utinix.weave.ports import Generator, LaneClassifier, Retriever

OUT_OF_SCOPE_LANES = frozenset({"out_of_scope", "chit_chat"})

# POL-KN-04: top rerank score below this → not_found, no generation.
DEFAULT_SUFFICIENCY_THRESHOLD = 0.45


def run_grounded_answer(  # noqa: PLR0913 - pipeline inputs are explicit
    *,
    query: str,
    retriever: Retriever,
    generator: Generator,
    classifier: LaneClassifier | None = None,
    lane: str | None = None,
    as_of: str | None = None,
    has_permitted_evidence: bool = True,
    sufficiency_threshold: float = DEFAULT_SUFFICIENCY_THRESHOLD,
) -> RunResult:
    """Run the CH-32 pipeline once, with one regenerate attempt on verify failure.

    Lane and as-of are supplied by the Swift classifier (plan §4.4 step 4) unless
    the caller passes an explicit ``lane`` (useful for tests and for callers that
    have already classified). Explicit ``as_of`` always overrides the classifier.
    ``sufficiency_threshold`` (POL-KN-04) refuses before generation when the top
    rerank score is below it; when no chunk carries a score the check is skipped.
    """
    resolved_lane, resolved_as_of = _resolve_lane(
        query=query, classifier=classifier, lane=lane, as_of=as_of
    )

    if resolved_lane in OUT_OF_SCOPE_LANES:
        return RunResult(
            decision=Decision(
                outcome="refused", refusal_type=RefusalType.OUT_OF_SCOPE, reason="lane"
            )
        )

    evidence = tuple(retriever.retrieve(query, as_of=resolved_as_of))
    if not has_permitted_evidence or not evidence:
        refusal = RefusalType.NOT_PERMITTED if not has_permitted_evidence else RefusalType.NOT_FOUND
        return RunResult(
            decision=Decision(outcome="refused", refusal_type=refusal, reason="no_evidence")
        )

    if not _retrieval_is_sufficient(evidence, sufficiency_threshold):
        return RunResult(
            decision=Decision(
                outcome="refused",
                refusal_type=RefusalType.NOT_FOUND,
                reason="insufficient_score",
            )
        )

    first = _generate(
        query=query,
        evidence=evidence,
        lane=resolved_lane,
        as_of=resolved_as_of,
        generator=generator,
    )
    decision = decide_answer(
        answer=first,
        evidence=evidence,
        lane=resolved_lane,
        has_permitted_evidence=has_permitted_evidence,
    )
    if decision.outcome == "answered":
        return RunResult(decision=decision, answer=first)

    second = _generate(
        query=query,
        evidence=evidence,
        lane=resolved_lane,
        as_of=resolved_as_of,
        generator=generator,
    )
    retry_decision = decide_answer(
        answer=second,
        evidence=evidence,
        lane=resolved_lane,
        has_permitted_evidence=has_permitted_evidence,
    )
    if retry_decision.outcome == "answered":
        return RunResult(decision=retry_decision, answer=second)

    return RunResult(decision=retry_decision)


def _retrieval_is_sufficient(evidence: Sequence[EvidenceChunk], threshold: float) -> bool:
    """Return False only when at least one score is present and all are below threshold.

    When no chunk carries a score (pre-rerank or tests), the check is a no-op; Lens
    attaches scores in production so the gate engages there.
    """
    scores = [chunk.score for chunk in evidence if chunk.score is not None]
    if not scores:
        return True
    return max(scores) >= threshold


def _resolve_lane(
    *,
    query: str,
    classifier: LaneClassifier | None,
    lane: str | None,
    as_of: str | None,
) -> tuple[str, str | None]:
    """Return (lane, as_of), calling the classifier only when lane is not given."""
    if lane is not None:
        return lane, as_of
    if classifier is None:
        msg = "run_grounded_answer requires either lane or classifier"
        raise ValueError(msg)
    decision = classifier.classify(query)
    return decision.lane, as_of if as_of is not None else decision.as_of


def _generate(
    *,
    query: str,
    evidence: Sequence[EvidenceChunk],
    lane: str,
    as_of: str | None,
    generator: Generator,
) -> GroundedAnswer:
    return generator.generate(query=query, evidence=evidence, lane=lane, as_of=as_of)
