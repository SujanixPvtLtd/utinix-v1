"""Public surface for the Weave answer engine.

This module exposes the CH-32 grounding primitives: citation verification,
sufficiency checks, and typed refusals.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


class RefusalType(StrEnum):
    """Typed refusal reasons (contracts/sse refusal_type)."""

    NOT_FOUND = "not_found"
    NOT_PERMITTED = "not_permitted"
    OUT_OF_SCOPE = "out_of_scope"


class Lane(StrEnum):
    """Query lanes assigned by Swift before retrieval (plan §4.4 step 4)."""

    POLICY = "policy"
    DRAFT = "draft"
    CHIT_CHAT = "chit_chat"
    OUT_OF_SCOPE = "out_of_scope"


@dataclass(frozen=True, slots=True)
class LaneDecision:
    """Output of pre-retrieval classification: lane plus any as-of cue."""

    lane: Lane
    as_of: str | None = None


@dataclass(frozen=True, slots=True)
class EvidenceChunk:
    """A retrieved chunk the model may cite.

    ``score`` is the post-rerank score from Lens; the sufficiency gate
    (POL-KN-04, default threshold 0.45) refuses before generation when the
    top retrieved score is below the threshold. The remaining metadata
    fields carry the provenance required by the SSE ``citation`` event
    (``document_version_id``, ``clause_id``, ``title``, ``page`` — see
    ``contracts/sse/events.schema.json``). They default to empty for unit
    tests that only care about text/score; Lens sets them in production.
    """

    chunk_id: str
    text: str
    document_version_id: str = ""
    clause_id: str = ""
    title: str = ""
    doc_id: str = ""
    page: int | None = None
    score: float | None = None


@dataclass(frozen=True, slots=True)
class Citation:
    """A model-proposed citation to a retrieved chunk."""

    ref: int
    chunk_id: str
    quote: str


@dataclass(frozen=True, slots=True)
class GenToken:
    """One slice yielded by ``Generator.stream`` during generation.

    ``text`` kind delivers one span of the answer text for a ``text.delta``
    SSE event. ``citation_hint`` carries a model-proposed citation to buffer
    (invariant I-4: never emitted until verify). ``done`` closes the stream;
    the FSM then calls ``Generator.parse`` on the accumulated buffer.
    """

    kind: Literal["text", "citation_hint", "done"]
    delta: str = ""
    ref: int | None = None
    chunk_id: str | None = None
    quote: str | None = None


# ---- quote-then-answer structured output contract (design §5.4) ----

_StrictModel = ConfigDict(extra="forbid", strict=True, frozen=True)


class Quote(BaseModel):
    """One supporting quote inside an ``Answered`` verdict."""

    model_config = _StrictModel

    chunk_id: Annotated[str, StringConstraints(max_length=128)]
    text: Annotated[str, StringConstraints(min_length=1, max_length=1200)]
    char_offset: int | None = Field(default=None, ge=0)


class Answered(BaseModel):
    """Positive verdict from the generator: answer + supporting quotes."""

    model_config = _StrictModel

    kind: Literal["answered"]
    quotes: Annotated[list[Quote], Field(min_length=1, max_length=8)]
    answer: Annotated[str, StringConstraints(min_length=1, max_length=4000)]
    refs: Annotated[list[int], Field(min_length=1)]


class Refused(BaseModel):
    """Negative verdict from the generator: typed refusal."""

    model_config = _StrictModel

    kind: Literal["refused"]
    refusal_type: Literal["not_found", "not_permitted", "out_of_scope"]
    reason: Annotated[str, StringConstraints(max_length=240)]


Verdict = Annotated[Answered | Refused, Field(discriminator="kind")]


class ModelOutput(BaseModel):
    """Strict-parsed structured output from the generator."""

    model_config = _StrictModel

    verdict: Verdict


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


@dataclass(frozen=True, slots=True)
class RunResult:
    """Result of one grounded-answer orchestration run."""

    decision: Decision
    answer: GroundedAnswer | None = None


def verify_citations(
    citations: tuple[Citation, ...] | list[Citation],
    evidence: tuple[EvidenceChunk, ...] | list[EvidenceChunk],
) -> VerificationResult:
    """Verify that every citation quote is an exact substring of its cited chunk."""
    from utinix.weave.internal.verification import verify_citations as _verify  # noqa: PLC0415

    return _verify(tuple(citations), tuple(evidence))


def decide_answer(
    *,
    answer: GroundedAnswer,
    evidence: tuple[EvidenceChunk, ...] | list[EvidenceChunk],
    lane: str,
    has_permitted_evidence: bool,
) -> Decision:
    """Apply CH-32 grounding rules: verified citation or typed refusal."""
    from utinix.weave.internal.verification import decide_answer as _decide  # noqa: PLC0415

    return _decide(
        answer=answer,
        evidence=tuple(evidence),
        lane=lane,
        has_permitted_evidence=has_permitted_evidence,
    )


def run_grounded_answer(  # noqa: PLR0913 - explicit args keep call sites clear
    *,
    query: str,
    retriever: object,
    generator: object,
    classifier: object | None = None,
    lane: str | None = None,
    as_of: str | None = None,
    has_permitted_evidence: bool = True,
    sufficiency_threshold: float = 0.45,
) -> RunResult:
    """Run CH-32 retrieve-generate-verify flow with one regenerate attempt.

    Either ``lane`` (pre-classified) or ``classifier`` must be provided; the
    orchestrator calls the classifier when lane is not supplied (plan §4.4 step 4).
    ``sufficiency_threshold`` (POL-KN-04, default 0.45) refuses with ``not_found``
    before generation when the top rerank score is below it; if no chunk carries
    a score the check is skipped.
    """
    from utinix.weave.internal.orchestrator import run_grounded_answer as _run  # noqa: PLC0415
    from utinix.weave.ports import Generator, LaneClassifier, Retriever  # noqa: PLC0415

    if not isinstance(retriever, Retriever) or not isinstance(generator, Generator):
        msg = "retriever/generator must satisfy Weave ports"
        raise TypeError(msg)
    if classifier is not None and not isinstance(classifier, LaneClassifier):
        msg = "classifier must satisfy LaneClassifier port"
        raise TypeError(msg)
    return _run(
        query=query,
        retriever=retriever,
        generator=generator,
        classifier=classifier,
        lane=lane,
        as_of=as_of,
        has_permitted_evidence=has_permitted_evidence,
        sufficiency_threshold=sufficiency_threshold,
    )
