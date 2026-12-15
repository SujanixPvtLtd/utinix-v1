# Cortex + Forge (`backend/src/utinix/cortex`, `deploy/cortex`, `deploy/charts/model-servers`)

Owner: **Lourdu Raju** · Team: `@SujanixPvtLtd/cortex-forge`

**Cortex** is the model catalogue and the only HTTP client to model servers. **Forge** is the vLLM
serving on the Sparks. Everyone else calls stable aliases; swapping a model is a Cortex change plus a
Proof run, and no caller changes. Only this team deploys to the Sparks' model servers.

## Where you work

- `cortex/` aliases, clients, `ports.py`/`fakes.py`; `deploy/cortex/` catalogue + memory budget sheet;
  `deploy/charts/model-servers/` one pod per model with explicit memory.
- When you add `httpx`, add the "only cortex and relay import httpx" wall to `pyproject.toml` in the same PR.

## Ports you offer

| Alias | P0 model (fallback) | Used by |
|---|---|---|
| `reason` | Qwen3.6-35B-A3B NVFP4 at `--gpu-memory-utilization 0.30` (gpt-oss-20b) | Weave |
| `swift` | `reason` with thinking off | Weave (lane), Lens (context lines) |
| `embed` | bge-m3 dense + sparse on TEI (Qwen3-Embedding-0.6B) | Lens, Vault |
| `rerank` | Qwen3-Reranker-0.6B at 0.02 (bge-reranker-v2-m3) | Lens |
| `guard` | Prompt Guard 2 86M + HAP-38M; Granite Guardian 4.1 8B log-only | Shield |
| `judge` | different family from `reason`, pinned by hash, on Spark B | Proof |

## P0 scope

- NGC vLLM 26.10 (vLLM 0.31.0) pinned **by digest**; xgrammar structured output
- Spark A/B memory budget sheet: sum of vLLM fractions ≤ 0.65; ≥30 GiB free at peak; deploy check rejects violations
- Warm-up readiness probes (first request ~25 s JIT); 32-stream cap with 429 shedding (with Conduit)
- **AD-MD-01** Model register data: model, licence, digest, memory fraction, eval scores
- Fallback model pre-qualified on day 2

## P0 build order (WS3)

| Day | Build |
|---|---|
| 1 | Budget sheet; pull NGC image and pin digest; memory limits; cgroup test under a pod limit |
| 2 | `reason` at 0.30; smoke test; tok/s baseline; gpt-oss-20b pre-qualified |
| 3 | `embed` on TEI; `rerank` at 0.02 |
| 4 | xgrammar quote-then-answer schema with Madhan; `judge` on Spark B |
| 5 | Guard stack serving with Kartick (shadow/log-only) |
| 7 | Load probe at 8/16/32 streams; record TTFT |
| 8–10 | Freeze digests; model register rows; staging parity on Spark B; capacity note |

## Done for P0

TTFT p50 < 3 s and p95 < 10 s at 10 concurrent; MemAvailable ≥ 30 GiB at load-test peak; every model
digest-pinned and recorded with its licence.

## First tasks

1. ADR 0004: Reason model and memory budget (with measured numbers from day 1–2).
2. `cortex/ports.py`: `ChatModelPort`, `EmbedderPort`, `RerankerPort` + fakes, so Weave and Lens can start.
3. Decide the fate of the old Verity Compose stack still running on Spark A before k3s goes on it (with Bedrock).
