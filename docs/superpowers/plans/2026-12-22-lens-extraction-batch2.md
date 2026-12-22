# Lens routed extraction, batch 2 (page quality, parser sandbox, Docling, dates, Vault) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land design PRs 6–12 so that text and scanned PDF, DOCX and PPTX reach clauses with page numbers, breadcrumbs and applied effective windows. Scanned pages are refused with a typed failure until OCR ships.

**Architecture:** Lens stays pure. It adds `PageFacts`, a page quality check, a JSON wire codec, a Docling-to-blocks mapping and a Docling extractor. None of these does I/O. The worker composition root (`utinix_server`) runs heavy extractors in a sandboxed child-process pool, behind `ExtractorPort`. Vault learns three things, each as its own small PR reviewed by Indra: an end to a version's validity, page and breadcrumb on each chunk, and publish-and-complete in one transaction.

**Tech Stack:** Python 3.13, uv, pytest + pytest-asyncio, ruff, pyright strict, import-linter, Alembic + SQLAlchemy async (Vault only), Testcontainers, docling / docling-core, pypdfium2 (a Docling dependency), CPU torch.

**Spec:** `docs/superpowers/specs/2026-12-22-lens-routed-extraction-design.md` (sections 7.3–7.8, 8, 10).

## Global Constraints

- **Base:** cut every branch from `lens/batch1-integration` (worktree `E:/Narasimha/utinix-wt/int`, HEAD `1069538`). That branch is `origin/main` `bc7eecc` plus batch-1 PRs #363–#367. Each task gets its own worktree. Once batch 1 merges, rebase onto `origin/main`.
- **Pushing:** commit locally. Push or open a PR only when the coordinator asks; the owner has allowed it. Never trigger a CI run by hand (no `gh workflow run`, no re-runs).
- **Size:** at most 400 changed lines per task, excluding `uv.lock`. Measure against the task's base. If a task goes over, stop and report; do not trim tests to fit.
- **Commits:** Conventional Commits, scoped `lens`, `vault`, `bedrock`, `pulse`, `contracts`, `repo` or `docs`. Every message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit by path (`git commit -- <paths>`). Never stage `cli/console-ui/src/pages/ModelsPage.tsx` or `cli/console_start.*`.
- **Module walls:**
  - `utinix.lens` imports only `utinix.vault | pulse | config | contracts`.
  - Only `utinix.vault` imports `sqlalchemy`/`psycopg`/`alembic`.
  - Only `utinix.lens` imports `docling`, `docling_core`, `pypdfium2` and `torch` (new contract, Task 9a).
  - Process management lives in `utinix_server`, never in `utinix.lens`.
- **API purity:** the API process never imports `docling`, `docling_core`, `pypdfium2` or `torch`. `utinix.lens.api` reaches Docling only through a function-local import.
- **I-1:** no document text, filename, title or identifier value in any log, exception message, metric label, span or wire failure. A failure is a `FailureReason` plus a `detail_code` slug matching `^[a-z0-9_.:-]{0,64}$`.
- **Banned:**
  - bare `except`, or `except Exception` without re-raise or conversion (BLE001);
  - `print`, and `# type: ignore` without a reason;
  - `time.sleep`/`asyncio.sleep` in unit tests (use a pipe or an event that never fires);
  - mocking the database for retrieval logic;
  - binary fixtures (build PDF/DOCX/PPTX bytes in the test);
  - running the real ingestion pipeline against real services.
- **Never write** `.env` files or secrets. A migration is allowed in Task 11 only, as the owner granted.
- **Style:** line length 100, and `from __future__ import annotations` in every module.
- **Verify** every task from `backend/`: `uv run ruff check . && uv run ruff format --check . && uv run pyright && uv run lint-imports && uv run pytest -m "not integration and not leak" -q`
  - Known pre-existing failures: 3 Windows-only file-mode tests in Pulse/synth. Report them; don't fix them.
  - From Task 9a on, run `uv sync --extra parsers` first, or pyright cannot resolve the Docling imports.
- **Integration tests** (Vault tasks): Docker works here. Run `uv run pytest -m integration <files> -q` and report the result.
- **Windows** (the dev machine):
  - Unit, contract and integration tests all run here.
  - The memory-cap test is Linux-only (`skipif`).
  - The worker itself cannot start on Windows (`loop.add_signal_handler`), so the worker wiring is covered by unit tests only.
  - `parsers`-marked tests run on Windows once the extra and the weights are installed. Linux arm64 CI is the authority for them.
- **Spec values** used verbatim below:
  - deadline 60 s + 3 s/page, cap 780 s (was 900 s; lowered by the final review so it stays under the 900 s job deadline);
  - memory cap 3 GiB (`/proc/<pid>/status` VmRSS, Linux only);
  - payload cap 64 MiB, recycle after 50 parses, pool size 1;
  - OCR thresholds: < 30 text characters with image coverage > 0.5, or > 30 % replacement/control characters;
  - flag `UTINIX_LENS_DOCLING`, default off, owner Narasimha, expiry when OCR lands or 2027-03-31, whichever is first.

## Review Focus

1. **Docling times out on a part-scanned PDF and the pypdf fallback succeeds.** The document must still quarantine with `EXTRACTION_FAILED, "needs_ocr"`, never ingest without the scanned pages. → Task 6, `test_fallback_parse_of_part_scanned_pdf_quarantines`.
2. **A fully scanned PDF that also has blank separator pages** must quarantine as `EMPTY_DOCUMENT, "no_text_layer"`. It must not become `needs_ocr`, and must not become `no_extractable_text`. → Task 6, `test_scanned_pages_plus_blank_pages_is_no_text_layer`.
3. **A parser child that writes to stdout** (Docling and torch warn there) must not corrupt the reply protocol. → Task 7b, `test_child_stdout_noise_does_not_corrupt_reply`.
4. **Indian numeric dates are day-first.** "w.e.f. 01.04.2026" is 1 April, never 4 January. → Task 10, `test_numeric_dates_are_day_first`.
5. **An `effective_to` date is the last day in force, in Asia/Kolkata.** A chunk is retrievable at 23:59 IST on that day and gone at 00:00 IST the next day. → Task 13, `test_effective_to_is_inclusive_in_ist` (integration).

---

### Task 6: Page facts and the page quality check (`feat/KN-06-page-facts-quality`)

**Files:**
- Modify: `backend/src/utinix/lens/internal/model.py` (`PageFacts`, `ParsedDocument.pages`)
- Create: `backend/src/utinix/lens/internal/quality.py`
- Modify: `backend/src/utinix/lens/internal/pipeline.py` (call the check after `_extract`, **before** `is_empty`)
- Modify: `backend/src/utinix/lens/api.py` (export `PageFacts`)
- Test: `backend/tests/unit/lens/test_quality.py`, `backend/tests/unit/lens/test_pipeline.py`, `backend/tests/unit/lens/test_model.py`

**Interfaces:**
- Produces:
  - `PageFacts(page: int, text_chars: int, image_coverage: float)`: frozen, slots. `__post_init__` raises `ValueError` unless `page >= 1`, `text_chars >= 0` and `0.0 <= image_coverage <= 1.0`.
  - `ParsedDocument.pages: tuple[PageFacts, ...] = ()`, the last field. Empty for formats without pages.
  - In `quality.py`: constants `MIN_TEXT_CHARS = 30`, `MIN_IMAGE_COVERAGE = 0.5`, `MAX_GARBLED_RATIO = 0.30`.
  - `pages_needing_ocr(document: ParsedDocument) -> tuple[int, ...]`.
  - `check_text_layer(document: ParsedDocument) -> None`. It raises `IngestionError`.

- [ ] **Step 1: Write the failing tests**

