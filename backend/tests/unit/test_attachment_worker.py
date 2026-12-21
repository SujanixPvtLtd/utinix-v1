"""Attachment worker: pending → ready (or quarantined / failed), chunks stored for retrieval
(ADR 0023 step 7)."""

from __future__ import annotations

import io
import zipfile
from uuid import UUID, uuid4

from utinix.api.attachment_worker import WorkerDeps, ingest_pending_attachment
from utinix.contracts.text import MaskedText
from utinix.cortex.fakes import FakeEmbedder, FakeReranker
from utinix.lens.api import default_registry
from utinix.shield.fakes import FakeMasker
from utinix.vault.fakes import (
    FakeAttachmentChunkStore,
    FakeAttachmentRepository,
    FakeObjectStore,
)
from utinix.vault.ports import ATTACHMENT_MIME, NewAttachment, Requester, StoredAttachment

ORG = UUID(int=1)
USER = UUID(int=2)
WHO = Requester(org_id=ORG, user_id=USER)
PDF_MIME = ATTACHMENT_MIME["pdf"]
DOCX_MIME = ATTACHMENT_MIME["docx"]
TXT_MIME = ATTACHMENT_MIME["txt"]


def _pdf(body: bytes = b"1 0 obj\n<< /Type /Catalog >>\nendobj\n") -> bytes:
    return b"%PDF-1.4\n" + body + b"%%EOF\n"


def _docx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr("[Content_Types].xml", b"<?xml version='1.0'?><Types/>")
        archive.writestr(
            "word/document.xml",
            b"<?xml version='1.0'?><document xmlns='http://schemas.openxmlformats.org/"
            b"wordprocessingml/2006/main'><body><p><r><t>Hello world</t></r></p></body>"
            b"</document>",
        )
    return buf.getvalue()


async def _store_attachment(
    repo: FakeAttachmentRepository,
    objects: FakeObjectStore,
    payload: bytes,
    mime: str,
    kind: str,
) -> StoredAttachment:
    import hashlib  # noqa: PLC0415

    object_id = await objects.put(
        payload, mime=mime, privacy_class="PER", display_name=MaskedText("file"), created_by=USER
    )
    new = NewAttachment(
        chat_id=uuid4(),
        filename=MaskedText("file.bin"),
        kind=kind,  # type: ignore[arg-type]
        mime=mime,
        size_bytes=len(payload),
        sha256=hashlib.sha256(payload).hexdigest(),
        object_id=object_id,
    )
    return await repo.create(WHO, new)


def _deps(
    repo: FakeAttachmentRepository, objects: FakeObjectStore, chunks: FakeAttachmentChunkStore
) -> WorkerDeps:
    return WorkerDeps(
        attachments=repo,
        objects=objects,
        chunks=chunks,
        embedder=FakeEmbedder(),
        registry=default_registry(),
        masker=FakeMasker(),
        worker_id="w1",
    )


async def test_a_docx_is_ingested_and_chunks_are_stored() -> None:
    repo = FakeAttachmentRepository()
    objects = FakeObjectStore()
    chunks = FakeAttachmentChunkStore()
    row = await _store_attachment(repo, objects, _docx(), DOCX_MIME, "docx")
    outcome = await ingest_pending_attachment(_deps(repo, objects, chunks), row)
    assert outcome == "ready"
    refreshed = await repo.get(WHO, row.chat_id, row.id)
    assert refreshed is not None
    assert refreshed.status == "ready"
    assert refreshed.chunk_count is not None and refreshed.chunk_count > 0
    assert chunks.chunks[row.id]
    assert chunks.chunks[row.id][0].chat_id == row.chat_id


async def test_an_empty_pdf_is_quarantined_as_empty_document() -> None:
    # A PDF without a text layer: pypdf parses but extracts nothing.
    repo = FakeAttachmentRepository()
    objects = FakeObjectStore()
    chunks = FakeAttachmentChunkStore()
    row = await _store_attachment(
        repo, objects, _pdf(b"1 0 obj\n<< /Type /Catalog >>\nendobj\n"), PDF_MIME, "pdf"
    )
    outcome = await ingest_pending_attachment(_deps(repo, objects, chunks), row)
    assert outcome == "quarantined"
    refreshed = await repo.get(WHO, row.chat_id, row.id)
    assert refreshed is not None
    assert refreshed.status == "quarantined"
    assert refreshed.error_code in {"empty_document", "corrupt", "extraction_failed"}


async def test_another_worker_claiming_first_leaves_the_row_alone() -> None:
    repo = FakeAttachmentRepository()
    objects = FakeObjectStore()
    chunks = FakeAttachmentChunkStore()
    row = await _store_attachment(repo, objects, _docx(), DOCX_MIME, "docx")
    # Another worker gets there first.
    assert await repo.mark_ingesting("other", row.id) is True
    outcome = await ingest_pending_attachment(_deps(repo, objects, chunks), row)
    assert outcome == "skipped"


async def test_chunks_are_searchable_by_cosine_similarity() -> None:
    repo = FakeAttachmentRepository()
    objects = FakeObjectStore()
    chunks = FakeAttachmentChunkStore()
    row = await _store_attachment(repo, objects, _docx(), DOCX_MIME, "docx")
    chunks.track(WHO, row.chat_id)
    await ingest_pending_attachment(_deps(repo, objects, chunks), row)

    embedder = FakeEmbedder()
    [query_vec] = await embedder.embed(["anything"], kind="query")
    hits = await chunks.search(WHO, row.chat_id, query_vec, k=5)
    assert hits
    assert hits[0].attachment_id == row.id


async def test_a_stranger_sees_no_attachment_chunks() -> None:
    repo = FakeAttachmentRepository()
    objects = FakeObjectStore()
    chunks = FakeAttachmentChunkStore()
    row = await _store_attachment(repo, objects, _docx(), DOCX_MIME, "docx")
    chunks.track(WHO, row.chat_id)
    await ingest_pending_attachment(_deps(repo, objects, chunks), row)

    stranger = Requester(org_id=ORG, user_id=UUID(int=99))
    embedder = FakeEmbedder()
    [query_vec] = await embedder.embed(["anything"], kind="query")
    hits = await chunks.search(stranger, row.chat_id, query_vec, k=5)
    assert hits == []
