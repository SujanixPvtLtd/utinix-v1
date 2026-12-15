# Forge: model servers on the Spark

Owner: Cortex + Forge (Lourdu Raju). Code: `backend/src/utinix/cortex/`.

`catalogue.yaml` is the single source of truth. Cortex reads it for aliases and deadlines; the
k3s manifests are rendered from it; the budget gate checks it. Nothing else names a model.

| Alias | Server | Model (pinned revision in the catalogue) | Use |
|---|---|---|---|
| `reason` | reason | Qwen3.6-35B-A3B NVFP4, thinking off | grounded answers, first word fast |
| `draft` | reason | same, thinking on, 8k output | letters, tables, files (JSON shape, code renders) |
| `swift` | reason | same, thinking off, 256 output | classify, rewrite |
| `embed` | embed | BAAI/bge-m3 (vLLM pooling) | query and passage vectors |
| `rerank` | rerank | Qwen3-Reranker-0.6B (vLLM pooling, yes/no scorer) | top passages |

## Commands

```bash
make forge-check                     # catalogue valid + memory budget holds (CI runs this)
make forge-render > forge.yaml       # k3s manifests: namespace, PV/PVC, policy, pods, services
deploy/cortex/run-local.sh start     # local processes on 127.0.0.1:18000-18002, same args
eval "$(deploy/cortex/run-local.sh env)" && make forge-smoke   # every alias + latency numbers
deploy/cortex/run-local.sh stop
```

## Rules the code enforces

- Sum of vLLM fractions on the box (ours and Shield's) at most 0.65; worst-case free memory at
  least 30 GiB. `forge-check` fails otherwise, and rendering refuses.
- Revisions are full commit hashes. Pods run offline (`HF_HUB_OFFLINE=1`), no egress, no usage
  stats, no request logging.
- One replica, `Recreate`, requests == limits, `forge-critical` priority: models are evicted
  last and a rollout never holds two copies in memory.
- Only pods labelled `utinix.io/cortex-client=true` in `utinix` and `utinix-staging` can connect.
- The client never retries generation, sheds 429/503 as `ModelOverloaded`, drops hidden
  reasoning, and records numbers only (I-1).

## Changing a model

1. Download the new weights pinned by revision into the models volume.
2. Edit `catalogue.yaml`; `make forge-check`.
3. `run-local.sh start <server>` and `make forge-smoke`; note p50/p95 and tok/s.
4. Proof gate on staging. Then apply the rendered manifests.

## When it breaks

| Symptom | Check | Fix |
|---|---|---|
| Pod restarts during load | `kubectl -n models logs` shows memory profiling assertion | free memory, then restart that one pod |
| `ModelOverloaded` spikes | Conduit queue depth, `max_num_seqs` | expected at the 32-generation cap; do not raise without budget |
| First token slow | prefix cache hit rate, prompt length | keep the system prompt stable and first |
| MemAvailable under 34 GiB | `make forge-check`, other tenants | stop CI or staging first; never Spark A's other services without the owner |
