# 0034. Retrieval upgrades land through the recall harness

- Status: Proposed
- Date: 2026-12-29
- Owner: Vault (Indra) + Lens (Narasimha)
- Reviewers: leads, Shield + Proof (Kartick), Weave (Madhan)

## Context

`retrieval.search_chunks()` is hybrid: FTS (`plainto_tsquery('simple', q)` + `ts_rank_cd` on
`content_tsv`) and dense (pgvector cosine on 1024-dim bge-m3), fused by Reciprocal Rank Fusion
with k = 60. Several plausible upgrades are on the table: a BM25 extension in place of FTS, a
cross-encoder reranker over the fused top-k, a different embedder (Qwen3-Embedding-4B,
jina-embeddings-v4), a different fusion. Each looks right in isolation. Each has footguns on
this corpus that published benchmarks do not predict: three Indic languages, tenancy filters in
the retrieval SQL, a breadcrumb-aware chunker (#564).

The recall harness already exists. `backend/scripts/retrieval_recall.py` ingests the synthetic
corpus into a throwaway Postgres (Testcontainers), runs the real search and rerank code as the
chat lane does, and reports recall@1, recall@5 and recall@20 per language and per format, plus
a control run with shifted questions and a permission-leak count. The latest baseline is in
[docs/lens/retrieval-recall.md](../lens/retrieval-recall.md) (2026-12-28, 117 answerable cases):
P0's recall@20 ≥ 0.90 gate is met on Markdown, DOCX and clean scans; Text PDF is at 0.895
because Hindi pages are stored damaged; two open issues are recorded (the reranker drops 16
right answers on text PDFs; Odia text PDFs are damaged like Hindi).

Forces:

- Retrieval quality is a number, not a pass/fail. A hybrid search that regresses 20% on Hindi
  can still pass every correctness test.
- Published benchmarks for BM25 extensions and newer embedders are over different corpuses
  (MTEB, MIRACL subsets) and different chunking. On this corpus, every past retrieval change
  has moved numbers in ways no paper predicted (breadcrumb-aware chunks, the OCR fallback).
- The full 300-case golden set, the judge and a CI recall gate belong to issue #133. Until then
  the harness is a developer run, not a gate.

## Decision

A change that could move retrieval recall lands only with before/after numbers from the recall
harness, under the same conditions, committed in the pull request. "Could move recall" covers:
the embedder, a reranker, the lexical index or scorer, the fusion formula, the chunker's
boundaries, and any filter that alters what `retrieval.search_chunks()` returns.

- **How to run it.** `make eval-retrieval`. It needs Docker and the two Forge models of
  `deploy/cortex/catalogue.yaml` (start them with `make forge-up`). Extra arguments go through
  `ARGS=...`: `--out <dir>`, `--documents <dir>`, `--distractors <dir>`. The script prints the
  result next to the P0 target and always exits 0.
- **What the PR records.** A dated section appended to `docs/lens/retrieval-recall.md` with the
  proposed state next to the baseline: the per-format and per-language recall@1/@5/@20 table,
  the "6 after rerank" column, the control number, and the permission-leak count. One command
  (`make eval-retrieval ARGS="--out ..."`) writes `summary.md` and `cases.csv` for the run; the
  summary paragraph is what the PR pastes.
- **What passes.** The P0 gate (`gates.yaml` `phases.P0.recall_at_20` = 0.90) must be met on
  every language and format that already met it in the baseline. A language with fewer than 5
  cases (Bengali, Odia today) is reported, not gated, until the golden set grows. The control
  (each case scored on another case's question) must stay below 0.20: a proposed change that
  raises the control is leaking the question into retrieval, not improving it. Permission leaks
  must stay at zero (I-5).
- **A swap diagnoses first.** The baseline names the two open gaps: the reranker drops 16
  right answers on text PDFs, and Odia PDFs are damaged. A proposed change states which case
  group it moves. "Benchmark X scores higher" is not a diagnosis.
- **Scope.** The ADR covers what `search_chunks` returns and how the top-k is reranked. Changes
  only to how results are consumed (the chat state machine, the citation panel, the answer
  model) have their own evals and are out of scope here.

## Alternatives considered

| Option | Why not |
|---|---|
| Adopt the upgrade whose paper benchmarks look strongest; measure after it lands | The paper corpuses are not this one. Every retrieval change here so far (breadcrumb chunks #564, OCR fallback) moved numbers the paper did not predict. A regression that ships is harder to roll back than one that never lands. |
| Correctness-only integration tests ("search returns something that matches") | They say pass/fail. Recall is a number. A hybrid that regresses on 20% of Hindi questions passes these and reaches users. |
| Make the harness optional until #133 | The baseline already exists. Treating it as absent for a swap is the whole problem this ADR removes. The 20-minute dev-run cost is author time, not CI time. |
| Record before/after in the PR body only | PR bodies are not searchable after merge. `docs/lens/retrieval-recall.md` already carries the baseline; every run joining it is the trail. |

## Switch trigger

Revisit when the golden set reaches 300 cases (issue #133). At that size the harness becomes a
CI gate rather than a dev run, and "the PR appends a dated section" becomes "CI records the
run and the PR cites it". Revisit also if a retrieval PR lands without a harness run and the
next release's correctness numbers drop: the discipline failed and needs enforcement, not
exhortation.

## Consequences

- A retrieval PR costs one or two harness runs (~20 minutes each on a laptop GPU, longer on
  Spark). Author time, not CI time. The same run doubles as rollout evidence.
- The three upgrades named in the hybrid-search review come with a harness run before an ADR,
  not after: pg_search BM25 in place of `ts_rank_cd`, a cross-encoder reranker (bge-reranker-v2
  or newer), Qwen3-Embedding-4B at Matryoshka dim 1024.
- A reranker swap counts as retrieval, because it changes the six passages the model sees.
  Tuning rerank top-n or the RRF k also counts.
- `docs/lens/retrieval-recall.md` accumulates history. When it grows past one screen it moves
  to one file per run under `docs/lens/retrieval-recall/`, with the top file as an index. Not
  yet.
- The ADR does not create a CI gate; it formalises a review expectation. The PR template picks
  up a "recall harness run" checkbox at the same time, so a reviewer can refuse a retrieval PR
  that does not cite one.