```python
# test_quality.py (all PageFacts built in the test)
def test_text_page_passes(): ...                      # PageFacts(1, 500, 0.0) -> ()
def test_image_page_without_text_needs_ocr(): ...     # PageFacts(1, 0, 0.9) -> (1,)
def test_blank_page_does_not_need_ocr(): ...          # PageFacts(1, 0, 0.0) -> ()
def test_cover_with_title_text_passes(): ...          # PageFacts(1, 40, 1.0) -> ()
def test_garbled_page_needs_ocr(): ...                # page-1 blocks 31 % "\ufffd" -> (1,)
def test_all_pages_scanned_is_no_text_layer(): ...    # EMPTY_DOCUMENT "no_text_layer"
def test_scanned_pages_plus_blank_pages_is_no_text_layer(): ...   # [scan, blank, scan]
def test_some_pages_scanned_is_needs_ocr(): ...       # [text, scan] -> EXTRACTION_FAILED "needs_ocr"
def test_document_without_pages_is_not_checked(): ... # pages=() -> no raise
def test_page_facts_reject_bad_values(): ...          # page 0, text_chars -1, coverage 1.5 -> ValueError

# test_pipeline.py (stub extractors returning ParsedDocument with pages)
async def test_fallback_parse_of_part_scanned_pdf_quarantines(): ...
    # registry [raises IngestionError(EXTRACTION_FAILED,"parse_timeout"), returns blocks for
    # page 1 + pages=(PageFacts(1,500,0.0), PageFacts(2,0,0.95))] -> QUARANTINED,
    # reason EXTRACTION_FAILED, detail "needs_ocr"; FakeChunkStore.writes == []
async def test_scanned_pdf_with_no_blocks_is_no_text_layer(): ...
    # blocks=(), pages all scanned -> detail "no_text_layer" (not "no_extractable_text")
```

- [ ] **Step 2: Run them and confirm they fail.** `uv run pytest tests/unit/lens/test_quality.py tests/unit/lens/test_pipeline.py -q -k "quality or scanned or page_facts or garbled or blank or cover"`. Expected: FAIL (import errors).

- [ ] **Step 3: Implement.**
  - A page needs OCR when:
    - `text_chars < MIN_TEXT_CHARS and image_coverage > MIN_IMAGE_COVERAGE`; or
    - the blocks with `block.page == n` are more than `MAX_GARBLED_RATIO` garbled.
  - "Garbled" characters are U+FFFD, plus `unicodedata.category` in `{"Cc", "Cs", "Co"}` excluding `\t\n\r`.
  - A page has a usable text layer when `text_chars >= MIN_TEXT_CHARS` and it is not garbled.
  - `check_text_layer`:
    - if some page needs OCR and no page has a usable text layer: `EMPTY_DOCUMENT, "no_text_layer"`;
    - otherwise, if some page needs OCR: `EXTRACTION_FAILED, "needs_ocr"`.
  - The pipeline calls `check_text_layer(document)` when `document.pages` is non-empty, right after `_extract` and before `document.is_empty()`.
  - In the pipeline module docstring, add one sentence: the check runs on whichever extractor's output won, which is what closes the fallback gap.

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): page facts and a text-layer check before indexing (KN-06)`

---

### Task 7a: Wire codec and `ExtractorUnavailable` (`feat/KN-06-parser-wire`), spec PR 7, part 1

**Files:**
- Create: `backend/src/utinix/lens/internal/wire.py`
- Modify: `backend/src/utinix/lens/ports.py` (`ExtractorUnavailable`)
- Modify: `backend/src/utinix/lens/internal/pipeline.py` (wrap the extract stage)
- Modify: `backend/src/utinix/lens/api.py` (export the codec and `ExtractorUnavailable`)
- Test: `backend/tests/unit/lens/test_wire.py`, `backend/tests/unit/lens/test_pipeline.py`

**Interfaces:**
- Consumes: `PageFacts`, `ParsedDocument.pages` (Task 6).
- Produces:
  - `class ExtractorUnavailable(ConnectionError)` in `lens.ports`: "the parser could not run at all; retry as an outage".
  - `class WireError(ValueError)`.
  - `document_to_wire(document: ParsedDocument) -> dict[str, object]`, which emits `{"v": 1, "page_count", "blocks": [{"kind","text","page","path"}], "pages": [{"page","text_chars","image_coverage"}]}`.
  - `document_from_wire(obj: object, seed: DocumentMeta) -> ParsedDocument`:
    - it rebuilds `meta` as `replace(seed, page_count=...)`. The title, dates and media type always come from `seed`, never from the child;
    - it raises `WireError` on any unknown key, wrong type, `kind` outside `BlockKind`, `page < 1`, or a non-finite `image_coverage`.
  - `failure_to_wire(error: IngestionError) -> dict[str, object]`.
  - `failure_from_wire(obj: object) -> IngestionError`. It raises `WireError` when:
    - the reason is not a `FailureReason`;
    - the reason is `DEPENDENCY_UNAVAILABLE` (a child cannot declare an outage);
    - the `detail_code` fails the slug pattern.

- [ ] **Step 1: Write the failing tests**

```python
def test_document_round_trips(): ...           # blocks of every BlockKind, pages, page_count
def test_child_title_is_ignored(): ...          # wire has no title key; seed title kept
@pytest.mark.parametrize("bad", [<unknown key>, <kind "script">, <page 0>, <text 5>,
                                 <coverage NaN>, <path [1]>, "not a dict"])
def test_bad_document_is_wire_error(bad): ...
def test_failure_round_trips(): ...             # ENCRYPTED "pdf_encrypted"
def test_failure_detail_with_text_is_refused(): ...   # detail "Ramesh Kumar" -> WireError
def test_child_cannot_claim_an_outage(): ...    # DEPENDENCY_UNAVAILABLE -> WireError
async def test_extractor_unavailable_retries(): ...
    # stub extractor raises ExtractorUnavailable -> state FAILED, DEPENDENCY_UNAVAILABLE,
    # detail "extract", retryable True
async def test_plain_oserror_from_extractor_still_quarantines(): ...
    # stub raises OSError -> QUARANTINED (only ExtractorUnavailable is an outage)
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.** Write the validation by hand: `isinstance` checks plus closed key sets (no jsonschema at runtime). In `_pipeline`, wrap `_extract` in `with _dependency("extract", errors=(ExtractorUnavailable,)):`. Do **not** pass `_TRANSIENT_ERRORS`: an `OSError` from a bad file must not retry.

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): JSON wire codec for parser results and ExtractorUnavailable (KN-06)`

---

### Task 7b: Parser sandbox core (`feat/KN-06-parser-sandbox`), spec PR 7, part 2

**Files:**
- Create: `backend/src/utinix_server/parser_sandbox.py` (parent side)
- Create: `backend/src/utinix_server/parser_child.py` (child entry point, `python -I -m utinix_server.parser_child`)
- Create: `backend/tests/unit/sandbox/__init__.py`, `backend/tests/unit/sandbox/probes.py` (probe extractor, importable by the child)
- Test: `backend/tests/unit/sandbox/test_parser_sandbox.py`

**Interfaces:**
- Consumes: `document_to_wire`, `document_from_wire`, `failure_to_wire`, `failure_from_wire`, `WireError`, `ExtractorUnavailable` (Task 7a).
- Produces, in `parser_sandbox.py`:
  - `SandboxLimits`, frozen, with defaults:
    - `base_seconds=60.0`, `per_page_seconds=3.0`, `cap_seconds=900.0`, `unpaged_seconds=300.0`;
    - `memory_bytes=3 * 1024**3`, `payload_bytes=64 * 1024**2`;
    - `recycle_after=50`, `pool_size=1`;
    - `reply_bytes=256 * 1024**2`, `poll_seconds=0.25`.
  - `child_environment(parent: Mapping[str, str]) -> dict[str, str]`:
    - It copies only `PATH`, `HOME`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TMPDIR`, `TEMP`, `TMP`, `SYSTEMROOT`, `UTINIX_DOCLING_ARTIFACTS`, `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `OPENBLAS_NUM_THREADS` and `TORCH_NUM_THREADS`.
    - It always sets `HF_HUB_OFFLINE="1"`.
  - `SandboxedExtractor(factory: str, media_types: frozenset[str], *, name: str, limits: SandboxLimits = SandboxLimits(), factory_kwargs: Mapping[str, str] | None = None, sys_path: Sequence[str] = (), environ: Mapping[str, str] | None = None)`:
    - `factory` is an import path such as `"utinix.lens.api:docling_extractor"`;
    - it has `media_types` (property), `parser_name` (property, `name`), `parse(payload: bytes, meta: DocumentMeta) -> ParsedDocument` and `close() -> None`.
- Protocol (frames are a 4-byte big-endian length, then the bytes):
  - Parent to child: a hello JSON `{"factory", "kwargs", "sys_path"}`. Per parse: a request JSON `{"media_type"}`, then one raw payload frame.
  - Child to parent, JSON only: `{"type":"ready"}` or `{"type":"init_failed"}` once; then, per parse, `{"type":"document","document":{...}}` or `{"type":"failure","failure":{...}}`.

- [ ] **Step 1: Write the probe and the failing tests.**
  - `probes.py` defines `probe_extractor() -> ProbeExtractor`. Its `parse` switches on the payload:
    - `b"echo:<text>"`: one paragraph block with `<text>`;
    - `b"typed"`: raises `IngestionError(ENCRYPTED, "pdf_encrypted")`;
    - `b"plain"`: raises `RuntimeError`;
    - `b"block"`: blocks on `os.read` of a fresh `os.pipe()`;
    - `b"crash"`: `os._exit(3)`;
    - `b"invalid"`: returns `Block(kind=PARAGRAPH, text="x", page=-1)` (`Block` does not validate; the parent's `document_from_wire` must refuse it);
    - `b"noisy"`: `print("warning")` to stdout, then echoes;
    - `b"env"`: a block reading `present`/`absent` for `UTINIX_WORKER_DATABASE_URL`, plus `HF_HUB_OFFLINE`'s value;
    - `b"pid"`: a block with `os.getpid()`.
  - Mark `probes.py` with a docstring saying it is test-only.
  - Tests build `SandboxedExtractor("tests.unit.sandbox.probes:probe_extractor", frozenset({"text/plain"}), name="probe", sys_path=(str(BACKEND_DIR),), limits=SandboxLimits(cap_seconds=2.0, base_seconds=2.0))`.

```python
def test_echo_round_trips(): ...
def test_typed_failure_is_rebuilt(): ...              # IngestionError ENCRYPTED "pdf_encrypted"
def test_plain_error_is_parser_error(): ...           # EXTRACTION_FAILED "parser_error"
def test_hang_is_parse_timeout_and_pool_recovers(): ...   # "block" -> EXTRACTION_FAILED
                                                      #   "parse_timeout"; next "echo:x" works
