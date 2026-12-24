# ADR 0027 — Claude as an interim chat model behind Cortex

Status: Proposed
Date: 2026-12-24
Owner: Cortex (Lourdu Raju); asked for by Converse chat (Ajith)
Issue: [#516](https://github.com/SujanixPvtLtd/utinix-v1/issues/516)
Plan overridden: **ADR 0012 AD-GW-11** (sovereign mode: model traffic stays on the premises),
for development only, and only while the switch below is on. Acceptance needs the Cortex owner
and a lead, not the author.
Invariants touched: **I-1** (no content in telemetry), **I-6** (masking at ingress), **I-7**.

## Context

Converse chat calls Cortex's generation aliases (`reason`, `draft`, `swift`) and Shield's `guard`
alias. Forge (vLLM on Spark A) does not serve them yet, so every chat answer ends in
`model_timeout` and the chat screens cannot be exercised end to end. The AI team's models will
take a while longer; front-end, Weave and Proof work should not wait for them.

`ChatModelPort` already hides the model from every caller: they name an alias, never a model,
URL or vendor. Swapping what serves an alias is a wiring change.

## Decision

1. **`utinix.cortex.claude.ClaudeChatModel`** implements `ChatModelPort` on the Claude Messages
   API (official `anthropic` SDK, Apache-2.0). It serves `reason`, `draft`, `swift` and `guard`.
   Default model `claude-opus-5-5`, overridable with `UTINIX_CLAUDE_MODEL`.
2. **Off by default.** `UTINIX_CHAT_MODEL=claude` turns it on in `utinix_server.main`; anything
   else but `forge` (the default) refuses to start. The server logs a warning naming the model
   when it is on.
3. **Only generation moves.** Embeddings and reranking stay on Forge (`VLLMCortex`): the index
   holds bge-m3 vectors and Claude has no embeddings endpoint. Document-grounded answers still
   need Forge's embed and rerank servers, or a later local embedder.
4. **Guard keeps its contract.** On Claude the `guard` alias returns a structured verdict that
   Cortex renders as Qwen3Guard-Gen's `Safety:` / `Categories:` text, with only the category
   labels `shield.internal.india_policy` maps. Shield's parser and rules do not change, and the
   harm rail is wired (enforcing) when Claude serves the guard alias.
5. **Same failure contract as `VLLMCortex`.** No automatic retries (`max_retries=0`). Errors map
   to `ModelTimeout`, `ModelOverloaded` (with `Retry-After`), `ModelUnavailable` (connection,
   5xx, 401/403, unusable credentials) and `CortexError`; a refusal is `ModelDeclined`. Error
   messages carry the alias, status code or type name, never API bodies. Server-side fallback
   (`fallbacks: "default"`) is on and can be turned off with `UTINIX_CLAUDE_FALLBACKS=off`.
6. **I-1.** The SDK's own OpenTelemetry spans are turned off in code (`open_telemetry=False`), so
   no environment variable can switch content capture on. The model refuses to start under
   `ANTHROPIC_LOG=debug`, which logs request bodies. `CallRecord`s carry numbers only, plus
   `provider=anthropic`.
7. **Credentials** come from `ANTHROPIC_API_KEY` or an `ant auth login` profile on the machine,
   never from code, `.env` files or the repo. The model refuses to start without any.
8. **Import wall.** Only `utinix.cortex` may import `anthropic` (import-linter contract
   `anthropic-only-cortex`).

## Consequences

- Text leaves the premises when the switch is on. It is already masked at ingress (I-6: Aadhaar,
  phone and consumer numbers never reach a model), but names and free text in a question do.
  **Until a lead accepts this ADR, use it only with synthetic and dev-seed data.** Before any
  real employee or consumer data goes through it: a lead's sign-off on the data-processing terms
  (Anthropic commercial terms, retention), and the chat model menu stops saying "data stays in
  your network" while the switch is on (web/chat `Rail.tsx`; tracked as a follow-up).
- CERT-In logging (I-11) is unchanged: Conduit still writes the gateway request log on Spark A.
- Latency differs from Forge: thinking is always on for current Claude models and counts against
  `max_tokens`, so each alias asks for its visible budget plus a thinking headroom, and the
  first-token deadlines are longer (30-120 s) than Forge's 15 s.
- Proof results on Claude are not evidence for Forge's models. A Proof run on Forge is still
  needed before the switch is removed.
- I-7 is unaffected: no tools are sent to the model.

## Switching back

When Forge serves the aliases: unset `UTINIX_CHAT_MODEL` (or set `forge`). Nothing else changes.
Then remove `cortex/claude.py`, its tests, the `anthropic` dependency and the import contract,
and mark this ADR Superseded.

## Alternatives considered

| Option | Why not |
|---|---|
| Wait for Forge | Blocks every chat screen and the Weave path for weeks |
| A small local model on CPU | Too slow and too weak for grounded answers; still needs serving work |
| An OpenAI-compatible proxy in front of Claude, behind `VLLMCortex` | Loses typed errors, refusals and usage; another process to run |
| Claude through Conduit as a second gateway route | Conduit has no provider routing yet; Cortex is the existing seam |
