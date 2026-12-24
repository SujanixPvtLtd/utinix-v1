# LiteLLM proxy (Conduit gateway engine) — DRAFT

Draft deployment for **ADR 0027** (adopt LiteLLM as Conduit's gateway engine). **Not live**; it
ships only after the ADR is accepted and the gates below clear. Owner of this infra: Bedrock/Forge;
drafted here by Conduit (Dasharatha) alongside the ADR.

## What this is

A LiteLLM **proxy** container (official image, never imported into our Python) that **dispatches**
to the local vLLM. Everything else — identity, input limits, atomic token buckets, the
**authoritative 32-concurrency permit**, route allow-list, the I-1 content-free audit log — **stays
in Conduit**, which sits in front of this. The proxy's `global_max_parallel_requests: 32` is a
backstop only (and was verified *not* to shed in DB-less mode — see below).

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

**Blocker before it works end to end:** the proxy requires a master key, and Cortex does not yet
send `Authorization: Bearer <key>`. That is a small Cortex change (owner: Cortex/Raju).

## Sovereign posture (enforced here)

- `telemetry: false`, `turn_off_message_logging: true` — no beacons, no prompt/response storage.
- `LITELLM_LOCAL_MODEL_COST_MAP=True` — no GitHub cost-map fetch at import.
- `model_list` is local vLLM only; no external provider keys; egress blocked at the network.
- Bound to localhost/LAN only; image digest-pinned (TODO, Bedrock); no `litellm` import anywhere
  (import-linter contract `no-litellm-import`).
- `--num_workers 1` (in-memory limits are per worker).

## Databases — DB-less now

- **This proxy: no database.** We don't use LiteLLM's keys / budgets / spend tracking, so it runs
  stateless. One DB only.
- **Vault DB:** the I-1 audit request log — unchanged, written by Conduit.
- **Future:** if LiteLLM's own budgets/keys are ever wanted, add a `litellm` **schema inside Vault's
  Postgres** (restricted role, content-free) and set `LITELLM_DATABASE_URL` then — never a separate
  DB server. Needs Indra (Vault) + leads sign-off (ADR 0013).

## Gates before this is real

1. ADR 0027 accepted (leads).
2. Cortex sends the proxy bearer key (see "engine switch").
3. Image pinned by digest.
4. Smoke green against real vLLM in the testing env; live Spark A run.

## Run (local)

```sh
cd deploy/litellm
echo "LITELLM_MASTER_KEY=sk-$(openssl rand -hex 32)" > .env   # gitignored, never commit
set -a && . ./.env && set +a
export FORGE_REASON_BASE=http://host.docker.internal:18000/v1   # must end in /v1
docker compose up -d
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" http://127.0.0.1:4000/v1/models   # -> reason
```

## Verified (Task 1, 2026-12-23) — proxy smoke against a recording stub

Image `ghcr.io/berriai/litellm:main-stable`, config as committed, DB-less, `--num_workers 1`.

| Check | Result |
|---|---|
| `/v1/models` lists only `reason` | PASS |
| `chat_template_kwargs.enable_thinking`, `max_tokens` reach vLLM unchanged (reason) | PASS |
| `enable_thinking: true`, `thinking_token_budget`, `response_format` json_schema reach vLLM (draft) | PASS |
| streamed `usage` via proxy == vLLM's exact (42, 7); text identical | PASS |
| prompt content absent from proxy logs (`turn_off_message_logging`) | PASS |
| `/health` does not call the model (`background_health_checks`) | PASS |
| concurrency: 40 parallel with `global_max_parallel_requests: 32` | **no 429** — proxy forwards all; not a gate (Conduit's permit sheds first) |

Settings that passed: `litellm_settings: {turn_off_message_logging: true, telemetry: false,
success_callback: [], failure_callback: [], callbacks: [], drop_params: true}`; `general_settings:
{global_max_parallel_requests: 32, background_health_checks: true, health_check_interval: 300}`.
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
uv run python ../deploy/litellm/smoke.py               # 6 checks
SLEEP_S=3 (restart stub) ; uv run python ../deploy/litellm/smoke.py concurrency
```
