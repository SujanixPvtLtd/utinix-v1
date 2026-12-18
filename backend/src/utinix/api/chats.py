"""The caller's chats: create, list, get, rename, star, archive and delete (#123, #134, #161,
#162; CH-17/18/19/35).

Contract: ``contracts/openapi/chat.yaml`` (createChat, listChats, getChat, patchChat,
archiveChat, restoreChat, bulkArchiveChats, bulkDeleteChats, deleteChat). The
server picks a chat's id; every later call names it. Ownership is enforced by Vault's row-level
security on the session user (I-2, I-5): another user's chat looks exactly like no chat, so it
answers 404. Titles are masked by Shield before they are stored (I-6). Nothing here logs text
(I-1). Archive, restore and the bulk variants are #162 (rename and star are #161), each writing
one audit row (I-11) with codes and ids only.

Contract first drafted by Madhan in PR #142.

Owner: Weave (Madhan).
"""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from utinix.api.auth import authenticate
from utinix.api.chat import problem
from utinix.api.dev_identity import Principal
from utinix.api.wiring import ChatServices
from utinix.contracts.text import MaskedText
from utinix.shield import api as shield
from utinix.vault.ports import (
    AuditEvent,
    ChatRepository,
    ChatSummary,
    MessageRepository,
    StoredMessage,
)

_log = logging.getLogger("utinix.api")

router = APIRouter()

_LOCAL = ZoneInfo("Asia/Kolkata")  # "today" and "yesterday" are the utility's days
_TITLE_CHARS = 60
_UNTITLED = "New chat"
# Vault's refusal reasons, as the SSE ``refusal_type`` names them (see chat.py's storing).
_REFUSAL_TYPES = {
    "not_found": "not_found",
    "no_permission": "not_permitted",
    "out_of_scope": "out_of_scope",
}


class NewChat(BaseModel):
    """createChat's body. Only ``prompt`` and ``title`` are honoured in P0."""

    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)

    prompt: str | None = Field(default=None, max_length=4000)
    title: str | None = Field(default=None, max_length=200)
    assistant_id: str | None = Field(default=None, max_length=64, alias="assistantId")
    project_id: str | None = Field(default=None, max_length=64, alias="projectId")
    tools: Sequence[str] = Field(default=(), max_length=32)
    attachments: Sequence[str] = Field(default=(), max_length=32)


class BulkChats(BaseModel):
    """bulkArchive/bulkDelete body: the chat ids the caller selected (#162)."""

    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)

    ids: Sequence[str] = Field(min_length=1, max_length=200)


@dataclass(frozen=True, slots=True)
class _Bound:
    services: ChatServices
    principal: Principal
    chats: ChatRepository
    messages: MessageRepository


async def _bind(request: Request) -> _Bound | JSONResponse:
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if services is None or services.chats is None or services.messages is None:
        return problem(503, "chat_unavailable", "Chats are not stored on this server")
    principal = await authenticate(request)  # Keystone's session, or the dev principal (I-2)
    if isinstance(principal, JSONResponse):
        return principal
    return _Bound(services, principal, services.chats, services.messages)


def title_from(text: str) -> MaskedText | None:
    """A short title from the first question: masked first (I-6), then cut at a word."""
    words = " ".join(shield.mask(text).value.split())
    if not words:
        return None
    if len(words) > _TITLE_CHARS:
        cut = words[:_TITLE_CHARS].rsplit(" ", 1)[0] or words[:_TITLE_CHARS]
        words = cut.rstrip(" ,.;:") + "…"
    return MaskedText(words)


def _when(updated: datetime, now: datetime) -> str:
    days = (now.astimezone(_LOCAL).date() - updated.astimezone(_LOCAL).date()).days
    if days <= 0:
        return "today"
    if days == 1:
        return "yesterday"
    return "thisWeek" if days < 7 else "older"  # within a week


