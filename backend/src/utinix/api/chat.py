"""POST /api/v1/chats/{chat_id}/messages: one grounded answer, streamed as SSE (CH-32).

Contract: ``contracts/openapi/chat.yaml`` (postChatMessage) and
``contracts/sse/events.schema.json``.
Weave decides what is said; this module only checks the caller and the body, runs Weave, and
writes its events to the wire. The question is masked by Shield before Weave, retrieval or a
model sees it (CH-33, I-6), and is never logged (I-1).

The chat must be the caller's (createChat in ``chats.py``); another user's chat answers 404
(CH-35). The masked question is stored before Weave runs, and the answer with its citations
when ``message.completed`` is reached (#134). A client that disconnects mid-answer leaves the
question without a reply.

Owner: Weave (Madhan).
"""

from __future__ import annotations

import itertools
import json
import logging
import re
from collections.abc import AsyncIterator, Awaitable, Callable, Sequence
from datetime import UTC, datetime
from typing import Self
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from utinix.api.auth import authenticate
from utinix.api.wiring import ChatServices
from utinix.shield import api as shield
from utinix.vault.ports import (
    AssistantReply,
    BufferedEvent,
    NewCitation,
    RefusalReason,
    StoredMessage,
)
from utinix.weave import ChatAnswerRequest, PriorTurn, WeaveEvent, run_chat_answer
from utinix.weave.internal.events import CitationEvent, ErrorEvent, MessageCompleted, TextDelta

_log = logging.getLogger("utinix.api")

router = APIRouter()


class NewMessage(BaseModel):
    """``#/components/schemas/NewMessage`` in the chat contract.

    The question arrives as ``content`` (the CLI and the original contract) or ``text`` (the
    chat SPA's field name); exactly one key is required and it must not be null. The optional
    SPA fields are recorded on the answer run; ``modelId`` does not switch models yet (P0
    generates through the ``reason`` alias). Fields Weave cannot honour yet (files, research,
    styleId, connectors) are rejected, never silently dropped.
    """

    model_config = ConfigDict(extra="forbid", strict=True, frozen=True, protected_namespaces=())

    content: str | None = Field(default=None, min_length=1, max_length=4000)
    text: str | None = Field(default=None, min_length=1, max_length=4000)
    model_id: str | None = Field(default=None, max_length=64, alias="modelId")
    assistant_id: str | None = Field(default=None, max_length=64, alias="assistantId")
    show_thinking: bool = Field(default=False, alias="showThinking")

    @model_validator(mode="after")
    def _exactly_one_question(self) -> Self:
        """Mirror the contract's oneOf: exactly one question key present, and not null."""
        present = self.model_fields_set & {"content", "text"}
        if len(present) != 1:
            msg = "exactly one of content or text is required"
            raise ValueError(msg)
        if (self.content if "content" in present else self.text) is None:
            msg = "the question must not be null"
            raise ValueError(msg)
        return self

    @property
    def question(self) -> str:
        """The question, from whichever of the two fields the client used (validator-checked)."""
        return self.content if self.content is not None else self.text or ""


def problem(status: int, code: str, title: str) -> JSONResponse:
    """RFC 9457 problem details with a stable ``code`` (contract ``Problem``)."""
    return JSONResponse(
        {"type": "about:blank", "title": title, "status": status, "code": code},
        status_code=status,
        media_type="application/problem+json",
    )


def sse_frame(event: WeaveEvent) -> str:
    """One SSE frame: ``id`` is the event's ``seq``, ``data`` its JSON.

    Unset fields are left out rather than sent as null: the SSE schema allows null only for
    ``page`` and ``assistant_id``, and requires neither, while ``refusal_type`` and ``usage``
    on ``message.completed`` must be absent, not null, when they do not apply.
    """
    data = event.model_dump_json(exclude_none=True)
    return f"id: {event.seq}\nevent: {event.type}\ndata: {data}\n\n"


Keep = Callable[[AssistantReply], Awaitable[None]]
_READ_LIMIT = 1000  # Vault's cap; history() returns the oldest rows first, the newest are kept
_CITE_MARK = re.compile(r"\s*\[\d+\]")


