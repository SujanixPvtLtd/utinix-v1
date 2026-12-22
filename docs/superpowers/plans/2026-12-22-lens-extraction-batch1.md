# Lens routed extraction, batch 1 (robustness + OOXML routing) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land design PRs 1–5: the Lens parts of #86, #88 and #93, the Vault object-exists check for #93, and OOXML container routing for KN-06.

**Architecture:** Five independent branches off `origin/main`, one per task, each a single small PR. No task depends on another's code. Tasks 1–3 change Lens and its adapters; Task 4 adds one method to Vault's `KnowledgeIntake`; Task 5 adds a pure function to Lens detection.

**Tech Stack:** Python 3.13, uv, pytest + pytest-asyncio, ruff, pyright strict, import-linter, FastAPI/Pydantic v2, SQLAlchemy async (Vault only).

**Spec:** `docs/superpowers/specs/2026-12-22-lens-routed-extraction-design.md` (sections 7.1, 7.2, 10).

## Global Constraints

- Branch each task from `origin/main` in its own git worktree. **Never push, never open a PR.** Commit locally only.
- PR budget: at most 400 changed lines per task, excluding `uv.lock` and generated files.
- Conventional Commit messages, scoped `lens`, `vault` or `contracts`. Every commit message ends with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- Commit by path (`git commit -- <paths>`). Never stage `cli/console-ui/src/pages/ModelsPage.tsx` or `cli/console_start.*`: they are the owner's uncommitted work.
- Module walls: `utinix.lens` imports only `utinix.vault | pulse | config | contracts`. `utinix.api` may import any domain layer. Only `utinix.vault` imports `sqlalchemy`/`psycopg`.
- I-1: no document text, filename, title or identifier value in any log, exception message, metric label or span. Failures carry a `FailureReason` and a short `detail_code` slug.
- Banned: bare `except`, `except Exception` without re-raise (BLE001), `print`, `# type: ignore` without a reason, `sleep` in unit tests, mocking the database for retrieval logic.
- Line length 100, `from __future__ import annotations` in every module.
- Verify every task from `backend/`: `uv run ruff check . && uv run ruff format --check . && uv run pyright && uv run lint-imports && uv run pytest -m "not integration and not leak" -q`. Known pre-existing failures: 3 Windows-only file-mode tests in Pulse/synth. Report them; don't fix them.
- Integration tests (Task 4) need Docker. If Docker is not available, write the test and report that it was not run. Do not skip it silently.

## Review Focus

1. **A `PermissionError` from Vault's object store (scanner-blocked) is an `OSError` subclass,** so today the pipeline retries it as an outage. It must quarantine at once. → Task 1, `test_blocked_object_quarantines_without_retry`.
2. **A heartbeat that raises once (database blip) must not end heartbeating for the rest of the job.** → Task 2, `test_heartbeat_survives_one_failure`.
3. **A job whose claim was lost mid-run must write nothing:** no chunks, no job update, no audit row. → Task 2, `test_lost_claim_writes_nothing`.
4. **An `object_ref` that is another organisation's object, or a deleted one, must get 422 from the API, not 202 or 500.** → Task 4, `test_foreign_org_object_is_not_live` (integration).
5. **A ZIP that only *contains* a file named `word/document.xml` deep in a folder** (for example `evil/word/document.xml`) is not a DOCX. Only exact top-level OOXML part names count. → Task 5, `test_nested_part_name_is_not_ooxml`.

---

### Task 1: #86, model outages retry, object-store faults are typed (`fix/86-lens-typed-fetch-and-model-outages`)

**Files:**
- Modify: `backend/src/utinix/api/lens_adapters.py` (`CortexDocumentEmbedder.embed`, `VaultObjects.fetch`, module docstring)
- Test: `backend/tests/unit/test_api_lens_adapters.py`

**Interfaces:**
- Consumes: `utinix.cortex.errors.ModelUnavailable | ModelTimeout | ModelOverloaded | InvalidModelOutput`; `utinix.lens.api.IngestionError, FailureReason`.
- Produces: no new names. Behaviour only.

