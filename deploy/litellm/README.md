# LiteLLM proxy (Conduit gateway engine) — DRAFT

Draft deployment for **ADR 0027** (adopt LiteLLM as Conduit's gateway engine). **Not live**; it
ships only after the ADR is accepted and the gates below clear. Owner of this infra: Bedrock/Forge;
drafted here by Conduit (Dasharatha) alongside the ADR.

## What this is

A LiteLLM **proxy** container (official image, never imported into our Python) that **dispatches**
to the local vLLM. Everything else — identity, input limits, atomic token buckets, the
**authoritative 32-concurrency permit**, route allow-list, the I-1 content-free audit log — **stays
in Conduit**, which sits in front of this. The proxy's per-deployment `max_parallel_requests: 32` is a
backstop: verified to cap vLLM at 32 in flight (it queues ~4 s for a free slot, then 429).

```text
Weave → Conduit (policy) → Cortex client → [this proxy] → vLLM (Qwen)      (reason server only)
                                   Conduit writes the audit row → Vault (I-1)
Embed / rerank / guard → vLLM direct (not via the proxy)
```

## The config is generated

`litellm-config.yaml` is generated from `deploy/cortex/catalogue.yaml` — do not edit it by hand:

```sh
cd backend && uv run python -m utinix_server.litellm_config > ../deploy/litellm/litellm-config.yaml
```

`tests/unit/test_litellm_config.py` fails if the committed file drifts.

## The engine switch

`UTINIX_GATEWAY_ENGINE=litellm` (API process env) points the Cortex `reason` server at the proxy
(`UTINIX_LITELLM_PROXY_URL`, default `http://127.0.0.1:4000`). Default `vllm` = direct, unchanged.
Rollback = unset the variable. Any other value fails start-up.

**Follow-ups in Cortex before it works end to end (owner: Cortex/Raju):**
1. The proxy requires a master key; Cortex does not yet send `Authorization: Bearer <key>`.
2. `VLLMCortex.ready()` probes `GET {base}/health` with no auth. On the proxy `/health` returns
   **401** (and means "cached model health", not liveness). Probe `/health/readiness` on the proxy,
   or send the key. Today only `cortex/bench.py` calls `ready()`.

**Linux hosts:** `host.docker.internal` only exists on Docker Desktop; the compose file maps it with
`extra_hosts: host-gateway`, so it also resolves on Spark A. Set `FORGE_REASON_BASE` explicitly if
vLLM is elsewhere.

## Sovereign posture

**Enforced by config (in this directory):**
- `telemetry: false`, `turn_off_message_logging: true`, empty callbacks — verified: prompt text
  never appears in proxy logs.
- `LITELLM_LOCAL_MODEL_COST_MAP=True` — no GitHub cost-map fetch at import.
- `model_list` is the local vLLM only; no external provider keys.
- Port bound to `127.0.0.1` only; `--num_workers 1` (in-memory limits are per worker).
- No `litellm` import in our code (import-linter contract `no-litellm-import`).

**Required before production — NOT yet done:**
- **Egress blocking.** The compose file does not block outbound traffic; the container currently has
  internet access. Block egress at the host/network (or an `internal: true` network that still
  reaches vLLM) so a future LiteLLM release cannot phone home.
- **Image digest pin.** `:main-stable` is a moving tag; pin `@sha256:…` (Bedrock).
- **Proxy bearer key from Cortex** and **Cortex readiness probe** — see the follow-ups below.

## Database: a `litellm` schema inside Vault's Postgres

- **No separate database.** LiteLLM's own tables (spend rows, Admin UI login) live in the
  `litellm` schema of Vault's `utinix` database, owned by the role `utinix_litellm`.
  LiteLLM creates and upgrades them itself (131 tables on 1.115). Nothing else writes to them.
- **Isolation (verified):** the role is not superuser and cannot create databases or roles, and
  it gets `permission denied` on Vault's own schemas (`knowledge`, `conversation`, `identity`,
  `gateway`, `governance`).
- **Content-free (verified):** `store_prompts_in_spend_logs: false`, `disable_error_logs: true`,
  plus `turn_off_message_logging`. A request leaves a spend row (tokens, model, cost) and no
  prompt text anywhere in the schema. Spend rows expire after 180 days (Conduit's retention).
- **Vault DB, unchanged:** the I-1 audit request log is still written by Conduit. LiteLLM's
  spend rows are a cost view, not the audit record.
- **Other services** (console) read spend through LiteLLM's API, never its tables directly
  (they change between LiteLLM releases).

Create the role and schema once per database, as an admin:

```sh
PW=$(openssl rand -hex 24)
psql -v ON_ERROR_STOP=1 -v litellm_password="$PW" -d utinix -f deploy/litellm/vault-schema.sql
# then in deploy/litellm/.env:
# LITELLM_DATABASE_URL=postgresql://utinix_litellm:$PW@<vault-host>:<port>/utinix?schema=litellm
```

Local dev: `cli/utinix chat db` starts Vault's Postgres on 127.0.0.1:15432 (container
`utinix-dev-db`); run the script with `docker exec utinix-dev-db psql -U postgres ...`.