def prior_turns(history: Sequence[StoredMessage], limit: int) -> tuple[PriorTurn, ...]:
    """The chat so far for the Generator: answered exchanges, oldest first, newest ``limit`` kept.

    A question goes in only with its ``answered`` reply, so roles alternate user/assistant as
    chat templates require and the model never takes a refusal or a failed reply as context.
    An earlier answer's ``[N]`` markers are dropped: they number that answer's sources, not this
    one's. Texts are as Vault stores them, masked (I-6).
    """
    turns: list[PriorTurn] = []
    for question, reply in itertools.pairwise(history):
        if (
            question.role == "user"
            and reply.role == "assistant"
            and reply.status == "answered"
            and question.text is not None
            and reply.text is not None
        ):
            answer = _CITE_MARK.sub("", reply.text.value)
            turns += [PriorTurn("user", question.text.value), PriorTurn("assistant", answer)]
    keep = max(limit, 0) // 2 * 2
    return tuple(turns[len(turns) - keep :]) if keep else ()


_REASONS: dict[str, RefusalReason] = {
    "not_found": "not_found",
    "not_permitted": "no_permission",
    "out_of_scope": "out_of_scope",
}


def _stored_citation(event: CitationEvent) -> NewCitation:
    if event.chunk_id is None:
        msg = "a citation without its chunk cannot be stored"
        raise ValueError(msg)
    clause = None if event.clause_id == event.chunk_id else UUID(event.clause_id)
    return NewCitation(UUID(event.chunk_id), UUID(event.document_version_id), event.quote, clause)


def reply_from(
    completed: MessageCompleted, text: str, citations: list[NewCitation]
) -> AssistantReply:
    """The stored form of one answer. The text is masked like every stored text (I-6)."""
    if completed.outcome != "refused":
        body = shield.mask(text) if text else None
        return AssistantReply("answered", body, citations=citations)
    reason = _REASONS.get(completed.refusal_type or "")
    if reason is None:  # refused with no type: the stream failed (an ``error`` event)
        return AssistantReply("error")
    return AssistantReply("refused", refusal_reason=reason)


Buffer = Callable[[WeaveEvent], Awaitable[None]]


def _buffered(event: WeaveEvent) -> BufferedEvent:
    """Pack a WeaveEvent for the server replay buffer (CH-51). The payload is the SSE wire
    body: `model_dump_json`'s shape, so a replayed frame is byte-identical to the live one."""
    payload = event.model_dump(mode="json", exclude_none=True)
    return BufferedEvent(seq=event.seq, event_type=event.type, payload=payload)


async def _frames(
    events: AsyncIterator[WeaveEvent],
    keep: Keep | None = None,
    buffer: Buffer | None = None,
) -> AsyncIterator[str]:
    """Stream Weave events as SSE frames.

    When ``buffer`` is given, each event is appended to Vault's replay buffer *before* it
    reaches the wire (CH-51, #306): a client that drops mid-stream can reconnect with
    ``Last-Event-ID`` and get what it missed within the 5-minute window. A buffer failure
    is logged but never aborts the live stream — the live client takes priority over a
    hypothetical reconnector.

    Last line of defence (issue #74): if ``run_chat_answer`` raises after any event has
    been yielded (a typed port error Weave did not know how to catch, or a bug), close
    the stream cleanly with one synthetic ``error`` event followed by
    ``message.completed{refused}`` instead of letting the connection drop silently —
    the UI spins forever on a silent drop. Nothing user-facing beyond ``internal_error``
    reaches the wire; the exception is still logged for Pulse.
    """
    message_id: UUID | None = None
    next_seq = 0
    text: list[str] = []
    citations: list[NewCitation] = []
    try:
        async for event in events:
            message_id = event.message_id
            next_seq = event.seq + 1
            if isinstance(event, TextDelta):
                text.append(event.text)
            elif isinstance(event, CitationEvent):
                citations.append(_stored_citation(event))
            elif isinstance(event, MessageCompleted):
                if keep is not None:  # stored before the client hears the answer is complete
                    await keep(reply_from(event, "".join(text), citations))
                _log.info("api.chat.completed", extra={"utinix.answer.outcome": event.outcome})
            if buffer is not None:
                try:
                    await buffer(event)
                except Exception:  # noqa: BLE001 - buffer failure never kills the live stream
                    _log.exception(
                        "api.chat.buffer_append_failed",
                        extra={"utinix.message_id": str(event.message_id)},
                    )
            yield sse_frame(event)
    except Exception:
        _log.exception("api.chat.unhandled", extra={"utinix.message_id": str(message_id)})
        if message_id is None:
            # Nothing has been yielded yet; let the ASGI layer turn this into 500.
            raise
        now = datetime.now(UTC)
        yield sse_frame(
            ErrorEvent(seq=next_seq, message_id=message_id, ts=now, code="internal_error")
        )
        yield sse_frame(
            MessageCompleted(seq=next_seq + 1, message_id=message_id, ts=now, outcome="refused")
        )


