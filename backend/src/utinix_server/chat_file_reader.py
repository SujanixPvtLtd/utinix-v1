"""The Lens file flow's worker step: read one chat file into Vault (``UTINIX_FILE_FLOW=lens``).

Runs inside the Lens worker, ahead of a knowledge job, because a person is waiting in the
chat. It runs as ``utinix_worker``: it claims a file through Vault's functions, reads the bytes
(only clean ones: the object store refuses a blocked or unscanned file), has Lens read them on
the Chat lane (masked, chunked, embedded; 60 s, 50 pages) and stores the chunks. It never sees
the file's name or owner (I-6), and logs codes only (I-1).

Outcomes, also counted in Pulse (``utinix_chat_files``):
    ready        chunks stored; the next answer in that chat may quote them
    failed       Lens refused the file (a typed reason, shown to the user)
    quarantined  the scan blocked it
    released     a service was down; the file waits for the next try
Owner: Vault (Indra).
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Final, Literal

from utinix.lens.api import (
    AttachmentDeps,
    AttachmentUnavailable,
    IngestionError,
    read_attachment,
)
from utinix.pulse import METRICS
from utinix.vault.ports import (
    AttachmentRepository,
    ChatFileChunk,
    ChatFileStore,
    ClaimedChatFile,
    ObjectStore,
    ScanPending,
)

_log = logging.getLogger("utinix.vault.chat_files")

STALE_AFTER: Final = timedelta(minutes=10)  # a claim older than this is a dead worker's
Outcome = Literal["ready", "failed", "quarantined", "released"]


@dataclass(frozen=True, slots=True)
class ChatFileReader:
    """What one worker needs to read chat files. All ports; the worker builds the real ones."""

    files: ChatFileStore
    attachments: AttachmentRepository
    objects: ObjectStore
    lens: AttachmentDeps
    worker: str
    store: Literal["seaweedfs", "local"] = "local"


async def read_next_chat_file(reader: ChatFileReader) -> Outcome | None:
    """Claim and read the oldest waiting chat file. None when there is none."""
    claimed = await reader.files.claim_next(reader.worker)
    if claimed is None:
        return None
    started = time.perf_counter()
    outcome = await _read(reader, claimed)
    seconds = time.perf_counter() - started
    ready_after = (
        (datetime.now(UTC) - claimed.created_at).total_seconds() if outcome == "ready" else None
    )
    METRICS.chat_file(outcome, seconds, ready_after)
    _log.info("vault.chat_file.read", extra={"utinix.outcome": outcome})
    return outcome


async def _read(reader: ChatFileReader, claimed: ClaimedChatFile) -> Outcome:  # noqa: PLR0911 - one return per outcome
    file_id, obj = claimed.attachment_id, claimed.object_id
    fetching = time.perf_counter()
    try:
        payload = await reader.objects.get(obj)
    except PermissionError:  # the scanner blocked it
        await reader.attachments.mark_quarantined(
            reader.worker, file_id, error_code="blocked_by_scan"
        )
        return "quarantined"
    except LookupError:
        await reader.attachments.mark_failed(reader.worker, file_id, error_code="file_missing")
        return "failed"
    except (ScanPending, ConnectionError):  # ScanPending is a ConnectionError: try later
        await reader.files.release(reader.worker, file_id)
        return "released"
    METRICS.store_op(reader.store, "get", time.perf_counter() - fetching)
    try:
        # The file's real name stays with the API; Lens gets the kind as a type hint only.
        read = await read_attachment(reader.lens, payload, filename=f"file.{claimed.kind}")
    except AttachmentUnavailable:
        await reader.files.release(reader.worker, file_id)
        return "released"
    except IngestionError as error:
        await reader.attachments.mark_failed(reader.worker, file_id, error_code=error.reason.value)
        return "failed"
    chunks = [
        ChatFileChunk(
            ordinal=c.ordinal,
            content=c.text,
            breadcrumb=c.breadcrumb,
            page=c.page,
            embedding=c.embedding.dense,
        )
        for c in read.chunks
    ]
    if not await reader.files.store_chunks(reader.worker, file_id, chunks):
        return "released"  # the claim was reaped or the file deleted meanwhile
    if not await reader.attachments.mark_ready(reader.worker, file_id, chunk_count=len(chunks)):
        return "released"
    return "ready"


async def reap_chat_files(reader: ChatFileReader) -> int:
    """Give dead workers' claims back to the queue."""
    reaped = await reader.files.reap(STALE_AFTER)
    if reaped:
        _log.warning("vault.chat_file.reaped", extra={"utinix.items": reaped})
    return reaped
