"""POST /api/v1/chats/{chat_id}/messages: one grounded answer, streamed as SSE (CH-32).

Contract: ``contracts/openapi/chat.yaml`` (postChatMessage) and
``contracts/sse/events.schema.json``.
Weave decides what is said; this module only checks the caller and the body, runs Weave, and
writes its events to the wire. The question is masked by Shield before Weave, retrieval or a
model sees it (CH-33, I-6), and is never logged (I-1).

Owner: Weave (Madhan).
"""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Self
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from utinix.api.auth import authenticate
from utinix.api.wiring import ChatServices
from utinix.contracts.text import MaskedText
from utinix.shield import api as shield
from utinix.vault.ports import (
    AssistantReply,
    MessageRepository,
    NewCitation,
    Requester,
    StoredMessage,
)
from utinix.weave import ChatAnswerRequest, PriorTurn, WeaveEvent, run_chat_answer
from utinix.weave.internal.events import (
    CitationEvent,
    ErrorEvent,
    MessageCompleted,
    MessageStopped,
    TextDelta,
)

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


_REFUSAL_REASON_MAP: dict[str, str] = {
    "not_found": "not_found",
    "out_of_scope": "out_of_scope",
    "not_permitted": "no_permission",
}


async def _frames(
    events: AsyncIterator[WeaveEvent], capture: _ReplyCapture | None = None
) -> AsyncIterator[str]:
    """Stream Weave events as SSE frames.

    Last line of defence (issue #74): if ``run_chat_answer`` raises after any event has
    been yielded (a typed port error Weave did not know how to catch, or a bug), close
    the stream cleanly with one synthetic ``error`` event followed by
    ``message.completed{refused}`` instead of letting the connection drop silently —
    the UI spins forever on a silent drop. Nothing user-facing beyond ``internal_error``
    reaches the wire; the exception is still logged for Pulse.

    When ``capture`` is given, every event is also fed to it so the caller can persist
    the answered reply (text + citations) or the typed refusal after the stream closes.
    """
    message_id: UUID | None = None
    next_seq = 0
    try:
        async for event in events:
            message_id = event.message_id
            next_seq = event.seq + 1
            if event.type == "message.completed":
                _log.info("api.chat.completed", extra={"utinix.answer.outcome": event.outcome})
            if capture is not None:
                capture.observe(event)
            yield sse_frame(event)
    except Exception:
        _log.exception("api.chat.unhandled", extra={"utinix.message_id": str(message_id)})
        if message_id is None:
            # Nothing has been yielded yet; let the ASGI layer turn this into 500.
            raise
        now = datetime.now(UTC)
        err = ErrorEvent(seq=next_seq, message_id=message_id, ts=now, code="internal_error")
        done = MessageCompleted(seq=next_seq + 1, message_id=message_id, ts=now, outcome="refused")
        if capture is not None:
            capture.observe(err)
            capture.observe(done)
        yield sse_frame(err)
        yield sse_frame(done)


