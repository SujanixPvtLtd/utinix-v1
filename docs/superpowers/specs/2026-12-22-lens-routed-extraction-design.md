# Design: Lens routed extraction (Docling first, sandboxed)

Date: 2026-12-22
Owner: Narasimha (Lens, `@SujanixPvtLtd/lens`)
Feature: KN-06 / AD-KN-13 (issue #132), plus the Lens parts of #86, #88, #93
Status: Approved by the owner, 2026-12-22. Batch 1 (PRs 1 to 5) is open as #363 to #367.
Builds on: the Lens ingestion worker design of 2026-12-16 (on branch
`docs/LN-01-ingestion-notes`, not yet on `main`) and `narasimha/lens_plan/lens_plan_claude.md`
(extractor and embedder research, Flow E).

## 0. Decisions taken with the owner (2026-12-22)

| Decision | Choice |
|---|---|
| Relation to Madhan's #295/#296 (pypdf, DOCX) | Docling first for PDF and PPTX; his extractors are the fallback. **Amended 2026-12-22:** DOCX reads with python-docx (built on #296) first and Docling second, because Docling drops Word's automatic numbering (3.2.1, (a)), and those numbers are the clause citations #132 needs |
| Where Docling runs | B: a sandboxed parser process pool inside the worker |
| Scope this round | Lens bugs first, then Docling with a page quality check. OCR, Tika, archives and the embedding test come next, flagged |
| Synthetic data | Documents only. Source-database rows are never embedded |
| Lens bugs #86, #88, #93 | Fixed first |
| Docling switch on Spark A | **Off** until a budget-sheet entry exists; then the owner flips it on |
| Docling times out | Fall back to pypdf, but only if every page has a usable text layer; otherwise quarantine |
| Vault changes this needs | Separate small Vault PRs written here, with Indra as the required reviewer |

## 1. Intent

Lens must take any file, extract it at the quality a citation needs, then normalize, mask, chunk,
embed and store it in Vault's pgvector. Everything after "extract" already exists on `main` and is
format-blind (`lens/internal/pipeline.py`). Extraction is the gap: only plain text and tabular
extractors exist, so a PDF, Word or PowerPoint file in a knowledge collection is quarantined as
`unsupported_type` today. #132 is the P0 blocker for document uploads end to end.

In one line: retrieval quality is capped by parsing quality, so the parser that reads a policy
PDF's headings, clauses, tables and pages correctly is the highest-leverage piece of Lens.

## 2. Goals

1. Born-digital PDF, DOCX and PPTX ingest with structure: heading breadcrumbs (including clause
   numbers like 3.2 under 3), reading order, tables row by row with headers, and page numbers.
2. A heavy or broken file can never take the worker down. Every heavy parse runs in a child
   process with a wall-clock limit, a memory limit and crash isolation.
3. Fallback, not failure: when Docling fails, the lighter extractor gets the next try.
4. A page with no usable text layer is detected by every PDF path, never silently skipped.
5. The pipeline survives outages and worker hiccups (#86, #88, #93) before heavier parsing makes
   them more frequent.

## 3. Non-goals (this round)

- OCR (PaddleOCR-VL), Tika, email, archives. Each is a later, flagged step (section 9).
- Changing the embedder. BGE-M3 (1024, dense) stays until the embedding test says otherwise.
- Ingesting the synthetic source databases (hrms, billing, trueread).
- Containing a parser *exploit* (no network, dropped privileges). This round contains crashes,
  hangs and memory blow-ups, and keeps secrets away from the parser. Full containment is the
  move to approach C, a network-less parser container (section 6).

## 4. Anti-goals

- A parser crash, hang or memory blow-up that stops the worker or stalls other jobs.
- A document with scanned pages ingested as if complete, with those pages missing.
- Docling downloading model weights at runtime.
- The API process importing Docling or torch.
- Any document text, filename or title in a log, metric label, span or exception message (I-1).

## 5. Constraints

- Module walls: Lens is a domain layer with no I/O. Process management belongs to the worker
  composition root (`backend/src/utinix_server/`).
- A new `docling-only-lens` import-linter contract: only `utinix.lens` imports `docling` or
  `docling_core`.
- Contracts first: request-validation changes for #93 edit `contracts/openapi/admin.yaml`
  before code (a contract test checks for drift).
- Licence check per ADR 0002 in the PR for `docling`, `docling-core`, `docling-ibm-models`,
  `torch` (CPU) and the layout and TableFormer weights. If a weight licence fails, Docling does
  not ship and the pypdf/DOCX path stays.
- Memory: Docling with its models is about 1.5 to 2.5 GiB per process (to be measured). Default
  pool size 1. Budget-sheet entry before it runs on Spark A (decision 0).
- P0 has no images or Dockerfiles (ADR 0003). API and worker share one venv, so "no torch in the
  API" means *never imported*, enforced by a test.
- The worker cannot run on Windows (`loop.add_signal_handler`). The sandbox's tests run
  everywhere; its memory limit is Linux-only.
- PRs at most 400 changed lines, one feature ID each, branches live at most 2 days.

## 6. Approaches considered (where Docling runs)

- **A. In the worker process.** Rejected: one bad PDF crashes or hangs the worker, and the Lens
  README requires the parser to run "sandboxed with size and time limits".
- **B. Sandboxed process pool inside the worker. CHOSEN.** The Docling extractor stays a pure
  "bytes in, blocks out" function; the worker runs heavy extractors in child processes with
  limits. No new service and no network hop.
- **C. A separate docling-serve container.** Strongest isolation (no network, no privileges) and
  independent scaling. Deferred: a new service, ADR and memory entry before the load is known. B
  moves to C later without touching Lens, because both sit behind `ExtractorPort`.

## 7. The design

### 7.1 Robustness first

**#86, Lens part** (Vault's part merged in #267):
- `CortexDocumentEmbedder` translates `ModelUnavailable`, `ModelTimeout` and `ModelOverloaded`
  into `ConnectionError` (chained). `InvalidModelOutput` and `UnknownAlias` stay terminal; they
  are bugs or misconfiguration, not outages.
- `VaultObjects.fetch` maps Vault's errors to typed, terminal failures:
  - `LookupError` becomes `CORRUPT, "object_missing"`;
  - `PermissionError` (scanner-blocked) becomes `CORRUPT, "object_blocked"`. Today it is an
    `OSError` and is retried three times as an outage;
  - the sha256 `ValueError` becomes `CORRUPT, "object_checksum"`.
- This departs from the issue text, which asks for `LookupError` to be retryable. Once #93 makes
  the API refuse a job whose object does not exist, a missing object at fetch time means it was
  deleted, so retrying cannot help. Today it is already terminal, through the generic catch-all;
  this makes it explicit.

**#88, Lens part plus one Vault PR:**
- `_beat` retries a failed heartbeat (bounded, jittered) instead of ending on the first error.
- `JobStorePort.still_held(job)` (it calls the queue's `heartbeat`) is checked right before the
  store stage. A lost claim stops the job with no write.
- A per-job deadline (`asyncio.timeout`, default 15 minutes, configurable) around `_pipeline`. On
  expiry the job fails retryably with `DEPENDENCY_UNAVAILABLE, "job_deadline"`.
- Vault PR (Indra reviews): publish the version and complete the job in one transaction, so a
  lost claim cannot leave a published version behind.

**#93, Lens part plus one Vault PR:**
- Contract first: `effective_to` after `effective_from`, and `doc_family_id` at most 200
  characters. Pydantic validators follow, returning 422.
- Vault PR (Indra reviews): an org-scoped `ObjectStore.exists(object_id)`. The API's job store uses
  it, so an unknown or foreign object returns 422 instead of a foreign-key 500.
- `TextExtractor(max_bytes=...)`, with the same default and code as the tabular extractor.
- `FakeMask` widened to the ten formats in #93. A test also runs them through Shield's real
  `mask_document`; any miss is filed to Shield, not patched in Lens.
- `publish_version`'s back-dated `ValueError` becomes `CORRUPT, "backdated_version"`.

### 7.2 Container refinement (DOCX/PPTX routing)

On `main`, a ZIP-based Office file is detected as `application/zip`: the sniff sees only the
first 1 KiB, and a ZIP's directory sits at the end. A pure `refine_container(payload, detected)`
in `detect.py` runs only when the type is `application/zip`. It reads the central directory with
`zipfile`, without decompressing anything, and returns the OOXML type for `word/document.xml`,
`ppt/presentation.xml` or `xl/workbook.xml`. Anything else, including a corrupt ZIP, stays
`application/zip` for the later archive handler. Madhan's `mime.py` serves chat uploads, with a
narrower whitelist on purpose, and is not reused.

### 7.3 `DoclingExtractor` (`lens/internal/extractors/docling.py`)

- Claims `application/pdf` and the DOCX and PPTX OOXML types. HTML stays on the text handler;
  XLSX stays on the tabular handler.
- Converter: OCR off, table structure on (accurate mode), page images off, `artifacts_path` from
  config (weights fetched beforehand, `HF_HUB_OFFLINE=1`). Built once per child process.
- `docling_to_blocks` is a pure function over a `DoclingDocument`, unit-tested with
  `docling-core` types built in the test:
  - Title and section headers become `HEADING`. The heading level comes from clause numbering
    when the text starts with one (`3`, `3.2`, `3.2.1`, `(a)`, `Annexure A`). Otherwise it comes
    from Docling's level, because PDF section headers mostly arrive at a single level and DOCX
    styles carry real levels. The level drives `Block.path`.
  - Text becomes `PARAGRAPH`; list items become `LIST_ITEM`; captions become `CAPTION`.
  - Tables become **one `TABLE` block per row**, rendered with the text extractor's `render_row`
    (`header: value`). This matches HTML and CSV and keeps every chunk inside the embedder's and
    the reranker's limits, since the chunker never splits a `TABLE` block. The header repeats in
    each row, so a retrieved row stands on its own. A row's `page` is the page it appears on.
  - Page headers and footers (Docling's "furniture") are dropped.
  - Every block carries `page` from provenance, and `DocumentMeta.page_count` is set.
- The title stays empty. The pipeline takes the first heading and masks it. The PDF `/Title`
  field is never read (I-1).
- Typed failures: `ENCRYPTED`, `CORRUPT` (conversion failed), `EXTRACTION_FAILED,
  "docling_partial"`. A partial document is never returned.

### 7.4 Page facts and the page quality check

- `ParsedDocument` gains `pages: tuple[PageFacts, ...]`, where `PageFacts(page, text_chars,
  image_coverage)`. It is empty for formats without pages.
- Docling fills it from its layout output. For the pypdf fallback, a small helper fills it from
  each page's image XObjects and their drawn size.
- `lens/internal/quality.py` is a pure check that runs **in the pipeline** on every document that
  has page facts, whichever extractor produced it. This closes the fallback gap: a pypdf parse of
  a part-scanned PDF is caught just like a Docling one.
  - A page needs OCR when it has fewer than about 30 text characters and images cover more than
    half of it, or when more than 30 % of its characters are replacement or control characters.
    These are constants, tuned on the test set.
  - A blank page does not need OCR.
- Until OCR ships:
  - every page needs OCR: `EMPTY_DOCUMENT, "no_text_layer"` (as #132 asks);
  - some pages need OCR: `EXTRACTION_FAILED, "needs_ocr"`, so the document is never
    half-ingested and is re-run once OCR is on.

### 7.5 The sandbox (`utinix_server/parser_sandbox.py`)

- `SandboxedExtractor` satisfies `ExtractorPort`. It holds an import path to an extractor factory
  (for example `utinix.lens.api:docling_extractor`), never a live object.
- A pool of N child processes (default 1), started with `spawn`. Each child builds its extractor
  once and serves parses over a pipe.
- **Environment hygiene.** A child starts with an allowlisted environment (`PATH`, `HOME`,
  locale, `HF_HUB_OFFLINE`, the artifacts path and the thread-count variables). It never sees
  `UTINIX_WORKER_DATABASE_URL` or any other secret.
- **No pickle from the child.** Results come back as JSON: blocks, page facts, meta, or a failure
  `(reason, detail_code)`. The parent validates them against a schema and rebuilds the frozen
  Lens types itself, so a compromised child cannot run code in the worker by sending a crafted
  pickle.
- **Limits per parse:**
  - Wall clock. The child reports the page count as soon as the file is open. The deadline is
    60 s plus 3 s per page, capped at 780 s. On expiry the parent kills the child and starts a
    new one. The cap plus the 30 s child start-up limit must stay under the 900 s job deadline,
    with margin, so a slow parse ends as `parse_timeout` (and can fall back) rather than as
    `job_deadline`; the worker refuses to start if it does not.
  - Memory. On Linux the parent polls the child's resident memory (`/proc/<pid>/status`) and kills
    it above the cap (default 3 GiB). `RLIMIT_AS` is not used, because torch reserves large
    address ranges at start-up.
  - Payload cap, checked in the parent before sending (default 64 MiB).
  - A child is recycled after K parses (default 50).
- **Outcomes:**
  - timeout: `EXTRACTION_FAILED, "parse_timeout"` (not terminal for the chain, so the next
    candidate, pypdf, gets its try);
  - memory cap: `TOO_LARGE, "parse_memory_cap"`;
  - the child died without a reply: `EXTRACTION_FAILED, "parser_crashed"`;
  - a typed failure from the child is rebuilt as the same `IngestionError`;
  - the pool cannot start a process: `ExtractorUnavailable`, defined in `lens.ports` as a
    `ConnectionError` subclass. The pipeline wraps the extract stage in
    `_dependency("extract", errors=(ExtractorUnavailable,))`, so this retries as an outage. This
    is the one pipeline change the sandbox needs.
- The fallback chain already reports the first (most specific) failure. A Docling timeout
  followed by a pypdf success ingests flat text. The page quality check (7.4) still runs on the
  pypdf result, so the document quarantines if any page lacks a text layer (decision 0).
- **Registry.** `utinix_server/parser_registry.py` exposes `worker_registry(env)`:
  `[Sandboxed(Docling) if UTINIX_LENS_DOCLING=on, Sandboxed(pypdf), Sandboxed(DOCX), Text,
  Tabular, JSON]`. The pypdf and DOCX entries are added once #295/#296 merge.
  `build_worker_deps(registry=...)` takes it, and ADR 0023's attachment loop (step 7) can reuse it.
  The API keeps `default_registry()`; a test asserts that importing the API never imports
  `docling` or `torch`.
- **Flag.** `UTINIX_LENS_DOCLING`, default off. Owner Narasimha; expires when OCR lands or by
  2027-03-31, whichever is first. It is recorded in the flag register per DoD 9.

### 7.6 Dependencies, packaging, CI

- A new optional extra `parsers` in `backend/pyproject.toml`: `docling` (pinned exact) with CPU
  torch wheels for aarch64 and x86_64. `uv.lock` updated.
- `docling-core` (light, no torch) goes in the dev group.
- CI: the backend job runs `uv sync --locked --extra parsers` so pyright resolves the Docling
  imports and the `parsers`-marked tests run. The job's time is measured in that PR. If it breaks
  the 20-minute limit, the parser tests move to a new required job, as a `repo`-scope PR for a
  lead to review.
- Weights are fetched once by a `make` target into `UTINIX_DOCLING_ARTIFACTS` and checked
  against pinned checksums.

### 7.7 Telemetry (through `utinix.pulse`, no content)

- Metrics:
  - histogram `lens_parse_seconds{parser, outcome}`;
  - counter `lens_parse_total{parser, outcome}`;
  - counter `lens_pages_needing_ocr_total`;
  - counter `lens_sandbox_restarts_total{cause}`.
- Span `lens.extract`, with only the parser name, page count and outcome.

### 7.8 Testing

- **Unit** (fakes, no network or database):
  - `refine_container` on ZIPs built in the test;
  - `docling_to_blocks` on hand-built `DoclingDocument`s: clause-number levels, row-per-row
    tables with headers, furniture dropped, pages;
  - the quality check on synthetic page facts, including the pypdf part-scanned case;
  - the sandbox, with a test extractor that returns, raises a typed failure, raises a plain
    error, blocks on a pipe (never `sleep`), grows past the memory cap (Linux only), sends
    malformed JSON, and calls `os._exit`. Each gives its typed outcome, and the pool serves the
    next parse afterwards;
  - the environment allowlist: the child cannot see a planted secret variable;
  - #86, #88 and #93 cases, each named after its issue.
- **Parser tests** (marker `parsers`): real Docling on files built in the test (a hand-written
  text PDF, a part-scanned PDF, and DOCX and PPTX built with `zipfile`). No binary fixtures.
- **Integration** (Testcontainers): upload to a succeeded job to chunks with breadcrumbs, plus
  #132's leak probe (a document published to one audience is invisible to another group).
- **Masking:** synthetic identifiers seeded into a table row and a heading never reach the store.

## 8. Dependencies on other owners

| Item | Owner | Effect until it lands |
|---|---|---|
| #295 / #296 merge | Madhan | Docling has no fallback; pypdf/DOCX join the worker registry when they merge |
| Vault PR: `NewChunk` stores `page` and `breadcrumb`, and `search_chunks` returns them (written here) | Indra reviews | Citations lack the page (#132 acceptance item 1) |
| Vault PR: atomic publish and complete (written here) | Indra reviews | #88's last item stays open; the claim check narrows it |
| Vault PR: `ObjectStore.exists` (written here) | Indra reviews | #93's unknown-object 500 stays |
| #90 / #91 land before real uploads | Vault / Bedrock | Gates production use, not this code |
| Budget-sheet entry for the Docling worker | Owner / leads | Docling flag stays off |

## 9. Next round (each its own design note or ADR, behind a flag)

1. **OCR:** a `PageOcrPort`; a Cortex adapter for PaddleOCR-VL 1.8 on vLLM. Pages the quality
   check flags go there instead of quarantine. Needs the P1 phase exception, a counsel check on
   the weights, and a budget entry.
2. **Archives:** a safe ZIP/TAR expander (bounded depth, size and entry count) that routes each
   inner file again.
3. **Tika** for email and old Office, with an ADR on how Lens reaches a JVM service.
4. **Embedding test:** BGE-M3 vs Qwen3-Embedding-0.6B (and 4B cut to 1024) on the synthetic
   policy corpus, measuring Recall@10, nDCG@10 and MRR, by language and by question type.
5. **Approach C:** move the parser to a network-less container for exploit containment.

## 10. PR sequence

Each PR is a branch off `origin/main`. The owner gave the go-ahead to push and open them on
2026-12-22. PRs 1 to 5 are independent; 6 to 10 build on each other.

| # | Branch | Scope | Size |
|---|---|---|---|
| 1 | `fix/86-lens-typed-fetch-and-model-outages` | 7.1 #86 | ~150 |
| 2 | `fix/88-lens-claim-check-and-deadline` | 7.1 #88, Lens part | ~250 |
| 3 | `fix/93-lens-input-validation` | 7.1 #93: contract, validators, text cap, FakeMask | ~300 |
| 4 | `feat/93-vault-object-exists` | Vault `exists`, used by the API job store | ~150 |
| 5 | `feat/KN-06-ooxml-routing` | 7.2 | ~150 |
| 6 | `feat/KN-06-page-facts-quality` | 7.4 model field and check, wired into the pipeline | ~250 |
| 7 | `feat/KN-06-parser-sandbox` | 7.5 with a test extractor, plus `ExtractorUnavailable` | ~400 |
| 8 | `feat/KN-06-docling-mapping` | 7.3 mapping, `docling-core` dev dependency | ~350 |
| 9 | `feat/KN-06-docling-extractor` | converter, extra, CI, licence check, registry, flag | ~300 + lock |
| 10 | `feat/AD-KN-13-effective-dates` | effective dates from document text | ~250 |
| 11 | `feat/KN-06-vault-chunk-page` | Vault: page and breadcrumb on stored chunks | ~250 |
| 12 | `feat/88-vault-atomic-publish` | Vault: publish and complete in one transaction | ~200 |

## 11. Left to the builder

Exact Docling version (latest stable at build time, pinned), retry jitter, metric bucket edges,
the recycle count K, the 7.4 thresholds (start values given), and the clause-number patterns
beyond the ones listed.