def test_crash_is_parser_crashed_and_pool_recovers(): ... # EXTRACTION_FAILED "parser_crashed"
def test_invalid_reply_is_bad_reply_and_pool_recovers(): ... # EXTRACTION_FAILED "parser_bad_reply"
def test_child_stdout_noise_does_not_corrupt_reply(): ...
def test_child_cannot_see_planted_secret(monkeypatch): ...  # env "absent", HF_HUB_OFFLINE "1"
def test_child_environment_is_allowlisted(): ...      # pure: unknown keys dropped
def test_oversized_payload_refused_before_send(): ... # payload_bytes=8 -> TOO_LARGE
                                                      #   "byte_cap_exceeded"; no child started
def test_unstartable_child_is_extractor_unavailable(): ...  # factory "nope.missing:x"
                                                      #   -> init_failed -> ExtractorUnavailable
def test_close_stops_the_child(): ...
```

- [ ] **Step 2: Run them and confirm they fail.** `uv run pytest tests/unit/sandbox -q`.

- [ ] **Step 3: Implement.**
  - **Starting the child:** `subprocess.Popen([sys.executable, "-I", "-m", "utinix_server.parser_child"], stdin=PIPE, stdout=PIPE, stderr=DEVNULL, env=child_environment(environ or os.environ))`. This is a fresh interpreter, so no fork state carries over. An `OSError` from `Popen`, or an `init_failed` reply, raises `ExtractorUnavailable("parser_unavailable")`.
  - **Child side:** first `proto = os.fdopen(os.dup(1), "wb")`, then `os.dup2(2, 1)`. Stray prints then go to stderr, which is DEVNULL (I-1). Next, `logging.disable(logging.CRITICAL)`, prepend `sys_path`, and import the factory. The child serves until stdin reaches EOF. It catches `IngestionError` and sends it as a failure. Any other `Exception` becomes `EXTRACTION_FAILED, "parser_error"`, with no message, and the child keeps serving.
  - **Parent reading:** one reader thread per child pushes frames into a `queue.Queue`, with a sentinel on EOF. `parse` waits in `poll_seconds` slices until the deadline, which in this task is `limits.cap_seconds`.
    - On deadline: kill the child, then `EXTRACTION_FAILED, "parse_timeout"`.
    - On EOF: `"parser_crashed"`.
    - On `WireError`, bad JSON or a frame over `reply_bytes`: kill the child, then `"parser_bad_reply"`.
    - After a kill, start a new child lazily on the next parse.
  - **Locking:** one child per `SandboxedExtractor` in this task, guarded by a `threading.Lock` (the pool comes in Task 7c).

- [ ] **Step 4: Run the full verify command.** All sandbox tests run on Windows too.

- [ ] **Step 5: Commit.** `feat(bedrock): sandboxed parser process with JSON replies and an env allowlist (KN-06)`

---

### Task 7c: Sandbox limits: page deadline, memory cap, recycling, pool (`feat/KN-06-parser-sandbox-limits`), spec PR 7, part 3

**Files:**
- Modify: `backend/src/utinix_server/parser_sandbox.py`, `backend/src/utinix_server/parser_child.py`
- Modify: `backend/src/utinix/lens/ports.py` (`PageCounter` Protocol)
- Modify: `backend/tests/unit/sandbox/probes.py` (`count_pages`, plus `b"hog"`)
- Test: `backend/tests/unit/sandbox/test_parser_sandbox_limits.py`

**Interfaces:**
- Produces:
  - `lens.ports.PageCounter`, a `runtime_checkable` Protocol: `count_pages(payload: bytes, meta: DocumentMeta) -> int | None`.
  - `deadline_seconds(pages: int | None, limits: SandboxLimits) -> float`, which returns `min(base + per_page * pages, cap)`, or `min(unpaged, cap)` when `pages` is None.
  - `rss_bytes(pid: int) -> int | None`. It reads VmRSS from `/proc/<pid>/status` and returns None when that file is not there (any OS but Linux).
  - New child frame `{"type": "pages", "count": int | null}`, sent before the result when the extractor is a `PageCounter`.

- [ ] **Step 1: Write the failing tests**

```python
@pytest.mark.parametrize(("pages", "expected"), [(0, 60.0), (10, 90.0), (280, 900.0), (None, 300.0)])
def test_deadline_seconds(pages, expected): ...
def test_pages_frame_extends_the_deadline(): ...  # probe count_pages -> 3 on b"slow"; base=0.2,
                                                  #   per_page=0.5, cap=5; "slow" then echoes after
                                                  #   reading a pipe the test writes to once the
                                                  #   pages frame was seen -> document, no timeout
@pytest.mark.skipif(sys.platform != "linux", reason="memory cap polls /proc (Linux only)")
def test_memory_blowup_is_memory_cap_and_pool_recovers(): ...  # memory_bytes=200 MiB; "hog"
                                                  #   touches 400 MiB -> TOO_LARGE "parse_memory_cap"
def test_rss_is_none_without_proc(tmp_path): ...  # pure, with an injected proc root
def test_child_recycled_after_k_parses(): ...     # recycle_after=2; pids [a, a, b], a != b
def test_pool_serves_two_parses_at_once(): ...    # pool_size=2, two threads; both succeed
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.**
  - The deadline starts at `base_seconds` when the request is sent. It is reset to `start + deadline_seconds(count)` when the pages frame arrives.
  - On Linux, every poll slice checks `rss_bytes(child.pid) > limits.memory_bytes`. Above the cap, kill the child and raise `TOO_LARGE, "parse_memory_cap"`. Do not use `RLIMIT_AS` (torch reserves address space at start-up).
  - A child counts its parses. After `recycle_after`, the parent closes it and the next parse starts a fresh one.
  - The pool is a `queue.Queue` of idle child handles, `pool_size` long, filled lazily.

