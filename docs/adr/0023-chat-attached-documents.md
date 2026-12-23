# 0023. Chat-attached documents

- Status: Proposed
- Date: 2026-12-21 (status corrected 2026-12-23 after #455)
- Owner: Lens (Narashimha), with Weave (Madhan), Shield (Kartick) and Vault (Indra)
- Reviewers: leads, layer owners of Lens / Weave / Shield / Vault

> **Phase note (2026-12-23).** Plan 03 lists CH-03 / CH-04 / CH-08 (attach menu,
> upload from computer, attachment chips) under **P1: core workspace**, not P0.
> The playbook on #312 records a 2026-12-21 scope decision to defer ephemeral
> chat-attached uploads until the admin collections flow is live on Spark A
> (option A vs B). Shipping the stack in P0 therefore needs a lead ruling that
> re-phases the three catalogue items into P0, or the route must live behind an
> off-by-default server-side capability flag (AGENTS.md: "Build only features
> in the current phase. Anything else is hidden behind a capability flag.")
> until the ruling lands. This ADR stays **Proposed** until then; see #455 for
> the open thread.

## Context

Plan 03 §4 ("Converse") distinguishes admin-curated knowledge collections from personal
documents the user drops into a chat ("summarize this PDF for me"). The two have very
different scopes:

- **Admin collections** are reviewed, versioned, audience-scoped, and shared across an org.
  They feed every chat's retrieval by `RetrievalScope.groups` (ADR 0006).
- **Chat-attached documents** are one person's uploads, visible only inside the one chat
  they were dropped into. They do not need peer review, they do not survive the chat's
  deletion, and they must never bleed into another chat's retrieval (I-5).

Without a path for chat-attached documents, every "summarize that policy I just sent"
becomes a copy-paste, which loses the document's structure and the ability to cite back.
With one path for both, chat uploads would contaminate admin retrieval — a billing agent
could upload a leaked internal memo and every other agent would start seeing its chunks.

Supported types are kept tight on purpose: PDF, DOCX, TXT, JSON. HR records, spreadsheets,
images and audio belong in a different workflow (consumer-data intake for HR, Lens OCR for
images, Cortex audio for voice). Adding a type means adding an extractor and a MIME
signature, so the list must grow one extractor at a time.

## Decision

A chat-attached document is accepted on `POST /api/v1/chats/{chat_id}/attachments`, scanned
and stored before Lens ingests it, then available to the one chat it was dropped into (and
only its owner). The flow has nine steps, each the responsibility of exactly one layer.

### 1. Vault port and fake (step 1, #293)

`vault.AttachmentRepository` is the write and read surface. Its port is defined in
`utinix/vault/ports.py`:

* `AttachmentKind = Literal["pdf", "docx", "txt", "json"]`
* `AttachmentStatus = Literal["pending", "ingesting", "ready", "failed", "quarantined"]`
* `ATTACHMENT_MIME`: kind → sniffed MIME (fixed map, enforced in SQL too).
* `MAX_ATTACHMENT_BYTES = 20 MiB` per file; `MAX_CHAT_ATTACHMENT_BYTES = 50 MiB` per chat.
* `NewAttachment`, `StoredAttachment`, `AttachmentRepository` (`create`, `get`,
  `list_for_chat`, `chat_total_bytes`, `mark_ingesting`, `mark_ready`, `mark_failed`,
  `mark_quarantined`, `delete`).
* `check_new_attachment(new)`: shared validator enforcing the port's shape.

The fake in `vault/fakes.py` models the Postgres rules verbatim: owner-only reads and writes
(a stranger sees `None`/`[]`/`False`), idempotency on `(chat_id, sha256)`, state-machine
transitions enforced by worker claim.

### 2. Postgres adapter (step 2, #294)

Migration `20261221_0019_chat_attachment.py` adds:

* `conversation.attachment` table with `UNIQUE (chat_id, sha256) WHERE deleted_at IS NULL`.
* FK to `conversation.chat` (`ON DELETE CASCADE`) and to `storage.stored_object`.
* `chat_attachment` added to `owner_kind` in `storage.stored_object`.
* CHECK constraints keep the port's shape in SQL: kind whitelist, MIME regex, size in
  `(0, MAX_ATTACHMENT_BYTES]`, sha256 hex, error_code snake_case, `ready ⇒ chunk_count`,
  `(failed|quarantined) ⇒ error_code`.
* `attachment_own` RLS policy for `utinix_api`: an attachment is visible only when
  `current_user_id()` owns the chat it belongs to.
* Three `SECURITY DEFINER` functions as the worker's only write path:
  `claim_attachment(worker, attachment_id)`, `finish_attachment(worker, id, status,
  chunk_count, error_code, detail)`, `quarantine_attachment(worker, id, error_code, detail)`.

`PostgresAttachmentRepository` in `vault/internal/attachments.py` uses a per-request
`_as_user(engine, who)` context manager; worker methods call the `SECURITY DEFINER`
functions directly so RLS does not block the worker.

### 3. Lens MIME sniffer and PDF extractor (step 3, #295)

`lens.sniff(payload) -> str | None` recognises PDF (`%PDF-` magic), DOCX (ZIP with
`word/document.xml` and `[Content_Types].xml`), JSON (`json.loads` on UTF-8 head), TXT
(UTF-8 head without C0 / C1 controls). Empty payloads return `None`. `lens.verify(payload,
declared_mime) -> bool` is the API gate.

`PdfExtractor` uses `pypdf>=5.1` (BSD-3-Clause) with an `import-linter` wall
(`pypdf-only-lens`, `allow_indirect_imports = true`). Each page becomes one `Block` with its
page number. Encrypted PDFs raise `IngestionError(reason=ENCRYPTED)`; PDFs with no text
layer raise `IngestionError(reason=EMPTY_DOCUMENT, detail="no_text_layer")`. Document
`/Title` metadata is deliberately ignored (I-1).

### 4. Lens DOCX and JSON extractors (step 4, #296)

`DocxExtractor` parses Office XML through `defusedxml>=0.7` (PSF-2.0, wall:
`defusedxml-only-lens`). Billion-laughs protection comes from `defusedxml`; the ZIP is
size-capped at 32 MiB on the `word/document.xml` entry. `Heading1..Heading9` and `Title`
styles become `HEADING` blocks; `<w:numPr>` becomes `LIST_ITEM`; tables render as
`header: value` rows via a shared `render_row` helper. `docProps/core.xml` title is
ignored.

`JsonExtractor` flattens leaves to `PARAGRAPH` blocks with `path: value` rendering, carrying
the breadcrumb on `Block.path`. Limits: depth 64, path length 200. Scalars render in JSON
form (`null`, `true`/`false`, numbers via `repr`) so round-tripping is faithful.

### 5. Shield upload scan (step 5, #297)

`shield.scan_upload(payload, mime, *, scanner=None) -> UploadVerdict` runs the last gate
before Lens:

1. Size cap (defence in depth; the port layer already caps).
2. MIME whitelist check.
3. EICAR test-signature match — refused regardless of MIME.
4. Format-aware policy rules:
   * PDF: `/Encrypt`, `/JavaScript` or `/JS`, `/EmbeddedFile` (each with a delimiter-aware
     name-token match).
   * DOCX: not a valid ZIP, or `word/vbaProject.bin` (macros).
5. Optional plug-in `MalwareScanner` (clamd, YARA, cloud API) is consulted last.

Reasons are stable `UploadBlockReason` codes the API maps to HTTP status; never any payload
content (I-1).

### 6. API route (step 6, #299)

`POST /api/v1/chats/{chat_id}/attachments` (multipart `file` field) and
`GET /api/v1/chats/{chat_id}/attachments`. The route is glue:

* Ownership check: `ChatRepository.get(who, chat_id)`; a stranger's chat 404s (I-5).
* Filename: `shield.mask` at ingress, truncated to 100 characters (I-6). Only `MaskedText`
  reaches storage.
* MIME: `lens.sniff` wins over the client's declared MIME. An unknown type is 415.
* Scan: `shield.scan_upload`; a block is 422 with the scan reason as the code.
* Per-chat cap: `attachments.chat_total_bytes + size > MAX_CHAT_ATTACHMENT_BYTES` is 413.
* Store: `objects.put(bytes, privacy_class="PER", display_name=filename, created_by=user)`.
* Insert: `attachments.create(who, NewAttachment(...))`. `(chat_id, sha256)` idempotency
  means a retried upload returns the same row.

### 7. Lens worker (step 7)

A worker loop in `utinix_server.lens_worker` polls `AttachmentRepository` for
`status="pending"` rows and, for each one:

1. `mark_ingesting(worker, attachment_id)` — the only claim; a worker that cannot claim
   skips the row.
2. Load bytes via `objects.get(object_id)`; a `PermissionError` (blocked object) ⇒
   `mark_quarantined(...reason="object_blocked")`.
3. Run `ExtractorRegistry` for the attachment's MIME → `ParsedDocument`.
4. Chunk via `chunk_document`; embed via the Cortex embedder.
5. Persist chunks to `AttachmentChunkStore` keyed by `(chat_id, attachment_id)`. The store
   is **in-memory on P0** (see **Consequences**).
6. `mark_ready(worker, attachment_id, chunk_count=...)`.

Typed failures:

| IngestionError reason | Transition |
|---|---|
| `ENCRYPTED`, `EMPTY_DOCUMENT`, `CORRUPT`, `UNSUPPORTED_TYPE` | `mark_quarantined` |
| extractor bug (any other `Exception`) | `mark_failed`, detail = exception type name |
| embedder down (`CortexError`) | `mark_failed`, retryable until `MAX_ATTEMPTS` |

Attachment chunk audience is implicit: the chunks belong to the chat, so the only lookup key
is `(chat_id, attachment_id)`. The retriever filters by that; there is no cross-chat index.

### 8. Retrieval union (step 7, same PR)

`VaultRetriever` is given the active chat's id when Weave calls it. When the chat has at
least one `ready` attachment, the retriever runs two searches in parallel and merges by
rank:

* Admin collections: `RetrievalPort.retrieve(scope, text, dense, as_of, k=RETRIEVE_K)`.
* Chat attachments: `AttachmentChunkStore.search(chat_id, dense, k=RETRIEVE_K)`.

Reciprocal-rank fusion (same `RRF_K=60`) combines the two before the reranker chooses the
top `EVIDENCE_N`. The source title for an attachment chunk is its filename; the citation
`doc_id` is the attachment id, so a quote opens to the uploaded document rather than a
collection one.

### 9. SPA upload (step 8)

The chat composer gets a drop zone that accepts PDF / DOCX / TXT / JSON up to 20 MiB. The
UI reads the stored attachment list on chat open (`GET`) and polls while any attachment is
`pending` or `ingesting`. Each attachment shows its masked filename, size, and status
badge. `failed` and `quarantined` rows show the stable `errorCode` so the user understands
*why* (e.g. "macro_enabled" → "Macros are not allowed. Re-save without macros.").

## Alternatives considered

| Option | Why not |
|---|---|
| Admin ingestion queue for chat attachments | Would require admin review of every personal upload; defeats the point of a per-chat scratchpad. |
| Attachments as a new admin "collection" with the user as the audience | RLS by group does not express "this chat only"; a user in two chats would see the first chat's upload in the second. |
| OCR, images, audio from day one | No current need for the chat path; each adds a model and a Spark budget. Adding a type means adding one extractor, which is cheap later. |
| Browser uploads straight to SeaweedFS via a pre-signed URL | The signed URL would need to encode the chat id and the sha256; our tokens are 128-bit (I-10) and would be short-lived either way. More importantly, the API would lose the chance to run Shield before the bytes land in object storage. |
| Encrypted attachments | The MIME sniffer cannot read them, Shield cannot scan them, and the extractor cannot chunk them. We refuse encrypted PDFs (`pdf_encrypted`) rather than store an opaque blob the user cannot search. |
| Persist attachment chunks to Postgres `conversation.attachment_chunk` on P0 | In scope later; needs a migration, an RLS policy, and a pgvector column. On P0 the chunks live in process memory of the one worker so the end-to-end "summarize that PDF" flow works without blocking on schema work. Documented in **Consequences** as the P0 limit. |

## Switch trigger

We revisit this if any of the following hold:

* The in-memory `AttachmentChunkStore` falls over at `--workers N` or on restart
  (expected — triggers the Postgres migration described below).
* The MIME whitelist needs a fifth type (e.g. ODT or EPUB).
* An `UploadBlockReason` category reports > 1% false positives across a week of upload
  traffic in Pulse.

## Consequences

**Easier.** The user can drop a policy PDF into a chat and ask about it directly, without
copy-paste losing the document's structure. A quote in the answer opens to the uploaded
document. The admin curation path is untouched: reviewed documents still flow through
`CollectionRef` and the existing ingestion queue.

**Harder.** Every layer now has to know the *chat* an attachment belongs to:

* Vault's RLS joins `conversation.attachment` to `conversation.chat`.
* Shield's upload scan is a new rail that grows with every new signature we trust.
* Lens has one more code path (the attachment worker) that reads from a per-chat chunk
  store instead of the collection one.

**Must verify.**

* **I-1**: no attachment payload reaches logs or traces. Covered by `scan_upload` returning
  codes-only, by `MaskedText` as the only filename type, and by `IngestionError.detail_code`
  being an exception type name, never a message.
* **I-5**: a stranger's chat is invisible. Covered by RLS on `conversation.attachment`, by
  the API's `ChatRepository.get` up-front check, and by a unit test under
  `test_api_attachments.py::test_listing_another_users_chat_returns_an_empty_set`.
* **I-6**: masking at ingress with no unmask. The route calls `shield.mask` before anything
  about the filename is stored; `require_masked(new.filename, "attachment filename")` is in
  the port's shared validator.

**P0 limits.** The `AttachmentChunkStore` lives in process memory for now. Behind
`uvicorn --workers N` an attachment ingested by worker A is unreachable to worker B.
Restart clears everything. This is fine on Spark A (one process, one worker) but will not
survive HA. The migration that lands a Postgres `conversation.attachment_chunk` table with
pgvector and the same RLS as `conversation.attachment` is the next ADR after staging.

**Follow-ups.**

* Postgres attachment chunks (new ADR when Spark B is in use).
* Share-link ingestion of an attachment into an admin collection, when a user asks to
  promote their chat upload. Four-eyes gated (I-8).
* Tabular chat attachments (XLSX / CSV) reuse Lens's `TabularExtractor` through the same
  port once the admin pipeline stabilises on it.
