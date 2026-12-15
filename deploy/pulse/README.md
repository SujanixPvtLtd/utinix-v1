# Pulse: observability for one Spark

Owner: Pulse (Lourdu Raju, Indra). Code: `backend/src/utinix/pulse/`. Stack: this folder.

Pulse answers three questions without ever seeing a user's words: is it up, is it fast, is
the box safe. **No content by construction (I-1):** code can only emit constant event names and
allowlisted fields (`pulse/attributes.py`); the collector applies the same allowlist again plus
Aadhaar, phone and email value filters; a canary test pushes fake PII through every path and
fails if any byte of it is exported.

## Run it

```bash
make pulse-up          # 7 containers, all on 127.0.0.1, 3.7 GiB of hard caps
make dev-api           # API with Pulse: metrics 127.0.0.1:19464, traces to the collector
deploy/cortex/run-local.sh start && eval "$(deploy/cortex/run-local.sh env)"
make forge-smoke       # model calls through Cortex, reported to Pulse
make pulse-status      # container state + every Prometheus target
make pulse-check       # promtool config/rules/unit tests + collector config validation
make pulse-down        # stop; data volumes are kept
```

Grafana: http://127.0.0.1:13000 (first login `admin`/`admin`, Grafana forces a new password).
Folder **Utinix**: *Answers* (SLOs, incident clock), *Models* (Forge), *Box* (memory floor,
disk, clock, Pulse itself). Click an exemplar dot on a latency chart to open that request's
trace in Tempo; from the trace, "Logs for this span" opens its log lines in Loki.

| Port (127.0.0.1) | What |
|---|---|
| 13000 | Grafana |
| 19090 | Prometheus (30 days, 8 GB cap, exemplars on) |
| 19093 | Alertmanager |
| 13100 | Loki (logs, 180 days: CERT-In) |
| 13200 | Tempo (traces, 7 days) |
| 14317 / 14318 | OTel Collector OTLP gRPC / HTTP |
| 19464 / 19465 | `/metrics` of the API / of `forge-smoke` |
| 19100 | node-exporter |

## How a signal flows

- **Metrics:** each process serves `/metrics` on a private port (never the public API);
  Prometheus scrapes it, vLLM, node-exporter and the stack itself every 15 s.
- **Traces:** OTLP to the collector, which re-applies the allowlist and forwards to Tempo.
  FastAPI's built-in telemetry is switched off: it would record raw URLs.
- **Logs:** JSON lines to `$UTINIX_LOG_DIR/<service>.jsonl` (rotated, 50 MB x 5); the collector
  tails them (survives restarts via its checkpoint) into Loki, with `trace_id` attached.

How to log, from any layer:

```python
log = logging.getLogger("utinix.weave")
log.info("weave.answer", extra={"utinix.answer.outcome": "refused"})   # good
log.info(f"answered {question}")   # becomes event "log.redacted", nothing else survives
```

New field? Add it to `ALLOWED_KEYS` and to `otelcol.yaml` `redaction.allowed_keys` (a test
checks they match). It must never hold text, names or numbers that identify a person.

## Alerts and what to do

SLOs (P0): 99.5% of answers succeed; 99% show the first word within 1.5 s. Burn-rate alerts
page at 14.4x budget spend (1 h, confirmed over 5 m) and warn at 6x (6 h, confirmed 30 m).
No outbound channel is wired yet: alerts show in Grafana and Alertmanager. Pick one (email,
Telegram, SMS gateway) and add a receiver in `alertmanager.yml`.

### answers-failing
`AnswerErrorBudgetBurnFast/Slow`. Models dashboard, "Failed model calls by outcome".
`overloaded`: at the 32-generation cap, expected under peaks. `unavailable`/`timeout`: check
`make pulse-status`, then `deploy/cortex/run-local.sh` logs in `$XDG_RUNTIME_DIR/utinix-forge/`.

### first-word-slow
`FirstTokenSlowBurnFast/Slow`. Compare "First word" (ours) with "Engine time to first token":
same, so the engine is slow (queue, KV cache, long prompts); ours higher, so time is lost
before the model (retrieval, masking). Click an exemplar for the slow trace.

### memory
`MemoryFloorWarning` (< 34 GiB) / `MemoryFloorCritical` (< 30 GiB). Box dashboard. Stop what
is not serving first: CI, staging, benchmarks. Never stop another team's service without
its owner. Then `make forge-check` to confirm the budget still holds.

### model-down
`ModelServerDown`. `curl 127.0.0.1:1800X/health`; restart that server with
`deploy/cortex/run-local.sh start <server>`; read its log tail if it exits.

### api-down
`ApiDown`. The API is not answering its metrics port; check the process and its log file.

### queue
`ModelQueueBacklog` / `ModelKvCacheFull`. Sustained load beyond capacity. Do not raise
`max_num_seqs` or the KV size without re-running `make forge-check`.

### clock
`ClockNotSynced` / `ClockOffsetHigh`. CERT-In needs NIC/NPL time: apply
`chrony-utinix.conf` (needs sudo, a human step), then `chronyc tracking`.

### disk
`DiskFillingUp`. Loki keeps 180 days by design; Prometheus is capped at 8 GB. Look for
model weights or Docker images to prune first.

### pulse-down
`TelemetryPipelineDown` / `TelemetryExportFailing`. `make pulse-status`; `docker compose -f
deploy/pulse/compose.yaml logs <service>`. The app keeps working without Pulse; logs wait in
files and the collector catches up from its checkpoint.

### Watchdog
Always firing by design. If it is missing from Alertmanager, alerting itself is broken.

## CERT-In (I-11)

- Logs: 180 days on local disk (in India by definition), `loki.yaml` `retention_period`.
- Clock: NIC/NPL via chrony (`chrony-utinix.conf`), alerts on drift.
- 6-hour reporting: the Answers dashboard's incident clock shows hours since the oldest
  critical alert began. Whether an incident is reportable is a human decision.

## Not yet (P1)

Langfuse (needs content masking first), an outbound alert channel, tail-based trace sampling
(today every trace is kept; volume on one box is small), GPU metrics (dcgm-exporter does not
support GB10 unified memory; vLLM's own metrics cover the models).