- [ ] **Step 4: Run the full verify command.** The memory test is skipped on Windows. Report that it was not run there.

- [ ] **Step 5: Commit.** `feat(bedrock): page-based deadline, memory cap, recycling and a pool for parsers (KN-06)`

---

### Task 8: Docling-to-blocks mapping (`feat/KN-06-docling-mapping`)

**Files:**
- Modify: `backend/pyproject.toml` (`docling-core` in the dev group, pinned exact, with a licence comment), `backend/uv.lock`
- Create: `backend/src/utinix/lens/internal/extractors/docling_map.py` (reuses `text.render_row` unchanged)
- Test: `backend/tests/unit/lens/test_docling_map.py`

**Interfaces:**
- Produces: `docling_to_parsed(doc: DoclingDocument, meta: DocumentMeta) -> ParsedDocument`.
  - It returns blocks, with `meta.page_count = len(doc.pages) or None`, and `pages=()`. Page facts come from Task 9b, not from here.
  - It is pure, and imports only `docling_core`.
- Produces: `clause_level(text: str) -> int | None`:
  - `"3"` gives 1, `"3.2"` gives 2, `"3.2.1"` gives 3;
  - `"Annexure A"`, `"Annex B"`, `"Appendix 1"` and `"Schedule II"` give 1;
  - `"(a)"` and `"(iv)"` return the sentinel `SUBCLAUSE = -1`, meaning one level below the deepest numbered clause on the stack;
  - anything else gives None.

- [ ] **Step 1: Write the failing tests.** Build the `DoclingDocument`s in the test with docling-core's builder methods (`add_page`, `add_title`, `add_heading`, `add_text`, `add_list_item`, `add_table`, `add_picture`), each item with a `ProvenanceItem(page_no=…)`. Furniture uses `content_layer=ContentLayer.FURNITURE`. Adjust the method names to the pinned version.

```python
def test_title_is_root_heading_level_0(): ...
def test_clause_numbers_set_heading_levels(): ...
    # headers all at Docling level 1: "3 Leave", "3.2 Earned leave", "3.2.1 Carry over", "4 Pay"
    # -> paths ("3 Leave",), ("3 Leave","3.2 Earned leave"), (... "3.2.1 Carry over"), ("4 Pay",)
def test_subclause_nests_under_deepest_clause(): ...   # "(a) ..." under "3.2" -> depth 3
def test_unnumbered_headers_use_docling_level(): ...   # DOCX-style levels 1/2
def test_paragraph_list_caption_kinds(): ...
def test_table_becomes_one_block_per_row_with_headers(): ...
    # header row (column_header=True) "Slab","Rate"; rows -> "Slab: 0-100 | Rate: 4.5"
def test_table_continued_on_next_page_reuses_headers(): ...
    # second TableItem on page 2, same column count, no header row -> rows rendered with
    # page-1 headers; each row's page is 2
def test_furniture_is_dropped(): ...
def test_every_block_has_its_page(): ...
def test_page_count_set_and_title_empty(): ...
async def test_identifiers_in_table_row_and_heading_never_reach_the_store(): ...
    # heading "3 Aadhaar 1234 5678 9012" and a table row cell "9876543210"; a stub extractor
    # returns docling_to_parsed(...); ingest_object with FakeMask -> no stored chunk text or
    # breadcrumb segment matches r"\d{4}\s?\d{4}\s?\d{4}|\d{10}"
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.**
  - Iterate `doc.iterate_items(included_content_layers={ContentLayer.BODY})` in reading order.
  - Map the labels:
    - Title and section header become `HEADING`;
    - Text, footnote, code and formula become `PARAGRAPH`;
    - List item becomes `LIST_ITEM`; caption becomes `CAPTION`;
    - Picture is dropped; any other label with non-empty text becomes `PARAGRAPH`.
  - A heading's level is `clause_level(text)` if that is not None, otherwise Docling's level. Paths use the text extractor's stack rule (a heading's own path includes itself). Collapse whitespace in every text.
  - Tables: the header is the cells with `column_header=True`. When there are several header rows, join them per column with `" / "`. Render each body row with `render_row`. A headerless table right after a table with the same column count reuses that table's headers.
  - Every block's `page` is `item.prov[0].page_no`, or None when the item has no provenance.

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): map Docling documents to blocks with clause-numbered breadcrumbs (KN-06)`. Put docling-core's licence (MIT) in the commit body and the PR text.

---

### Task 9a: Docling dependencies, licence ADR, weights, CI (`feat/KN-06-docling-deps`), spec PR 9, part 1

**Files:**
- Modify: `backend/pyproject.toml`:
  - optional extra `parsers = ["docling==<latest stable, pinned>"]`;
  - `[tool.uv.sources]` with torch from a `pytorch-cpu` index (`https://download.pytorch.org/whl/cpu`, `explicit = true`, marker `sys_platform == 'linux'`);
  - pytest marker `parsers: needs the parsers extra (Docling) and its weights`;
  - import-linter contract `docling-only-lens`. Its sources are every `utinix.*` layer except `utinix.lens`; it forbids `docling`, `docling_core`, `pypdfium2` and `torch`.
- Modify: `backend/uv.lock`
- Create: `docs/adr/00NN-docling-parser-licences.md`, at the next free number at build time (0026 today: 0023–0025 are claimed on open branches). Add its row to `docs/adr/README.md`.
- Create: `deploy/lens/docling-weights.sha256` (repo id, revision commit and a sha256 per file)
- Modify: `Makefile` (target `docling-weights`)
- Modify: `.github/workflows/ci.yml` (backend job)

**Interfaces:**
- Produces: `make docling-weights`. It downloads the layout and TableFormer weights at the pinned revision into `$UTINIX_DOCLING_ARTIFACTS` (default `~/.cache/utinix/docling`), with `uv run --extra parsers docling-tools models download layout tableformer -o …`. Then it runs `sha256sum -c` against the checksum file, and exits non-zero on any mismatch.

- [ ] **Step 1: Check the licences before anything else.**
  - Run `uv lock` and `uv tree --extra parsers`, and read every package's licence from its wheel metadata.
  - Read the weight licences from the model cards at the pinned revision. Cover at least `docling`, `docling-core`, `docling-ibm-models`, `docling-parse`, `pypdfium2`/PDFium, `torch`, `torchvision`, `transformers`, `easyocr` if present, `opencv-*`, and the layout and TableFormer weights.
  - Apply ADR 0002: no NC, no source-available, no AGPL/GPL inside the process, nothing that phones home. `pymupdf`/`fitz` must be absent from the tree.
  - **If any item fails, stop. Write the ADR as "Rejected", commit only the ADR, and report.** Docling then does not ship.

- [ ] **Step 2: Write the ADR.** Context, the licence table, the decision, how weights are pinned and fetched offline (`HF_HUB_OFFLINE=1`), and the switch trigger. Name `utinix.lens` as the only importer.

- [ ] **Step 3: Add the extra, the contract, the marker, the make target, the checksum file and the CI change.**
  - The backend job runs `uv --directory backend sync --locked --extra parsers`.
  - It caches `~/.cache/utinix/docling` with `actions/cache`, keyed on `hashFiles('deploy/lens/docling-weights.sha256')`.
  - It runs `make docling-weights` before `make lint typecheck walls test`, with `UTINIX_DOCLING_ARTIFACTS` set at job level.

- [ ] **Step 4: Verify.** Run `uv sync --extra parsers` and the full verify command. Then run `make docling-weights` (needs network; Git Bash on Windows) and confirm the checksums pass. CI time cannot be measured locally: write in the PR text that the time is measured on this PR's first run. If the job breaks its 20-minute limit, the parser tests move to a new required job in a `repo`-scope PR for a lead.

- [ ] **Step 5: Commit**, in two commits:
  - `docs(docs): ADR for the Docling parser licences (KN-06)`;
  - `feat(lens): parsers extra, docling-only wall, pinned weights and CI (KN-06)`.

---

### Task 9b: PDF page facts from the text layer and image objects (`feat/KN-06-pdf-page-facts`), spec PR 9, part 2