- [ ] **Step 1: Write the failing tests**

```python
@pytest.mark.parametrize("error", [ModelUnavailable("x"), ModelTimeout("x"), ModelOverloaded("x")])
async def test_model_outage_is_connection_error(error): ...
    # embedder whose embed() raises `error` -> CortexDocumentEmbedder.embed raises ConnectionError,
    # with __cause__ is error, and str(exc) contains no text from the input.

async def test_invalid_model_output_is_not_an_outage(): ...
    # InvalidModelOutput propagates unchanged (not ConnectionError).

async def test_missing_object_is_terminal(): ...
    # VaultObjects over a store raising LookupError -> IngestionError,
    # reason CORRUPT, detail_code "object_missing".

async def test_blocked_object_quarantines_without_retry(): ...
    # store raises PermissionError -> IngestionError(CORRUPT, "object_blocked").
    # Then run ingest_object with lens fakes + this VaultObjects: job.state is QUARANTINED
    # on the first attempt, failure.retryable is False.

async def test_checksum_mismatch_is_corrupt(): ...
    # store raises ValueError -> IngestionError(CORRUPT, "object_checksum").

async def test_object_store_outage_still_retries(): ...
    # store raises ConnectionError -> propagates as ConnectionError (pipeline retries it).
```

- [ ] **Step 2: Run them and confirm they fail.** `uv run pytest tests/unit/test_api_lens_adapters.py -q -k "outage or missing_object or blocked or checksum or invalid_model"`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - `CortexDocumentEmbedder.embed`: catch the three outage classes and `raise ConnectionError("embedding model unavailable") from error`.
  - `VaultObjects.fetch`: catch `PermissionError` **before** anything broader, then `LookupError` and `ValueError`, raising `IngestionError(FailureReason.CORRUPT, <code>) from error`. Let `ConnectionError` through untouched. Update the class docstring.
  - In the module docstring, say that #86's Lens part is closed and that a missing object is terminal (spec 7.1, with the reason).

- [ ] **Step 4: Run the full verify command.** Expected: all pass, except the known Windows-only ones.

- [ ] **Step 5: Commit.** `fix(lens): model outages retry, object-store faults are typed (#86)`

---

### Task 2: #88, heartbeat retries, claim check before store, per-job deadline (`fix/88-lens-claim-check-and-deadline`)

**Files:**
- Modify: `backend/src/utinix/lens/ports.py` (`JobStorePort.still_held`)
- Modify: `backend/src/utinix/lens/fakes.py` (`FakeJobStore.still_held`, `FakeJobStore.lost: set[str]`)
- Modify: `backend/src/utinix/lens/internal/pipeline.py` (`IngestionDeps.job_deadline_seconds`, claim check, deadline)
- Modify: `backend/src/utinix/api/lens_adapters.py` (`VaultJobStore._beat`, `VaultJobStore.still_held`, `_NotInTheApi` if it is typed as a `JobStorePort`)
- Test: `backend/tests/unit/lens/test_pipeline.py`, `backend/tests/unit/test_api_lens_adapters.py`, `backend/tests/unit/lens/test_fakes.py`

**Interfaces:**
- Produces:
  - `JobStorePort.still_held(self, job: IngestionJob) -> Awaitable[bool]` (async). True while this worker still holds the job's claim.
  - `IngestionDeps.job_deadline_seconds: float = 900.0` (new last field, with a default, so existing constructors keep working).
  - `FakeJobStore.lost: set[str]`, the job ids the fake reports as no longer held (a test hook).

- [ ] **Step 1: Write the failing tests**

