"""Async orchestrator FSM for CH-32 grounded answers.

One top-level ``run_chat_answer`` async generator emits a stream of
``WeaveEvent``s. Text and citations are **buffered** during generation
and only emitted after ``QuoteVerifier.verify`` passes (invariant I-4:
unverified text never reaches the wire, no "render then retract").

State flow:

    START → CLASSIFY → (out_of_scope? REFUSE out_of_scope)
         → RETRIEVE  → (empty?        REFUSE not_found)
         → SUFFICIENCY → (no score or below? REFUSE not_found)
         → GENERATE (buffer tokens) → PARSE
             ↳ Refused                 → FINAL refused with its type
             ↳ Answered + verify.ok    → emit text + citations → FINAL answered
             ↳ Answered + verify.fail  → discard buffer → one REGENERATE
                                           second fail → FINAL refused not_found
         on a port exception (`PortFailure`) at any point → `error` event,
             then FINAL refused (not_found for retrieval, not_permitted
             elsewhere).
         on `CancelledError` → re-raise at once. `api.chat` emits
             `message.stopped{user}` to its client; the FSM does not,
             because yielding here would swallow the cancel.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass

from pydantic import ValidationError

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
from utinix.weave.internal.events import EventEmitter, WeaveEvent
from utinix.weave.internal.verification import normalize_for_verify

# POL-KN-04: top rerank score below this → not_found, no generation.
DEFAULT_SUFFICIENCY_THRESHOLD = 0.45

OUT_OF_SCOPE_LANES: frozenset[Lane] = frozenset({Lane.OUT_OF_SCOPE, Lane.CHIT_CHAT})

_MAX_ATTEMPTS = 2


@dataclass(frozen=True, slots=True)
class PortFailure(Exception):
    """A port call (retrieve, generate, verify) failed in a bounded way.

    Raised by the FSM's thin port-call wrappers so one ``except`` at the
    top catches every path-ending port error and turns it into an
    ``error`` event followed by ``message.completed{refused}``. External
    layers (Conduit) raise their own typed failures; the FSM re-raises
    those as ``PortFailure`` to keep the SSE contract cohesive.
    """

    code: str
    refusal_type: RefusalType
    retry_after_s: int | None = None


async def run_chat_answer(  # noqa: PLR0912, PLR0915 - state transitions are the module
    *, request: ChatAnswerRequest, ports: WeavePorts
) -> AsyncIterator[WeaveEvent]:
    """Run one CH-32 answer and stream its events.

    The generator contract: the first yielded event is always
    ``message.started``; the last is always one of ``message.completed``
    (answered or refused). ``text.delta`` and ``citation`` events sit
    **after** verify; they never appear on a failed attempt. The FSM
    never emits ``message.stopped`` itself: on ``CancelledError`` it
    re-raises at once so the caller's cancellation semantics stand.
    """
    emitter = EventEmitter(message_id=request.message_id, clock=ports.clock)
    try:
        yield emitter.started(model_alias=request.model_alias, assistant_id=request.assistant_id)

        try:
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
                    elif tok.kind == "done":
                        break
                    # citation_hint tokens are ignored: citations come
                    # from the verified Answered.quotes after parse.

                try:
                    output = await ports.generator.parse("".join(text_buf))
                except ValidationError:
                    regenerate_hint = "parse_failed"
                    continue

                verdict = output.verdict

                if isinstance(verdict, Refused):
                    yield emitter.message_completed(
                        outcome="refused",
                        refusal_type=RefusalType(verdict.refusal_type),
                        usage=None,
                    )
                    return

                citations = _citations_from(verdict)
                if citations is None:
                    # refs/quotes length mismatch → treat as a verify fail,
                    # not a silent drop of the extra refs.
                    regenerate_hint = "refs_quotes_mismatch"
                    continue

                verify_result = await ports.verifier.verify(citations, evidence)
                if not verify_result.ok:
                    regenerate_hint = "verify_failed"
                    continue

                # verify.ok: everything that reaches the wire does so now,
                # in order (text, then one citation per verified Citation,
                # then message.completed).
                answer_text = verdict.answer
                if answer_text:
                    yield emitter.text_delta(answer_text)

                evidence_by_id = {c.chunk_id: c for c in evidence}
                for citation in citations:
                    chunk = evidence_by_id.get(citation.chunk_id)
                    if chunk is None:
                        # verify.ok promised each chunk_id exists; this is a
                        # defensive check for a future verifier bug.
                        regenerate_hint = "verifier_bug"
                        break
                    yield emitter.citation(
                        ref=citation.ref,
                        document_version_id=chunk.document_version_id,
                        clause_id=chunk.clause_id,
                        title=chunk.title,
                        page=chunk.page,
                        quote=_original_span(chunk.text, citation.quote),
                    )
                else:
                    yield emitter.message_completed(
                        outcome="answered",
                        refusal_type=None,
                        usage={"input_tokens": 0, "output_tokens": len(answer_text)},
                    )
                    return
                # hit the break above → fall through to regenerate

            # Both attempts failed verify / parse.
            yield emitter.message_completed(
                outcome="refused",
                refusal_type=RefusalType.NOT_FOUND,
                usage=None,
            )
        except PortFailure as pf:
            yield emitter.error(code=pf.code, retry_after_s=pf.retry_after_s)
            yield emitter.message_completed(
                outcome="refused",
                refusal_type=pf.refusal_type,
                usage=None,
            )
    except asyncio.CancelledError:
        # Do NOT yield here: a yield turns the cancel into a value and the
        # caller may never send another __anext__. api.chat is responsible
        # for emitting message.stopped{user} to the SSE client.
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
    """Fail-closed POL-KN-04 gate.

    Insufficient (returns ``False``) when any chunk's rerank ``score`` is
    missing or every present score is below the threshold. Lens is
    required to attach a score in production; a missing score is a
    retrieval bug that must not slip past the gate.
    """
    if not evidence:
        return False
    scores = [chunk.score for chunk in evidence]
    if any(s is None for s in scores):
        return False
    return max(s for s in scores if s is not None) >= threshold


def _citations_from(verdict: Answered) -> tuple[Citation, ...] | None:
    """Build Citations from parallel refs+quotes lists; ``None`` on mismatch.

    When ``len(refs) != len(quotes)`` the FSM treats this as a failed
    verify instead of silently dropping the dangling refs — otherwise a
    model that says "cites [1][2][3]" with one quote would ship an
    answered response with two unverified refs on the wire.
    """
    if len(verdict.refs) != len(verdict.quotes):
        return None
    return tuple(
        Citation(ref=ref, chunk_id=quote.chunk_id, quote=quote.text)
        for ref, quote in zip(verdict.refs, verdict.quotes, strict=True)
    )


def _original_span(chunk_text: str, quote: str) -> str:
    """Return the substring of ``chunk_text`` whose normalisation equals ``quote``.

    The contract says ``citation.quote`` is the exact span of the cited
    chunk so a viewer can highlight by direct match. The verifier's
    normalisation (NFC, curly quotes, dashes, whitespace) lets a model
    quote survive cosmetic differences; mapping back to the original
    span keeps the wire format faithful.

    Falls back to the model's quote when no substring scan of
    ``chunk_text`` normalises to it (should not happen when verify
    passed; defensive guard only).
    """
    target = normalize_for_verify(quote)
    if not target:
        return quote
    normalised = normalize_for_verify(chunk_text)
    if target not in normalised:
        return quote
    # Scan windows of chunk_text by length-at-most-target+slack; linear
    # scan is fine (chunks are small, called once per cited quote).
    span_len = len(quote)
    best_len = min(len(chunk_text), max(span_len * 2, len(target) + 32))
    for start in range(len(chunk_text)):
        for end in range(start + 1, min(len(chunk_text), start + best_len) + 1):
            if normalize_for_verify(chunk_text[start:end]) == target:
                return chunk_text[start:end]
    return quote
