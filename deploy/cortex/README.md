# Forge: model servers on the Spark

Owner: Cortex + Forge (Lourdu Raju). Code: `backend/src/utinix/cortex/`.

`catalogue.yaml` is the single source of truth. Cortex reads it for aliases and deadlines;
`run-local.sh` starts the servers with args rendered from it; the budget gate checks it. Nothing
else names a model.

This phase (P0, local), all three servers run vLLM 0.33.0 as local processes on Spark A
([ADR 0003](../../docs/adr/0003-local-processes-before-k3s.md),
[ADR 0016](../../docs/adr/0016-vllm-for-all-servers.md)): reason on 127.0.0.1:18000, embed on
18001, rerank on 18002. They need a pinned vLLM Python environment at `VLLM_VENV` (default
`~/llm-prod/serving/.venv`) and the pinned weights in `HF_HOME`. k3s manifests are rendered and
tested but not deployed until the k3s move. Measurements are in
[ADR 0004](../../docs/adr/0004-reason-model-and-memory-budget.md).

| Alias | Server | Model (pinned revision in the catalogue) | Use |
|---|---|---|---|
| `reason` | reason | Qwen3.6-35B-A3B NVFP4, thinking off | grounded answers, first word fast |
| `draft` | reason | same, thinking on: 2048-token thinking budget inside 8192 max tokens (up to ~6k visible) | letters, tables, files (JSON shape, code renders) |
| `swift` | reason | same, thinking off, 256 output | classify, rewrite |
| `embed` | embed | BAAI/bge-m3 (vLLM pooling), dense vectors only | query and passage vectors |
| `rerank` | rerank | Qwen3-Reranker-0.6B (vLLM pooling, yes/no scorer, `/rerank` endpoint) | top passages |

## Commands

```bash
make forge-check                     # catalogue valid + memory budget holds (CI runs this)
make forge-up                        # start every server, one at a time, on 127.0.0.1:18000-18002
eval "$(deploy/cortex/run-local.sh env)" && make forge-smoke   # every alias + latency numbers
make forge-down                      # stop all servers and wait until their memory is freed
make forge-render > forge.yaml       # k3s manifests for later; not deployed this phase
```

Server logs: `$XDG_RUNTIME_DIR/utinix-forge/<server>.log`. To start or restart one server:
`deploy/cortex/run-local.sh start <server>`.

## Rules the code enforces

- Sum of vLLM fractions on the box (ours and Shield's) at most 0.65; worst-case free memory at
  least 30 GiB. `forge-check` fails otherwise, and rendering refuses.
- Revisions are full commit hashes. Servers run offline (`HF_HUB_OFFLINE=1`), no egress, no usage
  stats, no request logging.
- `run-local.sh` refuses to start a server if free memory would drop below the floor, and starts
  servers one at a time (vLLM profiles free memory at load).
- This phase, servers bind to 127.0.0.1 only, so only processes on Spark A can connect. Later, on
  k3s: one replica, `Recreate`, requests == limits, `forge-critical` priority, and only pods
  labelled `utinix.io/cortex-client=true` in `utinix` and `utinix-staging` can connect.
- The client never retries generation, maps 429/503 to `ModelOverloaded`, drops hidden
  reasoning, and records numbers only (I-1).

## Changing a model

1. Download the new weights pinned by revision into `HF_HOME`.
2. Edit `catalogue.yaml`; `make forge-check`.
3. `make forge-down`, then `make forge-up` (or `run-local.sh start <server>`), and `make forge-smoke`;
   note p50/p95 and tok/s.
4. Proof gate run on Spark A this phase (on staging once Spark B is in use).

## When it breaks

| Symptom | Check | Fix |
|---|---|---|
| Server exits during start or load | `$XDG_RUNTIME_DIR/utinix-forge/<server>.log` shows a memory profiling assertion | free memory, then `run-local.sh start <server>` for that one server |
| First word slow or `ModelTimeout` under load | Models dashboard: queue depth, `max_num_seqs` | vLLM caps reason/draft/swift together at 32 concurrent generations and queues the rest; expected at peaks; do not raise without budget |
| `ModelOverloaded` | vLLM returned 429/503 | only when vLLM rejects; check the server log |
| First token slow at low load | prefix cache hit rate, prompt length | keep the system prompt stable and first |
| MemAvailable under 34 GiB | `make forge-check`, other processes on the box | stop benchmarks and dev processes first; never another team's service without its owner |