def summary_json(chat: ChatSummary, now: datetime) -> dict[str, Any]:
    """``#/components/schemas/ChatSummary``."""
    out: dict[str, Any] = {
        "id": str(chat.id),
        "title": chat.title.value if chat.title is not None else _UNTITLED,
        "starred": chat.pinned,
        "projectId": None,
        "when": _when(chat.updated_at, now),
        "updatedAt": chat.updated_at.isoformat(),
    }
    if chat.archived_at is not None:  # archived chats carry their archive time (#162)
        at = chat.archived_at.isoformat()
        out["archived"] = {"at": at, "autoAt": at, "auto": False}
    return out


def _message_json(message: StoredMessage) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": str(message.ref.id),
        "role": message.role,
        "createdAt": message.ref.created_at.isoformat(),
    }
    if message.text is not None:
        out["text"] = message.text.value
    if message.role == "assistant":
        out["outcome"] = "answered" if message.status == "answered" else "refused"
        refusal = _REFUSAL_TYPES.get(message.refusal_reason or "")
        if refusal is not None:
            out["refusalType"] = refusal
    return out


def chat_json(
    chat: ChatSummary, history: Sequence[StoredMessage], titles: Mapping[UUID, str], now: datetime
) -> dict[str, Any]:
    """``#/components/schemas/Chat``: the summary, the messages, and their citations.

    Source ids are ``<message id>#<ref>``, the key the chat SPA gives a live citation, so each
    answer's [1] opens its own quote. ``citations`` maps a number to a source id; a later
    answer's [1] replaces an earlier one's there (kept for older clients).
    """
    citations: dict[str, str] = {}
    sources: dict[str, dict[str, Any]] = {}
    for message in history:
        for ref, cite in enumerate(message.citations, start=1):
            source_id = f"{message.ref.id}#{ref}"
            citations[str(ref)] = source_id
            sources[source_id] = {
                "id": source_id,
                "title": titles.get(cite.document_version_id, "Source"),
                "kind": "knowledge-article",
                "via": str(cite.clause_id or cite.chunk_id),
                "excerpt": cite.quote,
                "accessOk": True,
                "retrievedAt": message.ref.created_at.isoformat(),
            }
    return {
        **summary_json(chat, now),
        "messages": [_message_json(m) for m in history],
        "citations": citations,
        "sources": sources,
    }


@router.post("/api/v1/chats", operation_id="createChat", status_code=201)
async def create_chat(request: Request) -> Response:
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    try:
        body = NewChat.model_validate_json(await request.body() or b"{}")
    except ValidationError:
        return problem(400, "invalid_request", "The chat is not valid")
    title = title_from(body.title or body.prompt or "")
    who = bound.services.requester_for(bound.principal)
    chat_id = await bound.chats.create(who, title)
    created = await bound.chats.get(who, chat_id)
    if created is None:  # RLS hid a row this transaction wrote: a wiring bug, fail closed
        return problem(503, "chat_unavailable", "The chat could not be stored")
    return JSONResponse(summary_json(created, bound.services.clock.now()), status_code=201)


@router.get("/api/v1/chats", operation_id="listChats")
async def list_chats(request: Request) -> Response:
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    query = request.query_params
    try:
        limit = max(1, min(int(query.get("limit", "50")), 200))
    except ValueError:
        return problem(400, "invalid_request", "limit must be a number")
    archived = query.get("tab") == "archived"  # #162: the archived tab lists archived chats
    chats = await bound.chats.recent(
        bound.services.requester_for(bound.principal), limit, archived=archived
    )
    if query.get("starred") == "true":
        chats = [c for c in chats if c.pinned]
    needle = query.get("q", "").strip().casefold()
    if needle:
        chats = [c for c in chats if c.title is not None and needle in c.title.value.casefold()]
    now = bound.services.clock.now()
    return JSONResponse({"items": [summary_json(c, now) for c in chats]})


def _chat_id(raw: str) -> UUID | None:
    try:
        return UUID(raw)
    except ValueError:
        return None


@router.get("/api/v1/chats/{chat_id}", operation_id="getChat")
async def get_chat(chat_id: str, request: Request) -> Response:
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    who = bound.services.requester_for(bound.principal)
    wanted = _chat_id(chat_id)
    chat = await bound.chats.get(who, wanted) if wanted is not None else None
    if chat is None or wanted is None:
        return problem(404, "chat_not_found", "No such chat")
    history = await bound.messages.history(who, wanted)
    versions = {c.document_version_id for m in history for c in m.citations}
    titles: dict[UUID, str] = {}
    if versions:
        described = await bound.services.sources.describe(versions)
        titles = {version: source.title for version, source in described.items()}
    return JSONResponse(chat_json(chat, history, titles, bound.services.clock.now()))


