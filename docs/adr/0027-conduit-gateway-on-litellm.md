# 0027. Conduit's gateway engine: adopt LiteLLM (as a Docker proxy)

- Status: Proposed
- Date: 2026-12-23
- Owner: Conduit (Dasharatha) + Cortex/Forge (Lourdu Raju) — co-owned
- Reviewers: leads, cortex-forge, weave, shield-proof
- Supersedes (on acceptance): [0012](0012-conduit-in-process-gateway.md). Until this is Accepted,
  0012 stays in force and unchanged.
- Relaxes (on acceptance): [0002](0002-licence-policy.md) and the `litellm` rule in
  `renovate.json`; also the LiteLLM exclusions in plans 01, 02 and 03 (see "Plans overridden").

## Context

ADR 0012 built a bespoke in-process gateway and excluded LiteLLM — ADR 0002 excluded it after two
2026 supply-chain compromises, and managed gateways break sovereign mode. That gateway shipped
(PR #35) and is live on Spark A.

Leadership has since decided to adopt **LiteLLM** as the product's AI gateway engine for Conduit.

> **Decision record.** Decided at a leadership meeting on **23 Dec 2026**, held **offline (in
> person)**; attendees: the **MD, leads and the ML team**. No written minutes (offline). This ADR
> is the written form of that decision. The *direction* is decided; this document stays
> **Proposed** until leads sign off here, per ADR process.

This is a leadership-level acceptance of the supply-chain risk 0002/0012 avoided. It is **not** an
acceptance of dropping the controls Conduit enforces (I-1 content-free logging, sovereign no-egress,
fail-closed admission, Keystone identity) — those are CERT-In / data-residency obligations and are
kept.

## Decision: LiteLLM runs as its official Docker image (a proxy), not as a code import

LiteLLM is deployed as its **official container** (`ghcr.io/berriai/litellm`, digest-pinned), run as
a **proxy**, using the same container machinery as every other service (ADR 0015 fleet console,
ADR 0003 local-then-k3s). **We do not `import litellm` anywhere in our code.**

```text
Weave → CONDUIT (policy brain) → Cortex OpenAI-compatible client → LiteLLM proxy (Docker) → vLLM
                                              Conduit writes 1 content-free row → Vault (I-1)
```

**Why the proxy and not an in-process import.** Both were considered. The proxy is chosen because it
keeps the banned package **entirely out of our codebase** — it runs in an isolated,
network-restricted container, never imported into our Python. That is the strongest supply-chain
posture (the exact risk 0002 cared about) and it deploys like any other service. Our backend only
makes a normal OpenAI-style HTTP call to it (through Cortex, the layer permitted to use `httpx`).

## What the proxy does, and what stays in Conduit

The proxy does **only** what LiteLLM has a real, ready feature for; everything else — anything with
no LiteLLM feature, or a regulatory rule — **stays in Conduit, unchanged**.

| Gateway job | Where it runs | Why |
|---|---|---|
| Call the model (dispatch to vLLM) | **LiteLLM proxy** | core LiteLLM feature |
| Concurrency cap (32, shed over) | **LiteLLM proxy** (`max_parallel_requests`) | ready feature; Conduit's own permit kept as a backstop until the proxy is proven, then retired |
| Turn off content logging / telemetry | **LiteLLM proxy** (config) | ready flags |
| Identity = verified Keystone `Caller` (I-2) | **Conduit** | LiteLLM has no concept of our session identity |
| Input limits (≤64 msgs, ≤200k chars, context fit) | **Conduit** | no LiteLLM setting exists |
| Per-user + per-dept **atomic** token buckets | **Conduit** | LiteLLM rate limits are per-key, post-hoc, approximate — not our reserve/refund |
| Route allow-list / tool-call gate (#170) | **Conduit** | no LiteLLM feature |
| I-1 content-free audit row → Vault | **Conduit** | our schema, our DB; single source of truth |

Forcing the Conduit rows into LiteLLM would mean re-writing Conduit's (tested, compliant) logic as
LiteLLM hooks for no behavioural gain — explicitly not done.

## Databases — DB-less

The proxy runs **without a database.** LiteLLM needs one only for its own keys / budgets / spend,
which we do not use (Conduit owns identity, limits, buckets and the audit log). So there is **one
database: Vault**, holding the I-1 audit log, written by Conduit.

**Future:** if LiteLLM's own budgets/keys are ever wanted, add a `litellm` **schema inside Vault's
Postgres** (restricted role, content-free) and set `LITELLM_DATABASE_URL` — never a separate DB
server. That needs Indra (Vault) + leads sign-off (ADR 0013). Not now.

## Sovereign posture — the proxy config, enforced by a smoke test

Set in `deploy/litellm/` (config + container env):

1. `telemetry: false` — no usage beacons.
2. `LITELLM_LOCAL_MODEL_COST_MAP=True` — no GitHub cost-map fetch at import.
3. `turn_off_message_logging: true`, empty callbacks — no prompt/response ever stored.
4. `model_list` is local vLLM only; no provider keys; egress blocked at the network; bound to LAN.

A deploy smoke test asserts the proxy exposes only the local models and that no content leaves the
box (I-1, sovereign mode).

## Licence (ADR 0002 rule 5)

The image is **MIT**, except its `enterprise/` subtree (commercial). We run the MIT image, pinned by
digest, and **never import `litellm` in our code at all** — enforced by an import-linter `forbidden`
contract: **no layer imports `litellm`** (it is containerised). That takes the suite from 8 to **9**.

## Plans overridden

Per AGENTS.md a plan change needs an ADR; this overrides:

- **Plan 01 (production plan):** p.6 — the layer table's Conduit row ("Thin in-house gateway") and
  the note below it ("Thin gateway over LiteLLM for Conduit…", the supply-chain / CVE paragraph);
  p.21 — the risk-register row "Gateway or third-party supply-chain" ("No LiteLLM. Digest pins…").
- **Plan 02 (layer tool options):** p.4 — the Conduit row of the layer summary table; pp.24–25 — the
  LiteLLM v1.113.0 entry and the open question "If LiteLLM is reconsidered…".
- **Plan 03 (implementation plan):** §3.1 "The thirteen platform layers", p.8 — the Conduit row
  ("In-process gateway — LiteLLM is excluded").

## Consequences

**Positive.** The banned package **never enters our Python** — it lives only in a sandboxed,
digest-pinned, egress-blocked container, which is a stronger supply-chain stance than importing it.
Deploys with the existing container tooling. Provider flexibility via a standard OpenAI endpoint.

**The standing cost.** We run a container built from a dependency banned for two 2026 supply-chain
compromises. Conditional on: image **digest-pinned** (no floating tags), **scanned** on every bump,
a **named CVE owner**, **no `litellm` import** in our code (contract above), the four sovereign
settings, and egress blocked at the network.

**Unchanged:** `GatewayPort`, `ChatModelPort`, Weave, Vault's request-log repo and
`GatewayRequestRecord`. The stored audit row and the SSE contract stay identical.

## Alternatives

1. **In-process SDK import** (`import litellm` in Cortex). Rejected: puts the banned package inside
   our codebase; the container keeps it out.
2. **LiteLLM proxy as the whole front door, no Conduit.** Rejected: drops I-1 and sovereign egress
   (regulatory), and re-implements Conduit's policy as proxy hooks for no gain.
3. **Keep the bespoke gateway (0012).** What we reverse, per the leadership decision.

## Switch trigger / what reverses this

Revisit 0012 if a further LiteLLM supply-chain incident occurs after adoption, or if operating the
proxy (its config, image upkeep, the extra hop) costs more than the bespoke dispatch it replaced.
Reversal is forced immediately if an audit finds request content in a log or any off-prem egress.

## Migration (`GatewayPort` and `ChatModelPort` held stable)

0. This ADR Accepted; `renovate.json` + ADR 0002 + plans updated; image digest-pinned and scanned.
1. Stand up the LiteLLM proxy container from `deploy/litellm/` (sovereign config, DB-less) in the
   testing env, beside the vLLM servers.
2. Point Cortex's chat dispatch at the proxy's OpenAI endpoint (a base-URL/engine switch,
   `UTINIX_GATEWAY_ENGINE=litellm|vllm`, default `vllm` for instant rollback). Conduit unchanged.
3. Add the `no-layer-imports-litellm` import-linter contract (8 → 9).
4. **Parity gate — two parts.** (a) Conduit's **265** unit tests (fake models) prove admission is
   unaffected and must stay green. (b) A proxy **integration/smoke test** (local, stream, 429,
   timeout, content-free) proves the proxy path matches `VLLMCortex` behaviour.
5. Live Spark A re-run (happy path, 32-concurrency shed, auth/CSRF); then retire Conduit's redundant
   concurrency permit once the proxy's cap is proven.
