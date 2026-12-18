# 0023. No retrieval or orchestration frameworks: keep the FSM and the Postgres hybrid retrieval

- Status: Accepted
- Date: 2026-12-18
- Owner: Weave (Madhan)
- Reviewers: leads

## Context

Weave needs fast, reliable retrieval over the utility's documents, and the answer path keeps
growing (follow-up rewrites, the general lane, later agents and connectors). Two off-the-shelf
options keep coming up: LlamaIndex for retrieval, LangGraph for orchestration. The stack in the
repo is a hand-rolled async FSM (`weave/internal/fsm.py`) over Postgres hybrid retrieval: lexical
FTS (GIN) + dense pgvector (HNSW), RRF fusion, rerank — all inside `retrieval.search_chunks`,
where the caller's org and groups are filtered **in SQL** (I-5), and every answer passes the
deterministic quote verifier before a token reaches the wire (I-4).

The lead asked on 2026-12-18 whether retrieval should move to LlamaIndex "for faster retrieval",
and whether LangGraph would be a better fit for orchestration.

## Decision

Neither is adopted. The hand-rolled FSM and the Postgres hybrid retrieval stay.

- **RLS stays in SQL (I-5, fail-closed).** A framework retriever reads chunks through its own
  connectors, outside Postgres row-level security; permissions would have to be re-implemented in
  Python — the fail-open shape the invariants forbid. Today the org and group filter lives in one
  SECURITY DEFINER function and the API has no table access at all (ADR 0006).
- **Walls and ports.** Every dependency is a typed port with a fake next to it, and the module
  walls are enforced by import-linter. A framework dependency would leak across the weave/conduit
  boundary and hide the typed SSE event contract behind its own abstractions.
- **Determinism and gates.** The FSM's state machine is directly unit- and contract-testable
  (typed events, the I-4 verify gate, typed refusals, cancellation semantics). A graph framework
  moves control flow behind its own runtime, making the invariant tests harder, not easier.
- **Licence and size.** New runtime dependencies need a licence check (ADR 0002); neither
  framework is small, and the problems they solve — indexing, an orchestration DSL — are already
  solved here at utility scale. The same reasoning as ADR 0012 (Conduit in-process, no LiteLLM).
- **"Fast asf" is a tuning problem, not a framework problem.** Hybrid FTS + HNSW with RRF fusion
  and rerank is the fast, safe design. When latency matters, measure first (the Forge smoke and
  bench targets), then tune HNSW parameters, the reranker and embedder choice via the catalogue,
  the history cap (20 turns) and caching — all inside the existing ports.

## Consequences

- No new runtime dependency; the answer path stays contract-first and invariant-tested.
- Retrieval quality and latency work lands as measurable changes (benchmarks, index tuning,
  better embedder/reranker through the catalogue), reviewed against the memory budget sheet.
- If a future agent loop genuinely needs graph orchestration, this ADR is revisited with
  measurements — the `WeavePorts` boundary is where any such engine would plug in, without
  touching retrieval or the wire contract.