@router.delete("/api/v1/chats/{chat_id}", operation_id="deleteChat")
async def delete_chat(chat_id: str, request: Request) -> Response:
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    wanted = _chat_id(chat_id)
    who = bound.services.requester_for(bound.principal)
    if wanted is None or not await bound.chats.delete(who, wanted):
        return problem(404, "chat_not_found", "No such chat")
    return Response(status_code=204)


async def _audit_chat(bound: _Bound, action: str, chat_id: UUID | None, count: int = 1) -> None:
    """One audit row per chat operation (I-11); codes and ids only, never content (I-1).

    Audit must never abort the user's action, the same trade-off the answer path makes.
    """
    repo = bound.services.audit
    if repo is None:  # dev without the audit DB: the action still happens, the row is skipped
        return
    try:
        await repo.record(
            AuditEvent(
                org_id=bound.principal.org_id,
                action=action,
                object_type="chat",
                outcome="success",
                actor_kind="user",
                actor_hmac=bound.services.actor_hmac(bound.principal),
                object_id=str(chat_id) if chat_id is not None else None,
                request_id=uuid4(),
                details={"count": count} if chat_id is None else {},
            )
        )
    except Exception:  # noqa: BLE001 - audit must never abort the user's action (I-11 P0 trade-off)
        _log.exception("chat.audit_failed", extra={"utinix.audit.action": action})


async def _set_archived(request: Request, chat_id: str, *, archive: bool) -> Response:
    """archiveChat / restoreChat (#162): idempotent; another user's chat answers 404 (RLS)."""
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    wanted = _chat_id(chat_id)
    if wanted is None:
        return problem(404, "chat_not_found", "No such chat")
    who = bound.services.requester_for(bound.principal)
    done = (
        await bound.chats.archive(who, wanted)
        if archive
        else await bound.chats.restore(who, wanted)
    )
    if not done:
        return problem(404, "chat_not_found", "No such chat")
    await _audit_chat(bound, "chat.archive" if archive else "chat.restore", wanted)
    return Response(status_code=204)


@router.post("/api/v1/chats/{chat_id}:archive", operation_id="archiveChat")
async def archive_chat(chat_id: str, request: Request) -> Response:
    return await _set_archived(request, chat_id, archive=True)


@router.post("/api/v1/chats/{chat_id}:restore", operation_id="restoreChat")
async def restore_chat(chat_id: str, request: Request) -> Response:
    return await _set_archived(request, chat_id, archive=False)


async def _bulk_chats(request: Request, operation: str) -> Response:
    """bulkArchive / bulkDelete (#162). Ids the caller does not own are skipped: RLS makes them
    invisible anyway, and a per-id error would leak which ones exist. Always 204 on a valid body.
    """
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    try:
        body = BulkChats.model_validate_json(await request.body())
    except ValidationError:
        return problem(400, "invalid_request", "The chat ids are not valid")
    who = bound.services.requester_for(bound.principal)
    done = 0
    for raw in dict.fromkeys(body.ids):  # duplicates in one selection count once
        wanted = _chat_id(raw)
        if wanted is None:
            continue
        changed = (
            await bound.chats.archive(who, wanted)
            if operation == "archive"
            else await bound.chats.delete(who, wanted)
        )
        if changed:
            done += 1
    await _audit_chat(bound, f"chat.bulk_{operation}", None, count=done)
    return Response(status_code=204)


@router.post("/api/v1/chats:bulkArchive", operation_id="bulkArchiveChats")
async def bulk_archive_chats(request: Request) -> Response:
    return await _bulk_chats(request, "archive")


@router.post("/api/v1/chats:bulkDelete", operation_id="bulkDeleteChats")
async def bulk_delete_chats(request: Request) -> Response:
    return await _bulk_chats(request, "delete")