```python
# test_pipeline.py
async def test_lost_claim_writes_nothing(): ...
    # FakeJobStore.lost = {job.job_id}; run ingest_object on a valid text document.
    # FakeChunkStore holds no chunks, FakeAudit has no entries, and the returned job's
    # state is unchanged (RUNNING/PENDING as claimed), not SUCCEEDED.

async def test_job_deadline_fails_retryably(): ...
    # Embedder whose embed() awaits an asyncio.Event that is never set; deps with
    # job_deadline_seconds=0.05. Outcome: state FAILED, reason DEPENDENCY_UNAVAILABLE,
    # detail_code "job_deadline", retryable True.

async def test_job_deadline_after_max_attempts_quarantines(): ...
    # Same, with job.attempts = MAX_ATTEMPTS + 1 -> QUARANTINED, retryable False.

# test_api_lens_adapters.py (fake IngestionQueue whose heartbeat raises ConnectionError once,
# then returns True; heartbeat_seconds tiny)
async def test_heartbeat_survives_one_failure(): ...
    # After the failure, heartbeat is called again (call count >= 2) and the beat task is
    # still running until update() stops it.

async def test_still_held_false_after_claim_lost(): ...
    # The queue's heartbeat returns False -> still_held(job) is False.
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.**
  - `_beat`: on an exception from `heartbeat`, log `lens.job.heartbeat_retry` (with `error.type` only) and try again after `min(heartbeat_seconds, 2 ** consecutive_failures)` seconds plus `random.uniform(0, 1)` jitter (`# noqa: S311 - jitter, not security`). Reset the count on success. On `False`, record the job id in `self._lost` and return.
  - `VaultJobStore.still_held`: False if the job is in `self._lost`; otherwise `await self._queue.heartbeat(UUID(job.job_id), self._worker)`.
  - Pipeline:
    - Right before the store stage (after the dedup lookup, before `_embed_and_store`), call `with _dependency("claim_check"): held = await deps.jobs.still_held(job)`. If not held, raise a new private `_ClaimLost`.
    - `ingest_object` catches `_ClaimLost`, logs `lens.job.claim_lost`, and returns the job **without** calling `_finish`.
    - Wrap the `_pipeline` call in `async with asyncio.timeout(deps.job_deadline_seconds)`. A `TimeoutError` escaping it becomes `_DependencyDown("job_deadline")`. Inside the stages, a `TimeoutError` is already translated by `_dependency`; the deadline is cancellation, which `_dependency` does not catch, so the conversion happens at the `asyncio.timeout` exit.
  - Docstring note in `pipeline.py`: a timed-out `to_thread` parse keeps running in its thread until it returns. The parser sandbox (a later PR) is what actually stops it.

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `fix(lens): retry heartbeats, check the claim before storing, add a job deadline (#88)`

---

### Task 3: #93, request validation, text byte cap, mask coverage (`fix/93-lens-input-validation`)

