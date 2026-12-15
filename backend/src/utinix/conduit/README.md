# Conduit (`backend/src/utinix/conduit`)

Owner: **Dasharatha** · Team: `@SujanixPvtLtd/conduit`

The in-process AI gateway: the single front door every model call passes through. It checks who is
calling, applies quotas and budgets, routes to the right model alias, and logs the request. It is a
module inside the API, not a separate service, and it replaces LiteLLM, which is excluded
(two 2026 supply-chain compromises; see ADR 0002 and plan 01 "Conduit").

## Where you work

- `conduit/`: routes, model allow-list, per-user and per-department token buckets, concurrency cap,
  request log, gateway policies.
- Never: call model servers yourself (Cortex owns the client), read raw prompts into logs (I-1).

## Ports

| Direction | Port | Counterpart |
|---|---|---|
| consumes | `Principal` from `keystone.current_user()` | Keystone (Rajesh) |
| consumes | `ChatModelPort` per alias | Cortex (Lourdu Raju) |
| consumes | `policy.get("gateway.*", scope)` | Policy (Kartick) |
| offers | `GatewayPort.stream(principal, alias, messages, ...)` with limits applied | Weave (Madhan) |
| writes via | Vault `GatewayRequestRepository` (metadata only, HMAC user) | Vault (Indra) |

## P0 scope

- **AD-GW-02** Routes (one general route, read-only in the console)
- **AD-GW-10** Request log: model, alias, tokens, latency, outcome, HMAC user — never content
- **AD-GW-11** Gateway policies: sovereign mode locked on, retention 180 d fixed
- Model allow-list; per-user token buckets; global cap of 32 concurrent generations
- Overload returns **429** with `retry_after_s` so the UI shows "busy, retry in N s" instead of queuing into OOM

## P0 build order

| Day | Build |
|---|---|
| 2–3 | `conduit/ports.py` + fake; allow-list and alias routing against the Cortex fake |
| 4–5 | Token buckets and the 32-stream semaphore; 429 + `error` SSE event shape with Madhan |
| 6–7 | Request log rows via Vault; admin endpoints for routes, log, policies with Joel |
| 9 | Load-shed test at 48 concurrent: excess requests get 429, MemAvailable stays ≥ 30 GiB |

## Done for P0

Every model call in the answer path goes through Conduit (import-linter keeps it that way); the request
log shows no content; the load-shed test passes.

## First tasks

1. ADR 0012: Conduit as an in-process module, the switch trigger for Agent Router (>3 providers or >20 routes).
2. Spec `GatewayPort` with Madhan and Lourdu Raju.
3. Contract PR for `/admin/v1/gateway/*` with Joel.
