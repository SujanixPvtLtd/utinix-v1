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
