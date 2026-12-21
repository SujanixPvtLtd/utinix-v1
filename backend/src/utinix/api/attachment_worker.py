"""The Lens worker side for chat attachments (ADR 0023 step 7).

Takes a `pending` `StoredAttachment`, loads its bytes, extracts, masks, chunks, embeds, and
stores the chunks keyed on `(chat_id, attachment_id)`. Advances the row through
`mark_ingesting` → `mark_ready` / `mark_failed` / `mark_quarantined`.

On P0 the chunk store is in memory of the one worker (Spark A); see ADR 0023's
"Consequences" and switch trigger for when this moves to Postgres. Nothing about the
attachment's bytes is logged (I-1); only stable codes reach the row's `error_code`.

Owner: Lens (Narashimha), wiring by Weave (Madhan).
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

from utinix.cortex import CortexError
from utinix.cortex.ports import EmbedderPort
from utinix.lens.api import (
    DocumentMeta,
    ExtractorRegistry,
    FailureReason,
    IngestionError,
    chunk_document,
)
from utinix.lens.internal.model import Block, MaskedDocument, ParsedDocument, as_masked
from utinix.shield.ports import Masker
from utinix.vault.ports import (
    AttachmentChunk,
    AttachmentChunkStore,
    AttachmentRepository,
    ObjectStore,
    StoredAttachment,
)

_log = logging.getLogger("utinix.attachment.worker")

# Lens's handlers are synchronous, so run them off the event loop. The embedder is async and
# stays on it. Empty chunks are dropped so a zero-chunk document is still a failure.
_MARK_NOT_READY_REASONS: frozenset[FailureReason] = frozenset(
    {
        FailureReason.ENCRYPTED,
        FailureReason.EMPTY_DOCUMENT,
        FailureReason.UNSUPPORTED_TYPE,
        FailureReason.CORRUPT,
    }
)


@dataclass(frozen=True, slots=True)
class WorkerDeps:
    """Everything the attachment worker needs, built once at startup."""

    attachments: AttachmentRepository
    objects: ObjectStore
    chunks: AttachmentChunkStore
    embedder: EmbedderPort
    registry: ExtractorRegistry
    masker: Masker
    worker_id: str


async def ingest_pending_attachment(  # noqa: PLR0911 - one branch per typed outcome
    deps: WorkerDeps, attachment: StoredAttachment
) -> str:
    """Advance one `pending` attachment to `ready` / `failed` / `quarantined`.

    Returns the final status. Never raises: all failures are converted to typed codes and
    recorded on the row. This is the worker's job; a raised error would leave the row in
    `ingesting` forever.
    """
    if not await deps.attachments.mark_ingesting(deps.worker_id, attachment.id):
        # Another worker got it (or the owner deleted the row). Not a failure.
        return "skipped"
    try:
        payload = await deps.objects.get(attachment.object_id)
    except PermissionError:
        await deps.attachments.mark_quarantined(
            deps.worker_id, attachment.id, error_code="object_blocked"
        )
        return "quarantined"
    except LookupError:
        await deps.attachments.mark_failed(
            deps.worker_id, attachment.id, error_code="object_missing"
        )
        return "failed"

    try:
        parsed = await _extract(deps.registry, payload, attachment.mime)
    except IngestionError as exc:
        if exc.reason in _MARK_NOT_READY_REASONS:
            await deps.attachments.mark_quarantined(
                deps.worker_id, attachment.id, error_code=exc.reason.value, detail=exc.detail_code
            )
            return "quarantined"
        await deps.attachments.mark_failed(
            deps.worker_id, attachment.id, error_code=exc.reason.value, detail=exc.detail_code
        )
        return "failed"
    except Exception as exc:  # noqa: BLE001 - converts, does not swallow
        await deps.attachments.mark_failed(
            deps.worker_id,
            attachment.id,
            error_code="extraction_failed",
            detail=type(exc).__name__,
        )
        return "failed"

    masked = _mask_document(deps.masker, parsed)
    chunks = chunk_document(masked)
    if not chunks:
        await deps.attachments.mark_quarantined(
            deps.worker_id, attachment.id, error_code="empty_document", detail="no_chunks"
        )
        return "quarantined"

    try:
        embeddings = await deps.embedder.embed([c.text for c in chunks], kind="document")
    except CortexError as exc:
        _log.warning("attachment.embed.failed", extra={"utinix.detail": type(exc).__name__})
        await deps.attachments.mark_failed(
            deps.worker_id,
            attachment.id,
            error_code="embed_unavailable",
            detail=type(exc).__name__,
        )
        return "failed"

    stored_chunks = tuple(
        AttachmentChunk(
            attachment_id=attachment.id,
            chat_id=attachment.chat_id,
            ordinal=chunk.ordinal,
            content=chunk.text,
            embedding=tuple(embedding),
            breadcrumb=chunk.breadcrumb,
            page=chunk.page,
        )
        for chunk, embedding in zip(chunks, embeddings, strict=True)
    )
    await deps.chunks.store(stored_chunks)
    await deps.attachments.mark_ready(deps.worker_id, attachment.id, chunk_count=len(stored_chunks))
    return "ready"


async def _extract(registry: ExtractorRegistry, payload: bytes, mime: str) -> ParsedDocument:
    """Resolve the MIME and run the extractor off the event loop (sync handlers block)."""
    candidates = registry.resolve(mime)
    if not candidates:
        raise IngestionError(FailureReason.UNSUPPORTED_TYPE, mime.replace("/", "_"))
    meta = DocumentMeta(title="", media_type=mime)
    first: IngestionError | None = None
    for extractor in candidates:
        try:
            return await asyncio.to_thread(extractor.parse, payload, meta)
        except IngestionError as exc:
            first = first if first is not None else exc
    raise first or IngestionError(FailureReason.UNSUPPORTED_TYPE, "no_handler")


def _mask_document(masker: Masker, document: ParsedDocument) -> MaskedDocument:
    """Mask block text with Shield's sync `Masker` port. Block text is masked before storage,
    the same rule as every other ingestion path (I-6)."""
    masked_blocks: list[Block] = []
    for block in document.blocks:
        masked_text = masker.mask(block.text).value if block.text.strip() else block.text
        masked_blocks.append(
            Block(kind=block.kind, text=masked_text, path=block.path, page=block.page)
        )
    return as_masked(meta=document.meta, blocks=tuple(masked_blocks), redaction_count=0)


async def run_pending_attachments(
    deps: WorkerDeps, who: tuple[UUID, UUID], chat_id: UUID
) -> Sequence[str]:
    """Drain all `pending` attachments in one chat. Returns each attempted row's outcome.

    `who` is `(org_id, user_id)`: the requester the worker acts as. The attachment repo's
    list is per-user; a worker in a real deployment would use its own admin route instead.
    This helper is for the inline path on P0 (one process, one worker).
    """
    from utinix.vault.ports import Requester  # noqa: PLC0415 - avoid circular import at module load

    requester = Requester(org_id=who[0], user_id=who[1])
    rows = await deps.attachments.list_for_chat(requester, chat_id)
    results: list[str] = []
    for row in rows:
        if row.status != "pending":
            continue
        results.append(await ingest_pending_attachment(deps, row))
    return results


__all__ = ["WorkerDeps", "ingest_pending_attachment", "run_pending_attachments"]
