# Conduit (`backend/src/utinix/conduit`)

Owner: **Dasharatha** · Team: `@SujanixPvtLtd/conduit`

The in-process AI gateway: the single front door every model call passes through. It checks who is
calling, applies quotas and budgets, routes to the right model alias, and logs request metadata. It
is a module inside the API, not a separate service, and it replaces LiteLLM, which is excluded
(two 2026 supply-chain compromises; see ADR 0002 and plan 01 "Conduit").

## Where you work

- `conduit/`: routes, model allow-list, per-user token buckets (and per-department limits when in
  scope), concurrency cap, request log, gateway policies.
- Never: call model servers yourself (Cortex owns the client), or log raw prompts/content (I-1).

## Ports

| Direction | Port | Counterpart |
|---|---|---|
| consumes | `Principal` from `keystone.current_user()` (trusted server-side identity) | Keystone (Rajesh) |
| consumes | `ChatModelPort` per alias | Cortex (Lourdu Raju) |
| consumes | `policy.get("gateway.*", scope)` | Policy (Kartick) |
| offers | `GatewayPort.stream(principal, alias, messages, ...)` with limits applied | Weave (Madhan) |
| writes via | Vault `GatewayRequestRepository` (metadata only, HMAC user id) | Vault (Indra) |

## P0 scope

- **AD-GW-02** Routes (one general route, read-only in the console)
- **AD-GW-10** Request log: model, alias, tokens, latency, outcome, HMAC user id — never content
- **AD-GW-11** Gateway policies: sovereign mode locked on, retention 180 d fixed
- Model allow-list; per-user token buckets; global cap of 32 concurrent generations (deployment
  scope defined in spec)
- Overload returns **429** with `retry_after_s` so the UI shows "busy, retry in N s" instead of
  unbounded queuing / OOM risk

## Security and reliability requirements

### Authentication and authorization
- Every request uses an authenticated `Principal` from Keystone.
- Department identity and auth scope come only from trusted server-side identity data (never request
  body/query).
- Missing or invalid identity fails closed.
- Model alias access is authorized before dispatch.

### Model routing
- Only explicitly registered model aliases and approved provider configs are allowed.
- Arbitrary provider URLs and user-controlled model endpoints are prohibited.
- Unknown or disabled aliases are rejected.

### Quota and concurrency enforcement
- Token-bucket updates are atomic under concurrent requests.
- Token reservation and actual-usage reconciliation are defined in the gateway spec.
- The 32-generation concurrency limit has an explicit deployment scope (defined in spec).
- Concurrency permits are released on success, failure, timeout, and cancellation.
- Requests over capacity are rejected (429 + `retry_after_s`), never queued without bound.

### Logging and privacy
- Prompts, completions, attachments, credentials, and authorization headers never enter gateway logs.
- Exceptions and tracing attributes are sanitized (I-1 / no content).
- User identifiers in logs are HMAC-pseudonymized (not name/email/token/raw id).
- HMAC secrets are securely managed; rotation is supported.
- Request logs have restricted administrative access.

### Streaming and failure handling
- Client disconnect triggers cancellation propagation where supported.
- Connection, first-token, and generation timeouts are defined.
- Partial generation failures follow the agreed SSE `error` contract.
- Retries must not cause duplicate billing or double token consumption.

### Gateway policies
- Sovereign mode is enforced at routing and provider-selection boundaries.
- Policy-service failures follow an explicit fail-closed strategy (defined in ADR/spec).
- The 180-day retention requirement is enforced by actual deletion/retention policy.

### Administrative security
- Gateway admin endpoints require appropriate admin authorization.
- P0 route and fixed policy configuration remain read-only.
- Administrative access is auditable.
- Log queries support pagination and bounded result sizes.

## P0 build order

| Day | Build |
|---|---|
| 2–3 | `conduit/ports.py` + fake; allow-list and alias routing against the Cortex fake |
| 4–5 | Token buckets and 32-stream semaphore; 429 + `error` SSE event shape with Madhan |
| 6–7 | Request log rows via Vault; admin endpoints for routes, log, policies with Joel |
| 9 | Load-shed test at 48 concurrent: excess requests get 429, MemAvailable stays ≥ 30 GiB |

## Done for P0

Every model call in the answer path goes through Conduit (import-linter keeps it that way); the
request log contains metadata only (no content/secrets, HMAC user id); limits/cancel/timeout paths
release permits; and the load-shed test passes.

## First tasks

1. ADR 0012: Conduit as an in-process module; fail-closed policy behavior; Agent Router switch
   trigger (>3 providers or >20 routes).
2. Spec `GatewayPort` with Madhan and Lourdu Raju (including timeout/cancel/retry and
   token reservation/reconciliation semantics).
3. Contract PR for `/admin/v1/gateway/*` with Joel (admin authz, read-only P0 config, paginated log).
