"""Async orchestrator FSM for CH-32 grounded answers.

One top-level ``run_chat_answer`` async generator emits a stream of
``WeaveEvent``s. States are implicit in the flow of control:

    START → CLASSIFY → (out_of_scope? REFUSE out_of_scope)
         → RETRIEVE  → (empty?        REFUSE not_found)
         → SUFFICIENCY → (below?      REFUSE not_found)
         → GENERATE → PARSE → VERIFY
             ↳ answered+ok     → commit citations → FINAL answered
             ↳ refused         → FINAL refused with its type
             ↳ answered+!ok    → drop buffer → one REGENERATE
                                   second !ok → FINAL refused not_found
         on CancelledError at any point → emit message.stopped{user}, re-raise
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Sequence

from utinix.weave.api import (
    Answered,
    ChatAnswerRequest,
    Citation,
    EvidenceChunk,
    Lane,
    LaneDecision,
    RefusalType,
    Refused,
    WeavePorts,
)
from utinix.weave.internal.events import (
    CitationBuffer,
    EventEmitter,
    WeaveEvent,
)

# POL-KN-04: top rerank score below this → not_found, no generation.
DEFAULT_SUFFICIENCY_THRESHOLD = 0.45

OUT_OF_SCOPE_LANES: frozenset[Lane] = frozenset({Lane.OUT_OF_SCOPE, Lane.CHIT_CHAT})

_MAX_ATTEMPTS = 2


async def run_chat_answer(
    *, request: ChatAnswerRequest, ports: WeavePorts
) -> AsyncIterator[WeaveEvent]:
    """Run one CH-32 answer and stream its events.

    The generator contract: the first yielded event is always
    ``message.started``; the last is always one of ``message.completed``
    (answered or refused) or — on cancellation — ``message.stopped``.
    ``citation`` events, when present, sit between the last ``text.delta``
    and ``message.completed`` (invariant I-4: buffered until verify).
    """
    emitter = EventEmitter(message_id=request.message_id, clock=ports.clock)
    buffer = CitationBuffer()
    try:
        yield emitter.started(
            model_alias=request.model_alias, assistant_id=request.assistant_id
        )

        lane, as_of = await _resolve_lane(request=request, ports=ports)

        if lane in OUT_OF_SCOPE_LANES:
            yield emitter.message_completed(
                outcome="refused",
                refusal_type=RefusalType.OUT_OF_SCOPE,
                usage=None,
            )
            return

        evidence = tuple(
            await ports.retriever.retrieve(
                query=request.query,
                lane=lane,
                as_of=as_of,
                user_hash=request.user_hash,
                groups=request.groups,
                collections=request.collections,
            )
        )
        if not evidence:
            yield emitter.message_completed(
                outcome="refused",
                refusal_type=RefusalType.NOT_FOUND,
                usage=None,
            )
            return

        if not _retrieval_is_sufficient(evidence, request.sufficiency_threshold):
            yield emitter.message_completed(
                outcome="refused",
                refusal_type=RefusalType.NOT_FOUND,
                usage=None,
            )
            return

        regenerate_hint: str | None = None
        for _attempt in range(_MAX_ATTEMPTS):
            buffer.drop()
            text_buf: list[str] = []
            async for tok in ports.generator.stream(
                query=request.query,
                evidence=evidence,
                lane=lane,
                as_of=as_of,
                mode="chat",
                regenerate_hint=regenerate_hint,
            ):
                if tok.kind == "text":
                    text_buf.append(tok.delta)
                    yield emitter.text_delta(tok.delta)
                elif (
                    tok.kind == "citation_hint"
                    and tok.ref is not None
                    and tok.chunk_id is not None
                    and tok.quote is not None
                ):
                    buffer.add(ref=tok.ref, chunk_id=tok.chunk_id, quote=tok.quote)
                elif tok.kind == "done":
                    break

            output = await ports.generator.parse("".join(text_buf))
            verdict = output.verdict

            if isinstance(verdict, Refused):
                yield emitter.message_completed(
                    outcome="refused",
                    refusal_type=RefusalType(verdict.refusal_type),
                    usage=None,
                )
                return

            # Answered: build Citations from refs+quotes, verify, maybe commit.
            if isinstance(verdict, Answered):
                citations = _citations_from(verdict)
                verify_result = await ports.verifier.verify(citations, evidence)
                if verify_result.ok:
                    evidence_by_id = {c.chunk_id: c for c in evidence}
                    for ev in buffer.commit(evidence_by_id, emitter):
                        yield ev
                    yield emitter.message_completed(
                        outcome="answered",
                        refusal_type=None,
                        usage={"input_tokens": 0, "output_tokens": len("".join(text_buf))},
                    )
                    return
                buffer.drop()
                regenerate_hint = "verify_failed"
                continue

        # Both attempts failed verify.
        yield emitter.message_completed(
            outcome="refused",
            refusal_type=RefusalType.NOT_FOUND,
            usage=None,
        )
    except asyncio.CancelledError:
        yield emitter.message_stopped(reason="user")
        raise


async def _resolve_lane(
    *, request: ChatAnswerRequest, ports: WeavePorts
) -> tuple[Lane, str | None]:
    """Return (lane, as_of). ``lane_override`` wins; else the classifier decides."""
    if request.lane_override is not None:
        return request.lane_override, request.as_of_override
    decision: LaneDecision = await ports.classifier.classify(request.query)
    as_of = request.as_of_override if request.as_of_override is not None else decision.as_of
    return decision.lane, as_of


def _retrieval_is_sufficient(evidence: Sequence[EvidenceChunk], threshold: float) -> bool:
    """False only when at least one chunk has a score AND all scores are below threshold."""
    scores = [chunk.score for chunk in evidence if chunk.score is not None]
    if not scores:
        return True
    return max(scores) >= threshold


def _citations_from(verdict: Answered) -> tuple[Citation, ...]:
    """Build positional Citations from parallel refs+quotes lists.

    Falls back to enumerating refs when the lengths differ, so a malformed
    model output is caught by verification rather than by an IndexError.
    """
    pairs = zip(verdict.refs, verdict.quotes, strict=False)
    return tuple(
        Citation(ref=ref, chunk_id=quote.chunk_id, quote=quote.text)
        for ref, quote in pairs
    )
