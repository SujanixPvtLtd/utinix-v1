# Pulse (`backend/src/utinix/pulse`, `backend/src/utinix/audit`, `deploy/observability`)

Owners: **Lourdu Raju, Indra** · Team: `@SujanixPvtLtd/pulse` · `audit/` co-owned with Keystone

Pulse watches the system and keeps the evidence. **Observability** (metrics, logs, traces) is for
debugging and never holds content. **Audit** is the system of record: one hash-chained, append-only
row per request with pseudonyms and hashes, never raw text.

## Where you work

- `pulse/`: logging setup (the only place `logging` is configured), metrics, OTel tracing with `NO_CONTENT`.
- `audit/`: audit row builder, HMAC pseudonyms, hash chain. Rows are written through Vault's INSERT-only repository.
- `deploy/observability/`: OTel Collector, Prometheus, Loki, Tempo, Grafana dashboards and alerts (with Bedrock).

## Ports you offer

| Port | Used by |
|---|---|
| `get_logger(name)` with a field allowlist (no user text, names, emails, tokens) | everyone |
| `trace_span(...)` emitting `gen_ai.*` at a pinned semconv version + `utinix.*` | Weave, Conduit, Cortex |
| `audit.record(principal, question_hmac, doc_ids, scores, gate_version, outcome)` | Weave, Conduit |

## P0 scope

- **AD-MO-05** Audit log (180-day store); audit row: trace id, HMAC(user), groups, HMAC(question), language,
  route, doc/version/chunk ids and scores, model + prompt digests, rail verdicts, outcome, latency, tokens
- Writer role INSERT-only; each row carries the previous row's hash; head periodically signed
- OTel Collector → Prometheus, Loki, Tempo, Grafana; nvidia-smi exporter (DCGM is unsupported on GB10)
- **MemAvailable** alert below 34 GiB, page below 30 GiB; TTFT, refusal rate per type, per-rail flag rate dashboards
- NTP to NIC/NPL (`samay1.nic.in`, `time.nplindia.org`) with drift alert; time-sync and log-retention evidence

## P0 build order

| Day | Build |
|---|---|
| 5 | OTel Collector at NO_CONTENT; Loki, Tempo, Grafana (with Bedrock) |
| 6 | Audit rows (HMAC) via Vault; nvidia-smi exporter; MemAvailable alert and page |
| 6 | NTP to NIC/NPL; time-sync and log-retention evidence |
| 7–9 | Seeded-canary log scan in CI with Kartick (I-1); dashboards for the demo |

## Invariants you own

I-1 (no user text, names, emails or tokens in logs or traces), I-11 with Bedrock (180-day logs in India, NTP).

## Done for P0

The demo's audit log shows pseudonymous rows with question hashes and no text; the canary scan finds
zero hits in logs and traces; the memory alert fires in a drill.

## First tasks

1. ADR 0010: Langfuse off the serving box (Spark B only), masking client-side.
2. `pulse/` logger with the field allowlist + a test that a canary string never reaches a log line.
3. Audit row schema and the hash-chain spec, reviewed by Rajesh and Indra.
