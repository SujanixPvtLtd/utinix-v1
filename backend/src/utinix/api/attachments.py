"""Chat-attached documents: upload a PDF, DOCX, TXT or JSON to one of the caller's chats (ADR 0023).

Contract: ``contracts/openapi/chat.yaml`` (uploadAttachment, listAttachments). The attachment
lives only inside the chat and only for its owner (Vault RLS, I-5). Filenames are masked by
Shield before anything about them is stored (I-6); nothing here logs the user's bytes (I-1).

The route is small by design — it is the glue between four layers, not the place to put
their logic:

* Lens sniffs the declared MIME against the actual bytes (``lens.sniff``, ``lens.verify``).
* Shield scans the bytes for EICAR, PDF JavaScript / embedded files, DOCX macros, encrypted
  PDF, and an optional plug-in signature scanner (``shield.scan_upload``).
* Vault stores the bytes in the object store and inserts a ``pending`` attachment row keyed
  on ``(chat_id, sha256)``, so a retried upload returns the same row rather than ingesting a
  20 MiB PDF twice.
* The Lens worker (future step) will turn pending rows into chunks the retriever can reach.

Every failure leaves as ``application/problem+json`` with a stable ``code``; a Shield block
reason is passed through verbatim so the SPA can tell the user why.

Owner: Weave (Madhan), with Lens (Narashimha) on the sniff / worker side.
"""

from __future__ import annotations

import hashlib
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response
from starlette.datastructures import UploadFile

from utinix.api.attachment_worker import WorkerDeps, ingest_pending_attachment
from utinix.api.auth import authenticate
from utinix.api.chat import problem
from utinix.api.dev_identity import Principal
from utinix.api.wiring import ChatServices
from utinix.contracts.text import MaskedText
from utinix.lens import api as lens
from utinix.shield import api as shield
from utinix.vault.ports import (
    ATTACHMENT_MIME,
    MAX_ATTACHMENT_BYTES,
    MAX_CHAT_ATTACHMENT_BYTES,
    AttachmentKind,
    AttachmentRepository,
    ChatRepository,
    NewAttachment,
    ObjectStore,
    StoredAttachment,
)

router = APIRouter()

# The port's kind whitelist, inverted: given a sniffed MIME, which `AttachmentKind` is it?
_KIND_FOR_MIME: Mapping[str, AttachmentKind] = {
    mime: kind for kind, mime in ATTACHMENT_MIME.items()
}
# 100 characters is enough for a human-readable title; longer names are truncated after masking.
_FILENAME_CHARS = 100


@dataclass(frozen=True, slots=True)
class _Bound:
    services: ChatServices
    principal: Principal
    chats: ChatRepository
    attachments: AttachmentRepository
    objects: ObjectStore


async def _bind(request: Request) -> _Bound | JSONResponse:
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if (
        services is None
        or services.chats is None
        or services.attachments is None
        or services.objects is None
    ):
        return problem(503, "attachments_unavailable", "Chat attachments are not stored here")
    principal = await authenticate(request)
    if isinstance(principal, JSONResponse):
        return principal
    return _Bound(services, principal, services.chats, services.attachments, services.objects)


def _chat_id(raw: str) -> UUID | None:
    try:
        return UUID(raw)
    except ValueError:
        return None


def _filename_from(name: str) -> MaskedText | None:
    """Mask the uploaded filename and truncate to a readable length (I-6)."""
    masked = shield.mask(name).value.strip()
    if not masked:
        return None
    return MaskedText(masked[:_FILENAME_CHARS])


def _attachment_json(row: StoredAttachment) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": str(row.id),
        "chatId": str(row.chat_id),
        "filename": row.filename.value,
        "kind": row.kind,
        "mime": row.mime,
        "sizeBytes": row.size_bytes,
        "sha256": row.sha256,
        "status": row.status,
        "createdAt": row.created_at.isoformat(),
        "updatedAt": row.updated_at.isoformat(),
    }
    if row.chunk_count is not None:
        out["chunkCount"] = row.chunk_count
    if row.error_code is not None:
        out["errorCode"] = row.error_code
    return out