@router.post("/api/v1/chats/{chat_id}/messages", operation_id="postChatMessage")
async def post_chat_message(chat_id: str, request: Request) -> Response:
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if services is None:
        return problem(503, "chat_unavailable", "Chat is not configured on this server")
    principal = await authenticate(request)  # Keystone's session, or the dev principal (I-2)
    if isinstance(principal, JSONResponse):
        return principal
    try:
        chat = UUID(chat_id)
        body = NewMessage.model_validate_json(await request.body())
    except (ValueError, ValidationError):
        return problem(400, "invalid_request", "The chat id or the message is not valid")

    message_id = uuid4()
    # The caller's own name (from the verified session, I-2) is the one name a self-introduction
    # leaves unmasked, so the assistant can greet them by it (#CH-33); every other name is masked.
    question = shield.mask(body.question, own_name=principal.display_name or None)
    keep: Keep | None = None
    history: tuple[PriorTurn, ...] = ()
    if services.chats is not None and services.messages is not None:
        who = services.requester_for(principal)
        messages = services.messages
        earlier = await messages.history(who, chat, limit=_READ_LIMIT)  # [] if not the caller's
        history = prior_turns(earlier, services.history_limit)
        try:
            await messages.add_user_message(who, chat, question, request_id=message_id)
        except LookupError:
            return problem(404, "chat_not_found", "No such chat")

        async def keep_reply(reply: AssistantReply) -> None:
            await messages.add_reply(who, chat, reply, request_id=message_id)

        keep = keep_reply
    answer = ChatAnswerRequest(
        message_id=message_id,
        chat_id=chat,
        thread_id=chat,
        query=question.value,
        assistant_id=body.assistant_id,
        stream_thinking=body.show_thinking,
        user_hash=services.user_hash(principal),
        actor_hmac=services.actor_hmac(principal),
        groups=principal.groups,
        model_alias=body.model_id or "reason",
        history=history,
    )
    events = run_chat_answer(
        request=answer, ports=services.ports_for(principal, request_id=message_id)
    )
    buffer: Buffer | None = None
    if services.events is not None and services.chats is not None:
        who = services.requester_for(principal)
        event_buffer = services.events

        async def _append(event: WeaveEvent) -> None:
            # LookupError here means the chat vanished after we opened the stream; drop the
            # buffer silently so the live client still gets its answer (the chat existed when
            # ``add_user_message`` succeeded earlier in this request).
            try:
                await event_buffer.append(who, chat, message_id, _buffered(event))
            except LookupError:
                return

        buffer = _append
    return StreamingResponse(
        _frames(events, keep, buffer),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/api/v1/messages/{mid}:events", operation_id="resumeMessage")
async def resume_message(mid: str, request: Request) -> Response:  # noqa: PLR0911
    """Resume an SSE stream dropped mid-answer (CH-51, #134, #306).

    The client sends the last ``seq`` it saw as the ``Last-Event-ID`` header; the server
    replays buffered events with ``seq > last`` in order, no gaps, within the 5-minute
    replay window. P0 is replay-only: if the answer is still running when the resume
    request arrives, the client gets what has been buffered so far and must call again to
    see more. An unknown id, another user's message, or an expired window all answer 404
    (I-2 — ownership from the session, not the id in the URL).
    """
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if services is None or services.events is None:
        return problem(503, "chat_unavailable", "Chat is not configured on this server")
    principal = await authenticate(request)  # Keystone's session, or the dev principal (I-2)
    if isinstance(principal, JSONResponse):
        return principal
    try:
        message_id = UUID(mid)
    except ValueError:
        return problem(404, "message_not_found", "No such message")

    last_header = request.headers.get("Last-Event-ID", "")
    try:
        after_seq = int(last_header) if last_header else -1
    except ValueError:
        return problem(400, "invalid_request", "Last-Event-ID must be an integer seq")
    if after_seq < -1:
        return problem(400, "invalid_request", "Last-Event-ID must be a non-negative seq")

    who = services.requester_for(principal)
    buffered = await services.events.replay(who, message_id, after_seq)
    if not buffered:
        return problem(404, "message_not_found", "No such message, or its events have expired")

    async def _replay_frames() -> AsyncIterator[str]:
        for event in buffered:
            data = json.dumps(event.payload, ensure_ascii=False)
            yield f"id: {event.seq}\nevent: {event.event_type}\ndata: {data}\n\n"

    return StreamingResponse(
        _replay_frames(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
