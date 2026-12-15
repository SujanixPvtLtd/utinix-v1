# 0012. Conduit as an in-process module (no LiteLLM)

- Status: Proposed
- Date: 2026-12-15
- Owner: Conduit (Dasharatha)
- Reviewers: @SujanixPvtLtd/conduit, @SujanixPvtLtd/weave, @SujanixPvtLtd/cortex, @SujanixPvtLtd/keystone, @SujanixPvtLtd/vault

## Context

Utinix needs a single gateway for every model call: identity/quota enforcement, model-alias routing,
request metadata logging, and policy checks. The previous attempt had no concurrency story and used
Ollama without gateway controls (plan 01). Plan 01/03 select a thin gateway over local vLLM
OpenAI-compatible endpoints for P0.

LiteLLM has the richest OSS gateway feature set, but plan 01 excludes it: it shipped a
credential-stealing release in 2026 (supply-chain compromise), carries CVEs listed in CISA KEV, and
gates SSO/audit features behind an enterprise license. Conduit fronts only local vLLM endpoints, so
the required P0 surface is small (auth/identity checks, allow-list, quotas/budgets, request log,
aliasing) and is better owned as audited code in our monorepo.

P0 scope is narrow (AD-GW-02/10/11): one general route (read-only), request metadata log (no
content), gateway policies (sovereign mode locked on, retention 180 d fixed), model allow-list,
per-user token buckets, global cap of 32 concurrent generations, and `429` + `retry_after_s` on
overload.

## Decision

Conduit is an **in-process Python module** (`utinix.conduit`) inside the Utinix API, not a separate
service and not LiteLLM. It is the only path for model calls.

- **Boundary:** Weave/other callers invoke `GatewayPort.stream(...)`; Conduit applies identity,
  quota, concurrency, and policy checks, resolves an allowed model alias, and calls Cortex through
  `ChatModelPort`. Direct model-server calls from other modules are forbidden (import-linter/module
  boundaries enforce this).
- **Model routing:** Only explicitly registered aliases and approved provider configs are allowed.
  Arbitrary/user-controlled provider URLs are prohibited. Unknown/disabled aliases are rejected.
- **Fail-closed policy/identity behavior:**
  - Missing or invalid `Principal` (from Keystone, trusted server-side identity only) => reject the
    request (no anonymous/model dispatch).
  - Missing/invalid department/auth scope needed for an allow/limit decision => reject.
  - Gateway policy lookup/evaluation failure (e.g., `policy.get("gateway.*", scope)` unavailable,
    timeout, invalid response) => **fail closed**: deny the gated action/request using the safe
    default (no permissive fallback). Sovereign-mode routing must not fall back to a non-approved
    provider.
  - Admin/read-only policy config remains explicit and auditable; P0 fixed policies are not bypassed
    by runtime policy-service errors.
- **Reliability controls (P0):** atomic token-bucket updates; explicit token reservation/reconcile
  semantics in the gateway spec; 32-generation concurrency cap (deployment scope defined in spec);
  permits released on success/failure/timeout/cancellation; overload returns `429` with
  `retry_after_s` (no unbounded queue). Client disconnect propagates cancellation where supported.
- **Logging/privacy (I-1):** request log stores metadata only (model, alias, tokens, latency,
  outcome, HMAC-pseudonymized user id) — never prompts/completions/attachments/credentials/auth
  headers. Errors/traces are sanitized (no content). HMAC secrets are managed securely and rotatable.
- **Supply chain:** No LiteLLM dependency. Gateway code is in-repo, reviewed, and covered by normal
  CI/licence checks (ADR 0002).

## Alternatives considered

| Option | Why not (P0) |
|---|---|
| LiteLLM as gateway | Excluded by policy/risk: 2026 supply-chain compromise, CISA KEV CVEs, SSO/audit gated by enterprise license; larger attack surface than needed for local-vLLM-only P0. |
| Separate gateway service/process | Extra deployable/network hop on one GB10; more auth/config/failure modes; not needed for P0 scale. Revisit only with a clear scaling/runtime trigger. |
| Agent Router now | Good vendor-neutral candidate (Apache 2.0, token rate limits, OTel GenAI tracing), but adds another moving part and advisory review burden before P0. Keep as switch target. |
| Direct model calls from Weave/Cortex callers | Bypasses quotas, policy, audit, and privacy controls; violates "single front door" and module boundaries. |

## Switch trigger

Revisit this decision and start an Agent Router migration ADR when any of these are true:

- More than **3 model providers** are required, or more than **20 gateway routes** are required.
- A gateway capability requires an independent runtime/scaling boundary that the in-process module
  cannot safely provide (see ADR 0001).
- Conduit code/operational burden exceeds the "small audited gateway" goal (e.g., repeated gateway
  incidents or feature scope beyond alias/quota/policy/logging).

Agent Router (Envoy AI Gateway / Agent Router line) is the preferred vendor-neutral replacement
candidate for the Kubernetes phase; adopt only after reviewing current advisories/CVEs and confirming
required features (token/rate limits, OTel GenAI tracing, JWT/auth integration, auditability) on our
supported deployment targets.

## Consequences

**Easier**
- Small, auditable attack surface; no LiteLLM supply-chain/license exposure.
- Single place to enforce I-1 logging, quotas, allow-list, and fail-closed policy behavior.
- Simple local dev/test with fake ports; no extra service to run for P0.

**Harder**
- We own gateway correctness (atomic quotas, cancellation/timeout, retries, reconciliation, log
  schema, admin APIs).
- Some advanced gateway features (multi-provider routing/federation) will require deliberate design
  rather than dropping in an external product.

**Must verify**
- Every model call in the answer path goes through Conduit (import-linter/architecture tests).
- Request logs contain metadata only (no content/secrets/auth headers); HMAC user id is pseudonymized.
- Policy-service/identity failures are fail-closed (unit/integration tests).
- 32-stream cap sheds overload with `429 + retry_after_s`; permits release on all terminal paths.
- Load-shed test at 48 concurrent: excess requests get 429, `MemAvailable` stays >= 30 GiB (per plan).
- Before any Agent Router adoption: advisory/CVE review and feature/ops fit recorded in a follow-up ADR.
