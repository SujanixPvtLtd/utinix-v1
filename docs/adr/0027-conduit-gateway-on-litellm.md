# 0027. Conduit's gateway engine: adopt LiteLLM

- Status: Proposed
- Date: 2026-12-23
- Owner: Conduit (Dasharatha) + Cortex/Forge (Lourdu Raju) — co-owned (see "Which layer" below)
- Reviewers: leads, cortex-forge, weave, shield-proof
- Supersedes (on acceptance): [0012](0012-conduit-in-process-gateway.md). Until this is Accepted,
  0012 stays in force and unchanged.
- Relaxes (on acceptance): [0002](0002-licence-policy.md) and the `litellm` rule in
  `renovate.json`; also the LiteLLM exclusions in plans 01, 02 and 03 (see "Plans overridden").

## Context

ADR 0012 built a bespoke in-process gateway and excluded LiteLLM — because ADR 0002 excluded it
after two 2026 supply-chain compromises, and managed gateways break sovereign mode. That gateway
shipped (PR #35) and is live on Spark A.

Leadership has since decided to adopt **LiteLLM** as the product's AI gateway engine for the
foreseeable future, rather than keep maintaining our own, to stop carrying bespoke dispatch code
and gain provider flexibility.

> **Decision record.** Decided at a leadership meeting on **23 Dec 2026**, held **offline (in
> person)**; attendees: the **MD, leads and the ML team**. No written minutes (offline). This ADR
> is the written form of that decision. The *direction* is decided; this ADR document stays
> **Proposed** until leads sign off on it here (review is open), per ADR process.

This is a deliberate, leadership-level acceptance of the supply-chain risk 0002/0012 were avoiding.
It is **not** an acceptance of dropping the regulatory controls Conduit enforces (I-1 content-free
logging, sovereign no-egress, fail-closed admission, Keystone identity). Those are CERT-In /
data-residency obligations, so this ADR keeps them and says exactly how they survive.

## Which layer changes — and which does not

Conduit does **not** talk to vLLM. It calls Cortex through `cortex.ports`
(`backend/src/utinix/conduit/api.py`), and the import-linter contract `httpx-only-cortex-relay`
forbids Conduit (and every layer but Cortex and Relay) from importing `httpx`. LiteLLM is an HTTP
client (it pulls `httpx`, `openai`, `aiohttp`), so:

- **LiteLLM replaces Cortex's vLLM client** (`cortex/client.py`, the chat path), as a drop-in
  `ChatModelPort`. It lives in the **Cortex** layer, the only place its HTTP stack is allowed.
  Hence **Cortex/Forge co-owns this ADR.**
- **Conduit does not change.** The admission pipeline, token buckets, concurrency shedding, the
  circuit breaker, the I-1 request log and `GatewayPort` are untouched; Conduit keeps calling
  `ChatModelPort`. Verified: `lint-imports` keeps all 8 contracts today with the LiteLLM engine in
  Cortex; it would **break** `httpx-only-cortex-relay` if placed in Conduit. The engine PR adds two
  more (below), for **10** total.

So "our own thin gateway" is not being torn out — only the model-dispatch client underneath it is.

## In-process, not the proxy — what that actually gives us

LiteLLM runs **in the API process as the SDK/Router**, never as the LiteLLM proxy server. This is
decisive for the capability map: virtual keys, team budgets, `MaxParallelRequestsHandler` and
`async_pre_call_hook` exist **only in the proxy** and are **not available** in-process. So almost
every gateway responsibility stays Conduit code; LiteLLM supplies only an OpenAI-compatible HTTP
client to local vLLM (plus optional Router cooldowns/fallbacks).

| Conduit responsibility (0012) | In-process LiteLLM gives | Who owns it after this ADR |
|---|---|---|
| Identity = verified Keystone `Caller` (I-2) | nothing | Conduit (unchanged) |
| Input limits (msgs, chars, max_tokens vs cap/thinking budget, context fit) | nothing | Conduit (unchanged) |
| Alias → route allow-list (`general`) | nothing | Conduit (unchanged) |
| Per-user + per-department token buckets, atomic reserve | nothing (proxy-only budgets don't apply) | Conduit (unchanged) |
| 32-concurrency shed, no queue, 429 | nothing (`MaxParallelRequestsHandler` is proxy-only) | Conduit (unchanged) |
| Circuit breaker per model server | Router cooldowns/fallbacks (optional, partial) | Conduit keeps its breaker |
| I-1 content-free request log | nothing | Conduit (unchanged) |
| Sovereign no-egress | nothing — must be configured off (below) | Cortex engine config |
| OpenAI-compatible HTTP call to local vLLM (stream, usage, deadlines, error mapping) | **this** | Cortex engine (new) |
| Tool-call gate allow/ask/deny (#170/#292) | nothing | Conduit (unchanged) |

**Benefit, quantified (switch-trigger baseline).** The only bespoke code retired is the chat
dispatch in `cortex/client.py` — on the order of **~180 LoC** (the `stream`/`complete`/`_chat_body`
path and its stream parser; embeddings and reranking stay on `VLLMCortex`). The gain is provider
flexibility, **not** a large reduction in bespoke code — the admission logic that is most of
Conduit remains.

## Sovereign posture — named settings and the test that enforces them

LiteLLM reaches off-box in three ways; all are turned off and pinned by a test (sovereign mode,
I-11):

1. **Usage telemetry** → `litellm.telemetry = False`.
2. **Model-cost map fetched from GitHub at import** → env `LITELLM_LOCAL_MODEL_COST_MAP=True`.
3. **Content in callbacks/logs** → `litellm.turn_off_message_logging = True`, empty
   `success_callback` / `failure_callback` / `callbacks`.

The engine is addressed as `openai/<model>` with `api_base` pointed at the catalogue's **local
vLLM** only, so it can reach no external provider. A unit test
(`test_sovereign_config_disables_telemetry_and_message_logging`, extended to assert the cost-map
env) fails if any of these regress.

## Licence (ADR 0002 rule 5)

LiteLLM is **MIT**, except its `enterprise/` subtree, which is under a commercial licence. We commit
to the **MIT parts only, with no import of `litellm.enterprise`** (enforceable by an import-linter
`forbidden` rule). Primary runtime transitive deps: `openai`, `httpx`, `aiohttp`, `pydantic`,
`tiktoken`, `tokenizers`, `jsonschema`, `python-dotenv`, `click`, `importlib-metadata` — the
complete, exact set is hash-pinned in `backend/uv.lock`.

## Plans overridden

LiteLLM is excluded not only by 0002/0012 but by the plans; per AGENTS.md a plan change needs an
ADR, so this one overrides the following sections:

- **Plan 01 (production plan):** p.6 — the layer table's Conduit row ("Thin in-house gateway") and
  the note below it ("Thin gateway over LiteLLM for Conduit…", the supply-chain / CVE paragraph);
  and p.21 — the risk-register row "Gateway or third-party supply-chain" (mitigation "No LiteLLM.
  Digest pins. Signed…").
- **Plan 02 (layer tool options):** p.4 — the Conduit row of the layer summary table; and
  pp.24–25 — the LiteLLM v1.113.0 tool entry and the open question "If LiteLLM is reconsidered…".
- **Plan 03 (implementation plan):** §3.1 "The thirteen platform layers", p.8 — the Conduit row
  ("In-process gateway — LiteLLM is excluded").

## Consequences / the standing cost

We re-admit a dependency banned for two 2026 supply-chain compromises. Acceptable only with, and
this ADR is conditional on: `litellm` hash-pinned (already, via `uv.lock`), scanned on every bump, a
named CVE owner, no `enterprise` import, and the three sovereign settings above enforced by test.

**Unchanged:** `GatewayPort`, Weave, Vault's request-log repo and `GatewayRequestRecord` — the
stored row and the SSE contract stay identical.

## Alternatives

1. **LiteLLM proxy as the whole front door.** Rejected: drops I-1 and sovereign egress (regulatory),
   and can't satisfy the import wall from Conduit. On record only.
2. **Keep the bespoke gateway (0012).** What we reverse, per the leadership decision.

## Switch trigger / what reverses this

Revisit 0012 if: a further LiteLLM supply-chain incident occurs after adoption; or the Conduit code
kept to preserve the invariants plus the Cortex engine together exceed the ~180 LoC retired (i.e.
the switch cost us more code than it saved). Reversal is forced immediately if an audit finds
request content in a log or any off-prem egress.

## Migration (contracts-first, `GatewayPort` and `ChatModelPort` held stable)

0. This ADR Accepted; `renovate.json` + ADR 0002 + plans updated; `litellm` pinned, scanned.
1. LiteLLM in-process (SDK/Router) as a `ChatModelPort` in **Cortex**, sovereign config on. The
   **same PR adds two import-linter contracts** (turning the layer + licence commitments into CI
   failures, not review discipline), taking the suite from 8 to **10**:
   - `litellm-only-cortex` — only `utinix.cortex` may import `litellm` (same shape as
     `httpx-only-cortex-relay`);
   - a `forbidden` contract on `litellm.enterprise` for every layer (keeps us on the MIT subtree,
     never the commercial `enterprise/` code).
2. Conduit unchanged.
3. **Parity gate — two parts.** (a) Conduit's **265** unit tests run against *fake* models, so they
   prove admission is unaffected and must stay green — but they do **not** exercise LiteLLM. (b) New
   **integration tests** drive the LiteLLM engine against a local OpenAI-compatible stub server
   (stream, usage, 429/503, timeout, mid-stream cut) to prove engine parity with `VLLMCortex`.
4. Live Spark A re-run (happy path, 32-concurrency shed, auth/CSRF) end to end.
5. Retire the ~180 LoC chat dispatch in `cortex/client.py` once (3) and (4) are green.