class _ReplyCapture:
    """Accumulates the answer's text and citations for Vault.

    The FSM emits ``text.delta`` and one ``citation`` per cited chunk after verify, then
    ``message.completed``. We keep exactly what Vault needs: masked text (I-6), the
    typed refusal reason, and the citations (chunk_id + doc_version + quote). An error
    outcome leaves ``status = "error"`` with no text or citations.
    """

    __slots__ = ("_citations", "_outcome", "_refusal_type", "_text")

    def __init__(self) -> None:
        self._text: list[str] = []
        self._citations: list[NewCitation] = []
        self._outcome: str | None = None
        self._refusal_type: str | None = None

    def observe(self, event: WeaveEvent) -> None:
        if isinstance(event, TextDelta):
            self._text.append(event.text)
        elif isinstance(event, CitationEvent):
            self._citations.append(
                NewCitation(
                    chunk_id=UUID(event.clause_id) if _is_uuid(event.clause_id) else UUID(int=0),
                    document_version_id=UUID(event.document_version_id),
                    quote=event.quote,
                    clause_id=UUID(event.clause_id) if _is_uuid(event.clause_id) else None,
                )
            )
        elif isinstance(event, MessageCompleted):
            self._outcome = event.outcome
            self._refusal_type = event.refusal_type
        elif isinstance(event, MessageStopped):
            self._outcome = "refused"
        elif isinstance(event, ErrorEvent):
            self._outcome = self._outcome or "error"

    def reply(self) -> AssistantReply:
        if self._outcome == "answered":
            return AssistantReply(
                status="answered",
                text=MaskedText("".join(self._text)) if self._text else None,
                citations=tuple(self._citations),
            )
        if self._outcome == "refused":
            reason = _REFUSAL_REASON_MAP.get(self._refusal_type or "", "unsafe_output")
            return AssistantReply(
                status="refused",
                refusal_reason=reason,  # pyright: ignore[reportArgumentType] - keyed by SSE enum
            )
        return AssistantReply(status="error")


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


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

    masked_question = shield.mask(body.question)
    who = services.requester_for(principal) if services.messages is not None else None
    history = await _load_history(services.messages, who, chat, services.history_limit)
    await _save_user_turn(services.messages, who, chat, masked_question, request_id=None)

    message_id = uuid4()
    answer = ChatAnswerRequest(
        message_id=message_id,
        chat_id=chat,
        thread_id=chat,
        query=masked_question.value,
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
    capture = _ReplyCapture() if services.messages is not None and who is not None else None

    async def stream() -> AsyncIterator[str]:
        async for frame in _frames(events, capture=capture):
            yield frame
        if capture is not None and services.messages is not None and who is not None:
            await _save_reply(services.messages, who, chat, capture.reply(), message_id)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


async def _load_history(
    repo: MessageRepository | None,
    who: Requester | None,
    chat_id: UUID,
    limit: int,
) -> tuple[PriorTurn, ...]:
    """Prior answered turns for this chat, oldest first, as text for the Generator prompt.

    Refused and error rows are dropped: the model should not condition on a refusal as if
    it were useful context. The repo returns masked text (I-6), so nothing unmasked ever
    reaches the model. Any failure to load degrades to an empty history and logs — the
    answer still runs.
    """
    if repo is None or who is None:
        return ()
    try:
        rows: list[StoredMessage] = await repo.history(who, chat_id, limit=limit)
    except Exception:  # noqa: BLE001 - persistence must never abort the answer (I-11 P0 trade-off)
        _log.exception("api.chat.history.load_failed")
        return ()
    turns: list[PriorTurn] = []
    for row in rows:
        if row.text is None:
            continue
        if row.role == "assistant" and row.status != "answered":
            continue
        turns.append(PriorTurn(role=row.role, text=row.text.value))
    return tuple(turns)


async def _save_user_turn(
    repo: MessageRepository | None,
    who: Requester | None,
    chat_id: UUID,
    text: MaskedText,
    *,
    request_id: UUID | None,
) -> None:
    if repo is None or who is None:
        return
    try:
        await repo.add_user_message(who, chat_id, text, request_id=request_id)
    except LookupError:
        # Unknown chat for this user — treat as ephemeral: do not fabricate an orphan chat.
        _log.warning("api.chat.save.unknown_chat")
    except Exception:  # noqa: BLE001 - persistence must never abort the answer (I-11 P0 trade-off)
        _log.exception("api.chat.save.user_failed")


async def _save_reply(
    repo: MessageRepository,
    who: Requester,
    chat_id: UUID,
    reply: AssistantReply,
    request_id: UUID,
) -> None:
    try:
        await repo.add_reply(who, chat_id, reply, request_id=request_id)
    except LookupError:
        _log.warning("api.chat.save.unknown_chat")
    except Exception:  # noqa: BLE001 - persistence must never abort the answer (I-11 P0 trade-off)
        _log.exception("api.chat.save.reply_failed")