**Files:**
- Create: `backend/src/utinix/lens/internal/extractors/pdf_facts.py` (imports `pypdfium2`)
- Create: `backend/tests/unit/lens/pdf_builder.py` (writes minimal PDFs in the test; no fixtures)
- Test: `backend/tests/unit/lens/test_pdf_facts.py` (module marked `pytest.mark.parsers`, plus `pytest.importorskip("pypdfium2")`)

**Interfaces:**
- Consumes: `PageFacts` (Task 6).
- Produces:
  - `pdf_page_facts(payload: bytes) -> tuple[PageFacts, ...]`:
    - `text_chars` is the count of non-whitespace characters in the page's text layer (`get_textpage().get_text_range()`);
    - `image_coverage` is the sum of the image objects' bounding-box areas (`page.get_objects(filter=[FPDF_PAGEOBJ_IMAGE])`, `get_pos()`), clipped to the page box, divided by the page area, then capped at 1.0.
  - `count_pdf_pages(payload: bytes) -> int`.
  - Both raise `IngestionError(ENCRYPTED, "pdf_encrypted")` on a pdfium password error, and `IngestionError(CORRUPT, "pdf_open_failed")` on any other `PdfiumError`.
- Produces: `minimal_pdf(pages: Sequence[str | None]) -> bytes` (test helper). A `str` page draws that text in Helvetica. A `None` page draws a 1×1 grey image XObject scaled to the full page, which is a "scanned" page. The helper computes the xref offsets.

- [ ] **Step 1: Write the failing tests**

```python
def test_text_page_has_chars_and_no_images(): ...
def test_image_page_is_fully_covered(): ...           # coverage > 0.95, text_chars == 0
def test_part_scanned_pdf_flags_one_page(): ...       # check_text_layer -> "needs_ocr"
def test_all_scanned_pdf_is_no_text_layer(): ...
def test_count_pdf_pages(): ...
def test_garbage_bytes_are_corrupt(): ...
def test_password_error_is_encrypted(monkeypatch): ...  # PdfDocument raises PdfiumError with
                                                       #   the password error code -> ENCRYPTED
```

- [ ] **Step 2: Run them and confirm they fail.** `uv run pytest -m parsers tests/unit/lens/test_pdf_facts.py -q`

- [ ] **Step 3: Implement.** Close every pdfium handle in a `finally` (or `with`).

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): PDF page facts from the text layer and image objects (KN-06)`

---

### Task 9c: `DoclingExtractor` (`feat/KN-06-docling-extractor`), spec PR 9, part 3

**Files:**
- Create: `backend/src/utinix/lens/internal/extractors/docling.py`
- Modify: `backend/src/utinix/lens/internal/detect.py` (`PDF_MEDIA_TYPE = "application/pdf"`, `DOCLING_MEDIA_TYPES`)
- Modify: `backend/src/utinix/lens/api.py` (`docling_extractor` factory, `DOCLING_MEDIA_TYPES`)
- Create: `backend/tests/unit/lens/office_builder.py` (`minimal_docx(...)`, `minimal_pptx(...)` with `zipfile`)
- Test: `backend/tests/unit/lens/test_docling_extractor.py` (unit; fake converter), `backend/tests/unit/lens/test_docling_parsers.py` (marker `parsers`; real Docling and weights; skips if `UTINIX_DOCLING_ARTIFACTS` is unset)

**Interfaces:**
- Consumes: `docling_to_parsed` (Task 8), `pdf_page_facts`, `count_pdf_pages` (Task 9b), `check_text_layer` (Task 6), `PageCounter` (Task 7c, structurally), `DEFAULT_MAX_BYTES`.
- Produces:
  - `DOCLING_MEDIA_TYPES = frozenset({PDF_MEDIA_TYPE, DOCX_MEDIA_TYPE, PPTX_MEDIA_TYPE})`.
  - `DoclingExtractor(artifacts_path: Path, *, max_bytes: int = DEFAULT_MAX_BYTES, converter: ConverterLike | None = None)`, with `media_types`, `parse` and `count_pages(payload, meta) -> int | None`. `count_pages` gives PDF pages via `count_pdf_pages`, PPTX slides from the `ppt/slides/slide<N>.xml` names, and None for DOCX.
  - `utinix.lens.api.docling_extractor(artifacts_path: str) -> ExtractorPort`. It imports `extractors.docling` inside the function (`# noqa: PLC0415 - keeps Docling out of the API process`), and calls `initialize_pipeline` so the models load at child start.

- [ ] **Step 1: Write the failing tests**

```python
# unit (fake converter object returning a stub ConversionResult)
def test_over_byte_cap_is_too_large(): ...
def test_partial_conversion_is_docling_partial(): ...   # EXTRACTION_FAILED "docling_partial"
def test_failed_conversion_is_corrupt(): ...            # CORRUPT "docling_failed"
def test_scanned_pdf_refused_before_conversion(): ...   # minimal_pdf([None, None]); converter
                                                        #   never called; "no_text_layer"
def test_stream_name_is_constant_not_filename(): ...    # converter sees "upload.pdf"
def test_pptx_slide_count(): ...
def test_api_module_does_not_import_docling(): ...      # subprocess: import utinix.lens.api ->
                                                        #   no docling/docling_core/torch/pypdfium2
# parsers (real Docling)
def test_text_pdf_has_clauses_and_pages(): ...          # minimal_pdf(["3 Leave ...", "3.2 ..."])
def test_part_scanned_pdf_needs_ocr(): ...
def test_docx_headings_and_table_rows(): ...
def test_pptx_slides_have_pages(): ...
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement `parse`**, in this order:
  1. Apply the byte cap.
  2. For a PDF, `facts = pdf_page_facts(payload)`, then `check_text_layer(ParsedDocument(meta=meta, pages=facts))`. This refuses early and saves minutes of layout inference on a scan.
  3. Call `converter.convert(DocumentStream(name="upload" + ext, stream=BytesIO(payload)), raises_on_error=False)`.
  4. Map the status:
     - `SUCCESS` gives `replace(docling_to_parsed(result.document, meta), pages=facts)`;
     - `PARTIAL_SUCCESS` gives `EXTRACTION_FAILED, "docling_partial"`;
     - anything else, and Docling's conversion exceptions (catch them by type), give `CORRUPT, "docling_failed"`.
  - Converter options:
    - `PdfPipelineOptions(do_ocr=False, do_table_structure=True, generate_page_images=False, generate_picture_images=False, artifacts_path=artifacts_path)`;
    - `table_structure_options.mode = TableFormerMode.ACCURATE`;
    - build the converter once per instance.
  - Never read the PDF `/Title`.

- [ ] **Step 4: Run the full verify command, then `uv run pytest -m parsers -q`** (needs `make docling-weights` first).

- [ ] **Step 5: Commit.** `feat(lens): Docling extractor for PDF, DOCX and PPTX, OCR off (KN-06)`

---

### Task 9d: Worker parser registry and the Docling flag (`feat/KN-06-worker-parser-registry`), spec PR 9, part 4

**Files:**
- Create: `backend/src/utinix_server/parser_registry.py`
- Modify: `backend/src/utinix/api/lens_adapters.py` (`build_worker_deps(..., registry: ExtractorRegistry | None = None)`)
- Modify: `backend/src/utinix_server/lens_worker.py` (build the registry, pass it in, close it in `finally`, document the new environment variables)
- Create: `docs/flags.md` (flag register: one row for `UTINIX_LENS_DOCLING`)
- Test: `backend/tests/unit/test_parser_registry.py`, `backend/tests/unit/test_api_never_imports_parsers.py`

**Interfaces:**
- Consumes: `SandboxedExtractor`, `SandboxLimits` (Tasks 7b and 7c); `DOCLING_MEDIA_TYPES` and `docling_extractor` (Task 9c).
- Produces:
  - `DOCLING_FLAG = "UTINIX_LENS_DOCLING"`.
  - `docling_enabled(env: Mapping[str, str]) -> bool`. Unset or `"off"` gives False; `"on"` gives True; any other value raises `ValueError` at start-up.
  - `SANDBOXED_FALLBACKS: tuple[tuple[str, str, frozenset[str]], ...] = ()`, holding `(name, factory path, media types)`. This is where pypdf and DOCX slot in once #295/#296 merge (Task 15).
  - `IN_PROCESS: tuple[Callable[[], ExtractorPort], ...]`: `TextExtractor`, `TabularExtractor` (and `JsonExtractor` once #296 merges).
  - `@dataclass class WorkerParsers: registry: ExtractorRegistry; sandboxes: tuple[SandboxedExtractor, ...]; def close(self) -> None`.
  - `worker_parsers(env: Mapping[str, str], *, limits: SandboxLimits = SandboxLimits()) -> WorkerParsers`. The order is: Docling (sandboxed, if on), then `SANDBOXED_FALLBACKS`, then `IN_PROCESS`. The Docling sandbox gets `factory_kwargs={"artifacts_path": env["UTINIX_DOCLING_ARTIFACTS"]}`. With the flag on and that variable unset, it raises `ValueError`.

- [ ] **Step 1: Write the failing tests**

```python
def test_flag_off_by_default(): ...               # registry resolves application/pdf -> ()
def test_flag_on_puts_docling_first(): ...        # resolve(PDF)[0].parser_name == "docling"
def test_flag_on_without_artifacts_refuses(): ...
def test_bad_flag_value_refuses(): ...            # "yes" -> ValueError
def test_text_and_tabular_always_present(): ...
def test_no_child_started_by_building_registry(): ...  # lazy: no Popen until parse
def test_build_worker_deps_uses_given_registry(): ...
def test_api_and_server_main_never_import_parsers(): ...
    # subprocess: import utinix.api.lens_adapters, utinix_server.main ->
    # no module whose top package is docling, docling_core, torch or pypdfium2
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.**
  - `lens_worker.run`: `parsers = worker_parsers(env)` before the deps, and `parsers.close()` in the existing `finally`.
  - Add `UTINIX_LENS_DOCLING` and `UTINIX_DOCLING_ARTIFACTS` to the module docstring's environment list.
  - `docs/flags.md` gets a table with columns flag / default / owner / expiry / removal condition, and the row `UTINIX_LENS_DOCLING | off | Narasimha | 2027-03-31 | when OCR lands or by the expiry, whichever is first; on Spark A only after a budget-sheet entry`.