**Admin UI:** http://127.0.0.1:4000/ui, user `admin`, password = `LITELLM_MASTER_KEY`.

## Gates before this is real

1. ADR 0027 accepted (leads).
2. Cortex sends the proxy bearer key (see "engine switch").
   Vault owner agrees to the `litellm` schema + role on Spark.
3. Image pinned by digest.
4. Smoke green against real vLLM in the testing env; live Spark A run.

## Run (local)

```sh
cd deploy/litellm
cp .env.example .env   # gitignored, never commit; fill LITELLM_MASTER_KEY and LITELLM_DATABASE_URL
set -a && . ./.env && set +a
export FORGE_REASON_BASE=http://host.docker.internal:18000/v1   # must end in /v1
docker compose up -d
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" http://127.0.0.1:4000/v1/models   # -> reason
```

## Verified (Task 1, 2026-12-23) — proxy smoke against a recording stub

Image `ghcr.io/berriai/litellm:main-stable`, config as committed (DB-less at the time), `--num_workers 1`.

| Check | Result |
|---|---|
| `/v1/models` lists only `reason` | PASS |
| `chat_template_kwargs.enable_thinking`, `max_tokens` reach vLLM unchanged (reason) | PASS |
| `enable_thinking: true`, `thinking_token_budget`, `response_format` json_schema reach vLLM (draft) | PASS |
| streamed `usage` via proxy == vLLM's exact (42, 7); text identical | PASS |
| prompt content absent from proxy logs (`turn_off_message_logging`) | PASS |
| `/health` does not call the model (`background_health_checks`) | PASS |
| client hangs up mid-stream → proxy aborts the upstream vLLM generation (control: direct, then via proxy) | PASS |
| container healthcheck (python urllib → `/health/readiness`) → `healthy` | PASS |
| concurrency: 40 at once → peak in flight **at vLLM = 32** (per-deployment `max_parallel_requests: 32`) | PASS — extras queue ~4 s, then 429 with no `Retry-After` |
| `general_settings.global_max_parallel_requests` / `max_parallel_requests` | **ignored** by LiteLLM 1.115 (8 of 8 reached vLLM with a limit of 2) — do not use |

Settings that passed: `litellm_settings: {turn_off_message_logging: true, telemetry: false,
success_callback: [], failure_callback: [], callbacks: [], drop_params: true}`; `general_settings: {background_health_checks: true, health_check_interval: 300}`; concurrency cap set
per deployment in `model_list[].litellm_params.max_parallel_requests: 32`. LiteLLM version 1.115.0.
`drop_params: true` did **not** strip the vLLM extensions; no `allowed_openai_params` needed.

**Master key is mandatory.** This LiteLLM version refuses to start without `LITELLM_MASTER_KEY`
(`UnsafeMasterKeyError`). So keyless-P0 is impossible: the key comes from `.env` (gitignored) /
a secret, and **Cortex must send `Authorization: Bearer <key>` to the proxy** — a Cortex change
outside this plan, needed before the engine switch works end to end.

### Run the smoke
```sh
cd backend
uv run uvicorn --app-dir ../deploy/litellm stub_openai_server:app --port 18000 --host 0.0.0.0 &
(cd ../deploy/litellm && set -a && . ./.env && set +a && docker compose up -d)
set -a; . ../deploy/litellm/.env; set +a
uv run python ../deploy/litellm/smoke.py               # 7 checks (incl. keyless call -> 401)
uv run python ../deploy/litellm/smoke.py vault         # spend row in Vault, no prompt text
# restart the stub with SLEEP_S=3, then:       uv run python ../deploy/litellm/smoke.py concurrency
# restart the stub with CHUNK_SLEEP_S=2, then: uv run python ../deploy/litellm/smoke.py disconnect
```

## Status (2026-12-24)

Built and verified locally on branch `feat/conduit-litellm-gateway`; **not pushed**. Unit gate green
(3 pre-existing failures unrelated to this work); `lint-imports` 9/9; smoke 7/7 + disconnect +
concurrency + vault PASS (LiteLLM on the `litellm` schema in Vault's dev Postgres);
container `healthy`. Ready for Cortex/Raju's two follow-ups (bearer key, readiness probe), then
bring-up in the testing env against real vLLM, then the ADR 0027 acceptance gate.