**Files:**
- Modify: `contracts/openapi/admin.yaml` (the createIngestion request schema)
- Modify: `backend/src/utinix/api/ingestion.py` (`IngestionRequest`)
- Modify: `backend/src/utinix/lens/internal/extractors/text.py` (`TextExtractor.__init__(max_bytes)`)
- Modify: `backend/src/utinix/lens/fakes.py` (`_IDENTIFIER_PATTERNS`)
- Modify: `backend/src/utinix/api/lens_adapters.py` (`VaultChunkStore.write` maps `publish_version`'s `ValueError`)
- Test: `backend/tests/unit/test_api_ingestion*.py` (whichever file covers the route; find it with `grep -rl createIngestion tests`), `backend/tests/contract/` (the existing drift test must stay green), `backend/tests/unit/lens/test_text_extractor.py`, `backend/tests/unit/lens/test_fakes.py`, `backend/tests/unit/test_api_lens_adapters.py`

**Interfaces:**
- Produces: `TextExtractor(max_bytes: int = DEFAULT_MAX_BYTES)`, where `DEFAULT_MAX_BYTES` is imported from `extractors/tabular.py` (64 MiB). It raises `IngestionError(TOO_LARGE, "byte_cap_exceeded")` before decoding.

- [ ] **Step 1: Edit the contract first.** In `admin.yaml`'s createIngestion request schema, set `doc_family_id` to `maxLength: 200`. Add to the `effective_to` description: "Must be after effective_from; otherwise 422." Make sure a 422 response is documented for createIngestion. Run the contract tests: `uv run pytest tests/contract -q`. Expected: they FAIL on drift, or PASS if the test only checks paths. Either way, note the result.

- [ ] **Step 2: Write the failing tests**

```python
async def test_effective_to_not_after_from_is_422(): ...      # equal dates and reversed dates
async def test_doc_family_id_over_200_chars_is_422(): ...     # 201 chars -> 422; 200 chars -> 202
def test_text_extractor_refuses_over_byte_cap(): ...          # TextExtractor(max_bytes=10).parse(b"x"*11, meta)
                                                              #   -> IngestionError TOO_LARGE "byte_cap_exceeded"
@pytest.mark.parametrize("sample", [
    "+91 98765 43210", "98765 43210", "98765-43210", "09876543210",
    "1234  5678  9012", "1234.5678.9012", "Aadhaar123456789012",
    "Mob9876543210", "phone_9876543210", "51-0000012345",
])
async def test_fake_mask_covers_issue_93_formats(sample): ...  # count >= 1 and no run of 5+ digits remains
@pytest.mark.parametrize("sample", <same ten>)
async def test_shield_mask_covers_issue_93_formats(sample): ...  # via ShieldMask (real Shield)
async def test_backdated_version_is_typed(): ...
    # ChunkRepository fake whose publish_version raises ValueError ->
    # VaultChunkStore.write raises IngestionError(CORRUPT, "backdated_version")
```

- [ ] **Step 3: Run them and confirm they fail.**

- [ ] **Step 4: Implement.**
  - `IngestionRequest`: `doc_family_id: str | None = Field(default=None, max_length=200)`, plus a `model_validator(mode="after")` that raises when both dates are set and `effective_to <= effective_from`. FastAPI turns that into 422.
  - `TextExtractor`: add the byte cap the same way as `TabularExtractor` (check `len(payload)` first).
  - Widen `FakeMask`'s patterns so all ten samples mask. Keep the existing patterns' behaviour; `tests/unit/lens/test_fakes.py` must stay green.
  - `VaultChunkStore.write`: `except ValueError as error: raise IngestionError(FailureReason.CORRUPT, "backdated_version") from error`, around `publish_version` only.
  - **If a Shield sample fails:** do not change Shield. Mark only that parameter `pytest.param(..., marks=pytest.mark.xfail(strict=True, reason="Shield misses this format; reported to Shield owner"))` and list it in your report. Do not file an issue yourself.

- [ ] **Step 5: Run the full verify command, including `uv run pytest tests/contract -q`.**

- [ ] **Step 6: Commit** in two commits: `docs(contracts): ingestion request limits (#93)` (only `admin.yaml`), then `fix(lens): validate ingestion input, cap text bytes, widen mask coverage (#93)`.

---

### Task 4: #93, Vault answers "is this object live in this org?" (`feat/93-vault-object-exists`)

**Files:**
- Modify: `backend/src/utinix/vault/ports.py` (`KnowledgeIntake.object_exists`)
- Modify: `backend/src/utinix/vault/internal/ingestion.py` (`PostgresKnowledgeIntake.object_exists`)
- Modify: `backend/src/utinix/vault/fakes.py` (`FakeKnowledgeIntake.object_exists`, `FakeKnowledgeIntake.objects: set[UUID]`)
- Modify: `backend/src/utinix/api/lens_adapters.py` (`VaultJobStore.create`)
- Test: `backend/tests/unit/test_vault_fake_ingestion.py`, `backend/tests/unit/test_api_lens_adapters.py`, `backend/tests/integration/test_postgres_lens_ingestion.py` (or the nearest existing intake integration test)

**Interfaces:**
- Produces: `KnowledgeIntake.object_exists(self, object_id: UUID) -> Awaitable[bool]` (async). True only for a row in `storage.stored_object` that belongs to this intake's organisation, has `deleted_at IS NULL` and has `scan_status <> 'blocked'`.

- [ ] **Step 1: Write the failing tests**

```python
# unit, fake
async def test_fake_object_exists_only_for_registered_ids(): ...
# unit, adapter
async def test_create_rejects_unknown_object(): ...
    # intake.object_exists -> False: VaultJobStore.create raises UnknownObject; queue.create not called
# integration (Testcontainers; mark integration)
async def test_object_exists_for_live_object(): ...
async def test_deleted_object_is_not_live(): ...
async def test_blocked_object_is_not_live(): ...
async def test_foreign_org_object_is_not_live(): ...
    # put an object as org A; intake for org B -> False
```

- [ ] **Step 2: Run the unit tests and confirm they fail.** Run the integration tests too if Docker is up: `uv run pytest -m integration tests/integration/<file> -q`.

- [ ] **Step 3: Implement.**
  - `PostgresKnowledgeIntake.object_exists`: `SELECT 1 FROM storage.stored_object WHERE id = :i AND deleted_at IS NULL AND scan_status <> 'blocked'`, inside the intake's existing org-scoped session helper, so row-level security filters by organisation. Wrap it with the same outage translation the other intake methods use.
  - `VaultJobStore.create`: after parsing the UUID, `if not await self._intake.object_exists(object_id): raise UnknownObject(job.object_ref)`. The route already maps `LookupError` to 422.
  - Every class that implements `KnowledgeIntake` in tests gets the method. Find them with `grep -rn "def has_content" tests src`.

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(vault): org-scoped object_exists for ingestion requests (#93)`. Write in your report that this PR needs Indra (Vault owner) as reviewer.

---

### Task 5: KN-06, route DOCX/PPTX/XLSX inside ZIP containers (`feat/KN-06-ooxml-routing`)

**Files:**
- Modify: `backend/src/utinix/lens/internal/detect.py` (`refine_container`, three media-type constants)
- Modify: `backend/src/utinix/lens/internal/pipeline.py` (call it after `detect_type`)
- Test: `backend/tests/unit/lens/test_detect.py`, `backend/tests/unit/lens/test_pipeline.py`

**Interfaces:**
- Produces, in `detect.py`:
  - `DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"`
  - `PPTX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation"`
  - `XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"`
  - `refine_container(payload: bytes, detected: DetectedType) -> DetectedType`. It returns `detected` unchanged unless `detected.media_type == "application/zip"` and the ZIP's top-level part names include exactly `word/document.xml` (DOCX), `ppt/presentation.xml` (PPTX) or `xl/workbook.xml` (XLSX); then it returns `DetectedType(media_type=<that>, source="content")`. A corrupt ZIP (`zipfile.BadZipFile`) or one with more than 10,000 entries returns `detected` unchanged. Only the central directory is read (`namelist()`); nothing is decompressed.

- [ ] **Step 1: Write the failing tests** (ZIPs built in the test with `zipfile`; no binary fixtures)

```python
def test_docx_is_refined(): ...                 # word/document.xml -> DOCX_MEDIA_TYPE, source "content"
def test_pptx_is_refined(): ...
def test_xlsx_is_refined(): ...
def test_plain_zip_stays_zip(): ...
def test_corrupt_zip_stays_zip(): ...           # b"PK\x03\x04" + junk
def test_nested_part_name_is_not_ooxml(): ...   # evil/word/document.xml -> stays application/zip
def test_non_zip_is_untouched(): ...            # a PDF DetectedType passes through as the same object
async def test_pipeline_routes_docx_by_content(): ...
    # Registry with a stub extractor claiming DOCX_MEDIA_TYPE; ingest a DOCX-shaped ZIP whose
    # filename is "upload.zip" -> the stub's parse is called.
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement** `refine_container` and the one-line call in `_pipeline` (`detected = refine_container(payload, detect_type(...))`).

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): route OOXML files found inside ZIP containers (KN-06)`