- [ ] **Step 4: Run the full verify command.** The worker cannot start on Windows, so `lens_worker.run` is covered by these unit tests only. Say so in the report.

- [ ] **Step 5: Commit.** `feat(bedrock): worker parser registry with Docling behind UTINIX_LENS_DOCLING (KN-06)`

---

### Task 10: Effective dates from document text (`feat/AD-KN-13-effective-dates`)

**Files:**
- Create: `backend/src/utinix/lens/internal/effective.py`
- Modify: `backend/src/utinix/lens/internal/pipeline.py` (fill `meta` dates after the text-layer check; resolve the window in `_embed_and_store`)
- Test: `backend/tests/unit/lens/test_effective.py`, `backend/tests/unit/lens/test_pipeline.py`

**Interfaces:**
- Produces:
  - `effective_dates(document: ParsedDocument) -> tuple[date | None, date | None]`:
    - it reads only dates attached to a trigger phrase;
    - more than one distinct trigger-attached "from" date gives None for "from", and likewise for "to";
    - a "to" on or before the "from" is dropped.
  - `resolve_window(job_from: date | None, job_to: date | None, meta: DocumentMeta) -> tuple[date | None, date | None]`:
    - request dates win (the contract says "Overrides the date extracted from the document");
    - a text-derived `to` that is not after the final `from` is dropped.
- Triggers, case-insensitive, with the date within 40 characters after the trigger:
  - "from": `with effect from`, `w.e.f.`/`wef`, `effective from`, `effective date:`, `come(s) into force (on|from|with effect from)`, `in force from`, `takes effect (on|from)`.
  - "to": `valid (till|until|up to|upto)`, `(shall remain )?in force (till|until|up to)`, `effective (till|until|up to)`, `expires on`.
  - `with immediate effect` and `until further orders` give no date.
- Date forms:
  - `1 April 2026`, `1st April, 2026`, `April 1, 2026`, and three-letter months;
  - `01.04.2026` / `01/04/2026` / `01-04-2026`, always **day-first**;
  - `2026-04-01`.
  - A two-digit year, or an invalid date, gives no date.

- [ ] **Step 1: Write the failing tests**

```python
def test_wef_long_form(): ...                     # "w.e.f. 1st April, 2026" -> 2026-04-01
def test_numeric_dates_are_day_first(): ...       # "with effect from 01.04.2026" -> 2026-04-01
def test_valid_till_sets_to(): ...                # "valid till 31 March 2027" -> to 2027-03-31
def test_immediate_effect_gives_none(): ...
def test_untriggered_dates_are_ignored(): ...     # "order dated 15 April 2025" -> (None, None)
def test_two_different_from_dates_is_ambiguous(): ...
def test_to_not_after_from_is_dropped(): ...
def test_invalid_date_is_ignored(): ...           # "w.e.f. 31.02.2026"
def test_request_dates_win(): ...                 # resolve_window
def test_text_to_before_request_from_is_dropped(): ...
async def test_pipeline_stores_text_dates_when_request_has_none(): ...
    # FakeChunkStore.writes[0].meta.effective_from == date(2026, 4, 1)
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.**
  - In `_pipeline`, after `check_text_layer` and `is_empty`: `found_from, found_to = effective_dates(document)`, then `document = replace(document, meta=replace(document.meta, effective_from=document.meta.effective_from or found_from, effective_to=document.meta.effective_to or found_to))`.
  - In `_embed_and_store`, replace the two `or` expressions with `resolve_window(job.effective_from, job.effective_to, document.meta)`.
  - Never log a found date or the text around it.
  - Pipeline docstring: the system of record (the request) wins, and text dates only fill gaps. This is the README's "version metadata from the system of record".

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(lens): effective dates from document text, request dates win (AD-KN-13)`

---

### Task 11: Vault stores page and breadcrumb per chunk (`feat/KN-06-vault-chunk-page`)

**Files:**
- Create: `backend/migrations/versions/2026122x_00NN_chunk_page_breadcrumb.py`. `down_revision` is the head at build time: `0018_tool_policy` today. `0019_chat_attachment` is claimed by the ADR-0023 branches; if it lands first, rebase onto it. `tests/unit/test_migrations.py` must keep one head.
- Modify: `backend/src/utinix/vault/ports.py` (`NewChunk.page`, `NewChunk.breadcrumb`, `RetrievedChunk.page`, `RetrievedChunk.breadcrumb`)
- Modify: `backend/src/utinix/vault/internal/chunks.py` (insert both columns), `backend/src/utinix/vault/internal/retrieval.py` (select both), `backend/src/utinix/vault/fakes.py` (`FakeChunk`, `FakeChunkRepository`, `FakeRetrieval` carry both)
- Modify: `backend/src/utinix/api/lens_adapters.py` (`VaultChunkStore.write` passes `page` and `breadcrumb`)
- Modify: `backend/src/utinix/vault/SCHEMA.md`
- Test: `backend/tests/integration/test_retrieval_function.py`, `backend/tests/integration/test_postgres_chunks.py`, `backend/tests/integration/test_postgres_lens_ingestion.py`, `backend/tests/unit/test_vault_fake_retrieval.py`, `backend/tests/unit/test_api_lens_adapters.py`

**Interfaces:**
- Produces:
  - `NewChunk.page: int | None = None` and `NewChunk.breadcrumb: tuple[str, ...] = ()`, as the last fields. `validate_new_chunks` rejects `page < 1` and any breadcrumb segment containing NUL.
  - `RetrievedChunk.page: int | None = None` and `RetrievedChunk.breadcrumb: tuple[str, ...] = ()`, as the last fields.
- Migration, upgrade (one transaction):
  - `ALTER TABLE knowledge.chunk ADD COLUMN page integer CHECK (page IS NULL OR page > 0), ADD COLUMN breadcrumb text[] NOT NULL DEFAULT '{}'`.
  - Comments: `'ORG: 1-based source page the chunk starts on; NULL for formats without pages'` and `'ORG: heading path from the document root, masked at ingress (I-6)'`.
  - `DROP FUNCTION retrieval.search_chunks(uuid, text[], text, vector, timestamptz, integer)`, then re-create it as in 0002 with `page integer, breadcrumb text[]` added to `RETURNS TABLE` and the final `SELECT`.
  - Re-apply `OWNER TO utinix_retrieval_owner`, `REVOKE ALL … FROM PUBLIC` and `GRANT EXECUTE … TO utinix_api`.
