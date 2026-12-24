# LiteLLM proxy (Conduit gateway engine) — DRAFT

Draft deployment for **ADR 0027** (adopt LiteLLM as Conduit's gateway engine). **Not live**; it
ships only after the ADR is accepted and the gates below clear. Owner of this infra: Bedrock/Forge;
drafted here by Conduit (Dasharatha) alongside the ADR.

## What this is

A LiteLLM **proxy** container that does two jobs only: **dispatch** to the local vLLM, and the
**32-concurrency cap**. Everything else — identity, input limits, atomic token buckets, route
allow-list, the I-1 content-free audit log — **stays in Conduit**, which sits in front of this.

```text
Weave → Conduit (policy) → Cortex client → [this proxy] → vLLM (Qwen)
                                   Conduit writes the audit row → Vault (I-1)
```

## Sovereign posture (enforced here)

- `telemetry: false`, `turn_off_message_logging: true` — no beacons, no prompt/response storage.
- `LITELLM_LOCAL_MODEL_COST_MAP=True` — no GitHub cost-map fetch at import.
- `model_list` is local vLLM only; no external provider keys; egress blocked at the network.
- Bind to the LAN/localhost only; image digest-pinned; no `litellm.enterprise`.

## Databases — DB-less now

- **This proxy: no database.** We don't use LiteLLM's keys / budgets / spend tracking (Conduit does
  identity, limits, token buckets and the audit log), so the proxy runs stateless. One DB only.
- **Vault DB:** the I-1 audit request log — unchanged, the single compliance source of truth,
  written by Conduit.
- **Future:** if we ever want LiteLLM's own budgets/keys, add a `litellm` **schema inside Vault's
  Postgres** (restricted role, content-free), set `LITELLM_DATABASE_URL` then — never a separate DB
  server. Needs Indra (Vault) + leads sign-off (ADR 0013).

## Gates before this is real

1. ADR 0027 accepted (leads).
2. Vault/Indra sign-off on the proxy DB.
3. Image pinned by digest; the two import-linter contracts in the engine PR.
4. I-1 + no-egress re-proven by test, then a live Spark A run.

## Run (local draft only)

```sh
export FORGE_REASON_BASE=http://host.docker.internal:18000
export LITELLM_DATABASE_URL=postgresql://...   # local, own schema
export LITELLM_MASTER_KEY=...                   # local secret, never committed
docker compose -f deploy/litellm/docker-compose.yaml up
# then: curl http://127.0.0.1:4000/v1/models   (should list reason/draft/swift)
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