@router.post(
    "/api/v1/chats/{chat_id}/attachments",
    operation_id="uploadAttachment",
    status_code=201,
)
async def upload_attachment(  # noqa: PLR0911, PLR0912 - one check, one problem response
    chat_id: str, request: Request
) -> Response:

    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    wanted = _chat_id(chat_id)
    if wanted is None:
        return problem(404, "chat_not_found", "No such chat")
    who = bound.services.requester_for(bound.principal)
    # Owner check up front: Vault's RLS would hide a stranger's chat as 404, and so do we.
    if await bound.chats.get(who, wanted) is None:
        return problem(404, "chat_not_found", "No such chat")

    form = await request.form()
    upload = form.get("file")
    if not isinstance(upload, UploadFile):
        return problem(400, "invalid_request", "A 'file' part is required")
    payload = await upload.read()
    raw_name = upload.filename or ""

    # Defence in depth: the port layer also caps, but the API refuses before writing anything.
    if not payload:
        return problem(400, "invalid_request", "The file is empty")
    if len(payload) > MAX_ATTACHMENT_BYTES:
        return problem(413, "upload_too_large", "The file is larger than the per-file cap")

    filename = _filename_from(raw_name)
    if filename is None:
        return problem(400, "invalid_request", "A non-empty filename is required")

    sniffed = lens.sniff(payload)
    kind = _KIND_FOR_MIME.get(sniffed) if sniffed is not None else None
    if sniffed is None or kind is None:
        return problem(415, "unsupported_media_type", "This file type is not accepted")

    verdict = await shield.scan_upload(payload, sniffed)
    if verdict.blocked():
        return problem(422, verdict.reason or "upload_rejected", "The file was refused")

    total = await bound.attachments.chat_total_bytes(who, wanted)
    if total + len(payload) > MAX_CHAT_ATTACHMENT_BYTES:
        return problem(413, "chat_quota_exceeded", "This chat has no more room for uploads")

    sha256 = hashlib.sha256(payload).hexdigest()
    object_id = await bound.objects.put(
        payload,
        mime=sniffed,
        # PER: personal to the uploader; retrieval for this chat only (I-5).
        privacy_class="PER",
        display_name=filename,
        created_by=who.user_id,
    )
    new = NewAttachment(
        chat_id=wanted,
        filename=filename,
        kind=kind,
        mime=sniffed,
        size_bytes=len(payload),
        sha256=sha256,
        object_id=object_id,
    )
    try:
        row = await bound.attachments.create(who, new)
    except LookupError:
        return problem(404, "chat_not_found", "No such chat")
    if row.status == "pending" and bound.services.attachment_chunks is not None:
        # P0: ingest inline so the chat can use the attachment on the very next question
        # (ADR 0023 "Consequences"). The dedicated Lens worker will drain the same queue in
        # a real deployment.
        worker_deps = WorkerDeps(
            attachments=bound.attachments,
            objects=bound.objects,
            chunks=bound.services.attachment_chunks,
            embedder=bound.services.embedder,
            registry=lens.default_registry(),
            masker=shield.Tier0Masker(),
            worker_id="api-inline",
        )
        await ingest_pending_attachment(worker_deps, row)
        refreshed = await bound.attachments.get(who, wanted, row.id)
        if refreshed is not None:
            row = refreshed
    return JSONResponse(_attachment_json(row), status_code=201)


@router.get("/api/v1/chats/{chat_id}/attachments", operation_id="listAttachments")
async def list_attachments(chat_id: str, request: Request) -> Response:
    bound = await _bind(request)
    if isinstance(bound, JSONResponse):
        return bound
    wanted = _chat_id(chat_id)
    if wanted is None:
        return problem(404, "chat_not_found", "No such chat")
    who = bound.services.requester_for(bound.principal)
    rows = await bound.attachments.list_for_chat(who, wanted)
    return JSONResponse({"items": [_attachment_json(row) for row in rows]})