- Migration, downgrade: re-create the 0002 function, then drop both columns.

- [ ] **Step 1: Write the failing tests**

```python
# unit
async def test_fake_retrieval_returns_page_and_breadcrumb(): ...
async def test_chunk_store_passes_page_and_breadcrumb(): ...   # adapter -> NewChunk fields
def test_new_chunk_rejects_page_zero(): ...
# integration
def test_search_chunks_returns_page_and_breadcrumb(...): ...
async def test_publish_stores_page_and_breadcrumb(...): ...
async def test_ingested_text_document_has_breadcrumbs_end_to_end(...): ...
    # Markdown "# Policy\n## 3 Leave\n..." through ingest_object with real Vault adapters
    # (Testcontainers), FakeMask, FakeEmbedder(1024) -> job SUCCEEDED; search_chunks rows
    # carry breadcrumb ("Policy", "3 Leave")
async def test_document_for_one_audience_is_invisible_to_another_group(...): ...  # #132 leak
```

- [ ] **Step 2: Run them and confirm they fail.** `uv run pytest tests/unit -q -k "page or breadcrumb"` and `uv run pytest -m integration tests/integration/test_retrieval_function.py tests/integration/test_postgres_chunks.py tests/integration/test_postgres_lens_ingestion.py -q`.

- [ ] **Step 3: Implement.** In the adapter's `NewChunk(...)`, pass `page=chunk.page, breadcrumb=chunk.breadcrumb`. The breadcrumb is already masked (the pipeline masks it). Update SCHEMA.md's chunk row.

- [ ] **Step 4: Run the full verify command and the integration files**, plus `tests/integration/test_knowledge_schema.py::test_every_column_has_a_privacy_class` and `tests/integration/test_migration_round_trip.py`.

- [ ] **Step 5: Commit.** `feat(vault): page and breadcrumb on stored chunks, returned by search_chunks (KN-06)`. Write in your report that Indra must review.

---

### Task 12: Vault publishes and completes the job in one transaction (`feat/88-vault-atomic-publish`)

**Files:**
- Modify: `backend/src/utinix/vault/ports.py` (`JobCompletion`, `ClaimLostError`, `publish_version(..., complete: JobCompletion | None = None)`)
- Modify: `backend/src/utinix/vault/internal/chunks.py`, `backend/src/utinix/vault/fakes.py` (`FakeChunkRepository(queue: FakeIngestionQueue | None = None)`)
- Modify: `backend/src/utinix/lens/ports.py` (public `ClaimLost`), `backend/src/utinix/lens/internal/pipeline.py` (catch `ClaimLost` instead of the private `_ClaimLost`), `backend/src/utinix/lens/api.py`
- Modify: `backend/src/utinix/api/lens_adapters.py` (`Publications`, `VaultJobStore.claim_pending`/`update`/`_beat`, `VaultChunkStore(..., worker: str)`, `build_worker_deps`)
- Test: `backend/tests/unit/test_vault_fake_chunks.py`, `backend/tests/unit/test_api_lens_adapters.py`, `backend/tests/unit/lens/test_pipeline.py`, `backend/tests/integration/test_postgres_chunks.py`

**Interfaces:**
- Produces in Vault:
  - `@dataclass(frozen=True) JobCompletion(job_id: UUID, worker: str, chunk_count: int)`.
  - `class ClaimLostError(Exception)`.
  - With `complete` given, `publish_version`, inside the same transaction and after the inserts, runs `UPDATE knowledge.ingestion_job SET document_id = :d WHERE id = :j AND status = 'running' AND locked_by = :w`, then `SELECT knowledge.complete_ingestion_job(:j, :w, :v, :n)`. On `false` it raises `ClaimLostError`, and the transaction rolls back, so no version exists. No migration is needed: the function already exists and `utinix_worker` may execute it.
- Produces in Lens: `class ClaimLost(Exception)` in `lens.ports`. Either adapter raises it when the claim is gone, and the pipeline then writes nothing more.
- Adapter:
  - `Publications.claim(collection_id, family, job_id: UUID)` is recorded at `claim_pending`.
  - `Publications.take(...)` returns `(document_id, version, completed: bool)`.
  - `VaultChunkStore.write` passes `JobCompletion(claimed job id, worker, len(chunks))`, maps `ClaimLostError` to `ClaimLost`, and records `completed=True`.
  - `VaultJobStore.update(SUCCEEDED)` calls `queue.complete` only when the publication was not already completed (the dedup path).
  - `_beat` removes its own entry from `_beats` when the claim is lost.

- [ ] **Step 1: Write the failing tests**

```python
# integration
async def test_publish_and_complete_are_one_transaction(...): ...  # job done + version_id set
async def test_lost_claim_publishes_nothing(...): ...
    # claim as worker A, reap/reclaim as B; publish with JobCompletion(worker=A) ->
    # ClaimLostError; no new document_version row; job still B's
# unit
async def test_fake_publish_with_lost_claim_keeps_no_version(): ...
async def test_chunk_store_maps_claim_lost(): ...
async def test_update_does_not_complete_twice(): ...    # queue.complete call count 0 after write
async def test_dedup_success_still_completes(): ...     # no write -> complete called once
async def test_claim_lost_during_store_writes_no_audit(): ...   # pipeline, ChunkStore raises
                                                                 #   ClaimLost -> FakeAudit empty
```

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement as in Interfaces.** Update `pipeline.py`'s docstring: the "deadline can cancel after publish" gap is closed, because publish and complete now commit together. Drop that line from the batch-1 note.

- [ ] **Step 4: Run the full verify command and `uv run pytest -m integration tests/integration/test_postgres_chunks.py tests/integration/test_ingestion_queue.py -q`.**

- [ ] **Step 5: Commit.** `feat(vault): publish a version and complete its job in one transaction (#88)`. Indra reviews.

---

### Task 13: Apply `effective_to`: a version stops being in force (`feat/132-vault-effective-to`)

`effective_to` belongs here because retrieval already filters on `chunk.valid @> as_of` (migration 0002). Only publishing is wrong: `publish_version` always opens `tstzrange(t, NULL)`, and `VaultChunkStore.write` never passes an end. Fixing the bound makes expired versions disappear from `search_chunks` with no change to the function.

**Files:**
- Modify: `contracts/openapi/admin.yaml`, description only and first. `effective_to` becomes: "The last day the version is in force (inclusive, Asia/Kolkata). Overrides the date extracted from the document. Must be after effective_from; otherwise 422."
- Modify: `backend/src/utinix/vault/ports.py` (`publish_version(..., effective_to: datetime | None = None)`, `validate_window`)
- Modify: `backend/src/utinix/vault/internal/chunks.py`, `backend/src/utinix/vault/internal/ingestion.py` (`has_content`), `backend/src/utinix/vault/fakes.py`
- Modify: `backend/src/utinix/api/lens_adapters.py` (`VaultChunkStore._end`, the `write` call, and the module docstring line saying `effective_to` "is kept on the job but not applied")
- Test: `backend/tests/integration/test_postgres_chunks.py`, `backend/tests/integration/test_postgres_lens_ingestion.py`, `backend/tests/unit/test_vault_fake_chunks.py`, `backend/tests/unit/test_api_lens_adapters.py`, `backend/tests/contract/` (drift stays green)

**Interfaces:**
- Produces:
  - `validate_window(effective_from: datetime, effective_to: datetime | None) -> None`. It raises `ValueError` unless `effective_to` is None, or is aware and after `effective_from`.
  - `VaultChunkStore._end(effective_to: date | None) -> datetime | None`, which returns `datetime.combine(effective_to + timedelta(days=1), time.min, tzinfo=IST)`.
