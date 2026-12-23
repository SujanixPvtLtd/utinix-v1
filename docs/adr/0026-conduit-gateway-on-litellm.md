# 0026. Conduit's gateway engine: adopt LiteLLM

- Status: Proposed
- Date: 2026-12-23
- Owner: Conduit (Dasharatha)
- Reviewers: leads, cortex-forge, weave, shield-proof
- Supersedes: [0012](0012-conduit-in-process-gateway.md)
- Relaxes: [0002](0002-licence-policy.md) and the `litellm` rule in `renovate.json`

## Context

ADR 0012 built Conduit as a bespoke in-process gateway and excluded LiteLLM, because ADR 0002
excluded it after two 2026 supply-chain compromises and because managed gateways break sovereign
mode. That gateway shipped (PR #35) and is live on Spark A.

Leadership has since decided otherwise. In a meeting with the MD and the leads, the company chose
to adopt **LiteLLM** as the product's AI gateway for the foreseeable future (measured in years),
rather than build and maintain our own. The reasoning is to stop carrying bespoke gateway code and
to gain provider/routing flexibility; a bespoke gateway is revisited only once our requirements are
well enough understood to justify it. This ADR records that decision and reverses 0012.

This is a deliberate, leadership-level acceptance of the supply-chain risk that 0002 and 0012 were
avoiding. It is **not** an acceptance of dropping the regulatory controls Conduit enforces
(content-free logging, sovereign no-egress, fail-closed admission, identity from Keystone). Those
are CERT-In / data-residency obligations, not gateway implementation details, so this ADR keeps
them and states exactly how they survive the switch.

## Decision

Conduit adopts **LiteLLM as its generation engine**. Conduit keeps its public `GatewayPort`
(`stream`, `complete`) and its admission responsibilities; LiteLLM replaces the dispatch/routing
layer that today talks to vLLM directly. We implement each Conduit responsibility with LiteLLM's
native feature where one exists, and with a thin Conduit hook/callback where LiteLLM has no
equivalent. Everything beyond `GatewayPort` (Weave, the API, Cortex types) is unchanged.

We explicitly **do not** make LiteLLM's proxy the whole front door with no Conduit layer in front:
that is the "forget the controls" reading, and it drops I-1 and sovereign egress, which we cannot
do for this product. That option is recorded under Alternatives.

### What LiteLLM covers, and what it does not (the migration map)

| Conduit responsibility (from 0012) | LiteLLM native | Gap / how we cover it |
|---|---|---|
| Identity = verified `Caller` from Keystone only (I-2) | none — LiteLLM keys off virtual API keys | thin pre-call hook maps the Keystone principal into LiteLLM metadata; client-supplied identity is never trusted |
| Input limits: 1–64 msgs, ≤200k chars, `max_tokens` vs alias cap + thinking budget, context fit | partial (`max_tokens` pass-through only) | keep Conduit's validation as a pre-call guard; fail closed → 400 |
| Alias → route allow-list (`general` = reason/draft/swift) | model groups / `model_list` | express aliases as LiteLLM model groups; allow-list enforced in the pre-call hook → 403 |
| Per-user **and** per-department token buckets, all-or-nothing reserve | budgets + tpm/rpm per key/team (approximate) | LiteLLM budgets are not an atomic reserve/refund; keep Conduit's bucket as a pre-call hook → 429 / 413 |
| 32-concurrency **shed** (no queue), 429 overloaded | `MaxParallelRequestsHandler` (limits, but **queues**) | custom handler that sheds (429) instead of queuing, to match vLLM `max_num_seqs=32` |
| Circuit breaker per model server, 5-fail / 30 s | router cooldowns + fallbacks (partial) | map router cooldown to breaker semantics → 503 |
| I-1 **content-free** request log (metadata + HMAC, never prompt/PII) | callbacks — **but default logging captures full payloads** | custom logger that emits only `GatewayRequestRecord` fields; default/verbose payload logging disabled. Highest-risk item: verified by test + audit |
| Sovereign: **no off-prem egress** | none — LiteLLM can reach external providers and phone home | `model_list` locked to local vLLM only; telemetry off; egress blocked at the network; package pinned/vendored |
| Tool-call gate allow/ask/deny (#170 / #292) | none | stays a pure Conduit decision function; unaffected by this switch |

The two rows that LiteLLM cannot approximate safely — **content-free logging** and **no egress** —
are the ones that carry regulatory weight, so they stay as Conduit code regardless.

## Consequences

**Positive.** Less bespoke gateway code to own long-term; provider/model flexibility; alignment
with the leadership decision.

**Negative / the standing cost.** We re-admit a dependency banned for two 2026 supply-chain
compromises. This is only acceptable with, and this ADR is conditional on:

- `litellm` pinned by hash and **vendored** (no floating upgrades); `renovate.json` rule changed
  from "never adopt" to "pinned, manual review only"; ADR 0002 updated to match.
- The package and its transitive deps scanned on every bump; a named owner tracks LiteLLM CVEs.
- Default content logging and all outbound telemetry disabled in config, enforced by test.

**Unchanged.** `GatewayPort` and every caller of it. Weave, Cortex, Vault's request-log repo and
`GatewayRequestRecord` do not change — the stored row and the SSE contract stay identical.

## Alternatives

1. **LiteLLM proxy as the entire front door, no Conduit layer.** Rejected: drops I-1 and sovereign
   egress control, which are regulatory, not optional. Kept here only so the trade-off is on record.
2. **Keep the bespoke gateway (0012).** This is what we are reversing, per the leadership decision.

## Switch trigger / what would reverse this

Revisit building our own (the 0012 path) if either holds:

- a further LiteLLM supply-chain incident occurs after adoption; or
- the Conduit shim we must keep to preserve the invariants grows larger than the bespoke gateway it
  replaced — measured as shim LoC vs the retired dispatch LoC.

Reversal is also forced immediately if an audit ever finds request content in a log or any off-prem
egress from the gateway.

## Migration (contracts-first, `GatewayPort` held stable)

0. This ADR accepted; `renovate.json` + ADR 0002 updated; `litellm` pinned, vendored, scanned.
1. LiteLLM stood up inside the API process, sovereign config (local vLLM only, telemetry off).
2. Conduit's admission pipeline re-expressed as LiteLLM pre/post hooks + the content-free custom
   logger, behind the unchanged `GatewayPort`.
3. **Parity gate:** the existing 261 Conduit unit tests are the acceptance suite — identical
   outcomes (401/400/403/429/503, the I-1 log shape) must hold with LiteLLM underneath.
4. Live re-run of the Spark A evidence (happy path, 32-concurrency shed, auth/CSRF fail-closed).
5. Retire the direct-vLLM dispatch once parity is green.
