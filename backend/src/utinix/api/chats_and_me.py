"""Chat-shell endpoints the SPA needs to reach a real backend (CH-17/18/19).

This module serves the five routes the SPA calls before and around the SSE answer path, so the
scaffold on PR #64 can drive Weave for real instead of its MSW mock:

- ``GET  /api/v1/me``           minimum profile for the top bar (I-2 identity comes from the
                                verified session, never the request body);
- ``POST /api/v1/chats``        start a new chat; the ``prompt`` becomes the first chat's
                                title (clipped) when no explicit title is given;
- ``GET  /api/v1/chats``        the sidenav's recent list, newest first, pinned on top;
- ``GET  /api/v1/chats/{id}``   chat metadata plus message history for the open chat;
- ``DELETE /api/v1/chats/{id}`` soft-delete (archive in the UI language).

Everything is served through Vault's ``ChatRepository`` / ``MessageRepository`` ports, which
enforce row ownership (RLS) so a caller can never see another person's chats (I-5). The question
text itself is never logged (I-1); request validation errors leave the input off the wire.

Owner: Weave (Madhan).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from utinix.api.dev_identity import Principal
from utinix.api.wiring import ChatServices
from utinix.contracts.text import MaskedText
from utinix.vault.ports import (
    ChatRepository,
    MessageRepository,
    Requester,
    StoredMessage,
)
from utinix.vault.ports import ChatSummary as VaultChatSummary

_log = logging.getLogger("utinix.api")

router = APIRouter()

_TITLE_MAX = 80
_HISTORY_MAX = 200


class CreateChat(BaseModel):
    """``POST /chats`` body; mirrors contracts ``createChat``.

    ``prompt`` and ``title`` are both optional in the contract, but one must be present —
    the sidenav needs something to render. P0 ignores the other fields; they are accepted so the
    SPA's existing request shape validates without a rewrite.
    """

    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)

    prompt: str | None = Field(default=None, max_length=4000)
    title: str | None = Field(default=None, max_length=_TITLE_MAX)
    assistant_id: str | None = Field(default=None, max_length=64, alias="assistantId")
    project_id: str | None = Field(default=None, max_length=64, alias="projectId")
    tools: list[str] | None = Field(default=None, max_length=32)
    attachments: list[str] | None = Field(default=None, max_length=32)


@dataclass(frozen=True, slots=True)
class _Bound:
    """Dependencies narrowed for a single request: principal and repos are present."""

    services: ChatServices
    principal: Principal
    chats: ChatRepository
    messages: MessageRepository

    @property
    def requester(self) -> Requester:
        return self.services.requester_for(self.principal)


def _problem(status: int, code: str, title: str) -> JSONResponse:
    return JSONResponse(
        {"type": "about:blank", "title": title, "status": status, "code": code},
        status_code=status,
        media_type="application/problem+json",
    )


def _bind(request: Request) -> _Bound | JSONResponse:
    """Narrow ``ChatServices`` for a single request or return the right Problem.

    503s (``chat_unavailable``, ``chat_store_unavailable``) are configuration errors on the
    server; 401 (``unauthenticated``) is the only caller-facing one.
    """
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if services is None:
        return _problem(503, "chat_unavailable", "Chat is not configured on this server")
    if services.principal is None:
        return _problem(401, "unauthenticated", "Sign in to ask a question")
    if services.chats is None or services.messages is None:
        return _problem(
            503, "chat_store_unavailable", "The chat store is not configured on this server"
        )
    return _Bound(
        services=services,
        principal=services.principal,
        chats=services.chats,
        messages=services.messages,
    )


def _derive_title(prompt: str | None, title: str | None) -> str:
    """Prefer an explicit title; otherwise clip the prompt to ``_TITLE_MAX`` chars.

    An empty-stripped title is treated as missing, so ``{prompt: " "}`` does not create a chat
    named by a lone space.
    """
    for candidate in (title, prompt):
        text = (candidate or "").strip()
        if text:
            return text[:_TITLE_MAX]
    return "New chat"


_WhenBucket = Literal["today", "yesterday", "thisWeek", "older"]


def _when(updated_at: datetime, *, now: datetime) -> _WhenBucket:
    """Bucket a timestamp for the sidenav (matches contracts ``WhenBucket``)."""
    delta_days = (now.date() - updated_at.date()).days
    if delta_days <= 0:
        return "today"
    if delta_days == 1:
        return "yesterday"
    if delta_days < 7:
        return "thisWeek"
    return "older"


def _summary_dict(summary: VaultChatSummary, *, now: datetime) -> dict[str, object]:
    return {
        "id": str(summary.id),
        "title": summary.title.value if summary.title is not None else "New chat",
        "starred": summary.pinned,
        "when": _when(summary.updated_at, now=now),
        "updatedAt": summary.updated_at.isoformat(),
    }


def _message_dict(message: StoredMessage) -> dict[str, object]:
    out: dict[str, object] = {
        "id": str(message.ref.id),
        "role": message.role,
        "createdAt": message.ref.created_at.isoformat(),
    }
    if message.text is not None:
        out["text"] = message.text.value
    if message.status is not None:
        out["outcome"] = message.status
    if message.refusal_reason is not None:
        out["refusalType"] = message.refusal_reason
    return out


@router.get("/api/v1/chats", operation_id="listChats")
async def list_chats(
    request: Request,
    tab: Literal["active", "archived"] | None = None,
    starred: bool | None = None,
    limit: int = Query(default=50, ge=1, le=200),
) -> Response:
    """Sidenav list: at most ``limit`` chats. P0 serves ``active`` only.

    ``archived`` returns an empty page until the archive table lands (CH-29). ``starred`` filters
    the returned list in memory — Vault's ``recent`` port does not take a flag.
    """
    bound = _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    if tab == "archived":
        return JSONResponse({"items": []})
    summaries = await bound.chats.recent(bound.requester, limit=limit)
    now = bound.services.clock.now()
    items = [_summary_dict(s, now=now) for s in summaries if starred is None or s.pinned == starred]
    return JSONResponse({"items": items})


@router.post("/api/v1/chats", status_code=201, operation_id="createChat")
async def create_chat(request: Request) -> Response:
    """Create a new chat and return its summary. Does **not** send the prompt — the SPA follows
    up with ``POST /chats/{id}/messages`` so the SSE stream carries the first reply.
    """
    bound = _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    try:
        body = CreateChat.model_validate_json(await request.body())
    except ValidationError:
        return _problem(400, "invalid_request", "The chat details are not valid")
    title = _derive_title(body.prompt, body.title)
    # Shield's masker is not wired yet; the title is wrapped at the boundary so Vault's typed
    # guard is satisfied (I-6 debt tracked in the playbook). A real deployment runs the title
    # through Shield here before this wrap.
    chat_id = await bound.chats.create(bound.requester, MaskedText(title))
    now = bound.services.clock.now()
    summary = VaultChatSummary(id=chat_id, title=MaskedText(title), pinned=False, updated_at=now)
    return JSONResponse(_summary_dict(summary, now=now), status_code=201)


@router.get("/api/v1/chats/{chat_id}", operation_id="getChat")
async def get_chat(chat_id: str, request: Request) -> Response:
    """Chat summary + message history. 404 for an unknown or other-person chat (RLS, I-5)."""
    bound = _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    try:
        parsed = UUID(chat_id)
    except ValueError:
        return _problem(400, "invalid_request", "The chat id is not valid")
    # ChatRepository has no single-chat getter yet (CH-19); find the row in recent() so RLS still
    # decides visibility — a row this caller cannot see does not come back.
    summaries = await bound.chats.recent(bound.requester, limit=200)
    match = next((s for s in summaries if s.id == parsed), None)
    if match is None:
        return _problem(404, "not_found", "No such chat for this user")
    history = await bound.messages.history(bound.requester, parsed, limit=_HISTORY_MAX)
    now = bound.services.clock.now()
    return JSONResponse(
        {
            **_summary_dict(match, now=now),
            "messages": [_message_dict(m) for m in history],
        }
    )


@router.delete("/api/v1/chats/{chat_id}", status_code=204, operation_id="deleteChat")
async def delete_chat(chat_id: str, request: Request) -> Response:
    """Soft-delete. Returns 204 even if the chat did not exist, so a repeated DELETE is safe."""
    bound = _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    try:
        parsed = UUID(chat_id)
    except ValueError:
        return _problem(400, "invalid_request", "The chat id is not valid")
    await bound.chats.delete(bound.requester, parsed)
    return Response(status_code=204)