- SQL in `publish_version`:
  - The current version is the latest effective one: `ORDER BY lower(valid) DESC LIMIT 1`. If `effective_from <= starts`, raise `ValueError` (backdated, unchanged).
  - Close it with `_CLOSE` on the condition `status = 'effective' AND (upper_inf(valid) OR upper(valid) > :t)`. The new rows get `tstzrange(:t, :until)`.
- `has_content`: "current" becomes `status = 'effective' AND (upper_inf(v.valid) OR upper(v.valid) > now())`. A duplicate of a still-in-force bounded version dedups, and a re-upload of an expired one republishes.
- Adapter:
  - If `end is not None and end <= start`, raise `IngestionError(CORRUPT, "expired_before_start")` before calling Vault, so it is not misread as `backdated_version`.
  - Call `validate_window` with the other Vault input checks, outside the backdated `try`.

- [ ] **Step 1: Edit the contract description.** Run `uv run pytest tests/contract -q`. Expected: PASS (description only).

- [ ] **Step 2: Write the failing tests**

```python
# integration
async def test_effective_to_is_inclusive_in_ist(...): ...
    # publish via VaultChunkStore with meta.effective_to = date(2026, 3, 31) ->
    # retrieve as_of 2026-03-31T23:59+05:30 returns it; 2026-04-01T00:00+05:30 does not
async def test_new_version_truncates_a_bounded_current_version(...): ...
async def test_expired_version_is_not_current_for_dedup(...): ...
async def test_bounded_in_force_version_still_dedups(...): ...
# unit
def test_window_end_must_follow_start(): ...
async def test_fake_publish_respects_effective_to(): ...
async def test_already_expired_document_is_typed(): ...  # CORRUPT "expired_before_start"
```

- [ ] **Step 3: Run them and confirm they fail.**

- [ ] **Step 4: Implement as in Interfaces.** Mirror every rule in `FakeChunkRepository` (`_current` keeps the end too).

- [ ] **Step 5: Run the full verify command, `uv run pytest tests/contract -q` and the integration files.**

- [ ] **Step 6: Commit**, in two commits:
  - `docs(contracts): effective_to is the last day in force (#132)`;
  - `fix(vault): apply effective_to so expired versions leave retrieval (#132)`.

  Indra reviews.

---

### Task 14: Lens parse telemetry (`feat/KN-06-lens-parse-telemetry`)

**Files:**
- Modify: `backend/src/utinix/pulse/metrics.py` and `backend/src/utinix/pulse/attributes.py` (add `utinix.parser` and `utinix.pages` to `ALLOWED_KEYS`)
- Modify: `backend/src/utinix/lens/ports.py` (`NamedExtractor` Protocol: `parser_name: str` property), `backend/src/utinix/lens/internal/pipeline.py`, `backend/src/utinix/lens/internal/quality.py`
- Modify: `backend/src/utinix_server/parser_sandbox.py`
- Test: `backend/tests/unit/pulse/test_metrics.py` (or the nearest existing file), `backend/tests/unit/lens/test_pipeline.py`, `backend/tests/unit/sandbox/test_parser_sandbox.py`

**Interfaces:**
- Produces on `Metrics`:
  - `utinix_lens_parse_seconds{parser,outcome}` (histogram), `utinix_lens_parse{parser,outcome}` (counter), `utinix_lens_pages_needing_ocr` (counter) and `utinix_lens_sandbox_restarts{cause}` (counter).
  - These are the spec 7.7 names with the repo's `utinix_` prefix.
  - Closed sets:
    - `parser` ∈ {docling, pypdf, docx, other};
    - `outcome` ∈ {ok, failed, timeout, memory_cap, crashed, bad_reply, unavailable};
    - `cause` ∈ {timeout, memory_cap, crashed, bad_reply, recycle}.
  - Every series is pre-created at 0, the existing pattern.
  - Methods: `lens_parse(parser: str, outcome: str, seconds: float)`, `lens_pages_needing_ocr(count: int)`, `lens_sandbox_restart(cause: str)`.
- Pipeline: wrap `_extract` in `span("lens.extract", {"utinix.parser": <winner's parser_name or class name>, "utinix.pages": page_count, "utinix.outcome": ...})`. `check_text_layer` increments the OCR counter by the number of flagged pages.

- [ ] **Step 1: Write the failing tests.**
  - `test_lens_series_exist_at_zero`, `test_unknown_parser_label_is_other`.
  - `test_needs_ocr_counts_pages`.
  - `test_sandbox_timeout_counts_restart`: a probe hang increments `cause="timeout"`.
  - `test_extract_span_has_no_content`: span attributes ⊆ `{"utinix.parser", "utinix.pages", "utinix.outcome", "error.type"}`.

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement as in Interfaces.**

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(pulse): parse, OCR-page and sandbox-restart metrics for Lens (KN-06)`. Pulse owners (Lourdu Raju, Indra) review the Pulse files.

---

### Task 15 (conditional, only after #295 and #296 merge): pypdf/DOCX fallbacks with page facts (`feat/KN-06-pypdf-fallback`)

**Files:**
- Modify: `backend/src/utinix/lens/internal/extractors/pdf.py` (Madhan's `PdfExtractor`: fill `pages` and add `count_pages`)
- Create: `backend/src/utinix/lens/internal/extractors/pypdf_facts.py`
- Modify: `backend/src/utinix/lens/api.py` (`pdf_extractor()`, `docx_extractor()` factories)
- Modify: `backend/src/utinix_server/parser_registry.py` (`SANDBOXED_FALLBACKS`: pypdf, then DOCX; `JsonExtractor` into `IN_PROCESS`)
- Test: `backend/tests/unit/lens/test_pypdf_facts.py`, `backend/tests/unit/test_parser_registry.py`

**Interfaces:**
- Produces: `pypdf_page_facts(reader: pypdf.PdfReader, texts: Sequence[str]) -> tuple[PageFacts, ...]`:
  - `text_chars` comes from the page's extracted text;
  - `image_coverage` comes from each page's image XObjects and the size they are drawn at (a content-stream `cm` walk). This is spec 7.4's helper.

- [ ] **Step 1: Write the failing tests.**
  - `test_pypdf_flags_image_page`, `test_pypdf_text_page_passes`: use `minimal_pdf` from Task 9b. The builder needs no pypdfium2.
  - `test_registry_order_docling_pypdf_docx_text_tabular_json`.
  - `test_docling_timeout_then_pypdf_on_part_scanned_quarantines`: registry with a sandboxed hang probe plus the real pypdf extractor, giving `needs_ocr`.

- [ ] **Step 2: Run them and confirm they fail.**

- [ ] **Step 3: Implement.** pypdf must never join the worker registry without page facts. Without them, a Docling timeout followed by a pypdf success on a part-scanned PDF would ingest it incompletely (decision 0).

- [ ] **Step 4: Run the full verify command.**

- [ ] **Step 5: Commit.** `feat(bedrock): pypdf and DOCX fallbacks with page facts in the worker registry (KN-06)`

---

## Order and parallelism

| Wave | Tasks (can run in parallel) | Needs |
|---|---|---|
| A | 6, 8, 9a, 10, 11, 12, 13 | the integration branch only |
| B | 7a (after 6), 9b (after 6 and 9a) | |
| C | 7b (after 7a), 9c (after 8 and 9b) | |
| D | 7c (after 7b) | |
| E | 9d (after 7c and 9c), 14 (after 6 and 7c) | |
| later | 15 (after 9d, and #295/#296 merged) | Madhan's PRs |

Tasks 11, 12 and 13 are independent in logic, but all three edit `publish_version` and `FakeChunkRepository`. Merge them in the order 11, 13, 12; each later one rebases. Tasks 6 and 10 both edit the same lines of `_pipeline`; whichever lands second rebases.

## Not in this plan

- **recall@20 on the golden set** (#132 "done when"). This needs:
  - golden cases (`evals/golden/` holds no cases yet);
  - a matching key: Lens-ingested chunks have no `clause_key`, so gold clauses cannot be matched;
  - the real embedder, so the measurement is a run against real services, which this plan forbids.

  It is owner-run work for a follow-up plan with Proof (Kartick), after Docling is flagged on.
- OCR, Tika, archives and the embedding test (spec §9).
