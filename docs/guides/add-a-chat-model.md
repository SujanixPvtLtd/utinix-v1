# Adding a model to the chat's model menu

For the AI team (Cortex/Forge, Conduit) and anyone who wants users to be able to pick a new model
in the chat composer. It lists every file a new model touches, in order, and who reviews each one.

## How the menu works today

```
chat composer menu ──GET /api/v1/models──► api/chat.py list_models   (what may be picked)
        │
        └─ POST /chats/{id}/messages {modelId} ─► wiring.ChatServices.answer_alias(modelId)
                                                   │  → a ChatAlias (cortex/ports.py)
                                                   ▼
                                    Conduit gateway (conduit/config.py: caps, route)
                                                   ▼
                                    LiteLLM proxy, only with UTINIX_GATEWAY_ENGINE=litellm (ADR 0027)
                                                   ▼
                    Forge `reason` server (via vllm-relay)  or  Anthropic (via anthropic-relay)
```

- The web app has no model list of its own. It shows whatever `GET /api/v1/models` returns
  (`web/chat/src/components/sections/chat/modelChoice.ts`). If that call fails, it falls back to
  our own model only. **You do not change the web app to add a model.**
- The id the user picks is sent as `modelId` with each question (#633). The API maps it to a
  gateway alias in `ChatServices.answer_alias`. An id it does not know is answered by `reason`,
  so a model that is listed but not mapped is silently answered by the wrong model. Step 6 is the
  step that prevents this.
- `deploy/cortex/catalogue.yaml` is the single source of truth for models. The LiteLLM configs
  are generated from it, and `conduit/config.py` mirrors it, with unit tests that fail on drift.
- Only the `reason` server goes through the LiteLLM proxy, and only when
  `UTINIX_GATEWAY_ENGINE=litellm`: `utinix_server/gateway_engine.py` overrides
  `UTINIX_CORTEX_URL_REASON` and nothing else (ADR 0027). Every other Forge server is called
  directly. So the easy path is a new **alias on the `reason` server** (same model, different
  settings); a new **server** needs the extra steps in "A new model server" below.

## Before you start

1. **Memory budget.** For our own model: AGENTS.md says "never add a model without the budget
   sheet". Every Spark keeps 30 GiB free, and `make forge-check` enforces it. Agree the GiB with
   the Cortex lead first (ADR 0004).
2. **Outside models need an ADR.** A model outside our network (any provider API) changes where
   user questions go. ADR 0030 (still *Proposed*, not accepted) allows exactly one, Claude Haiku,
   and only once its conditions are met. `cortex/catalogue.py` (`_ALLOWED_EXTERNAL`) refuses any
   other model, and a larger Claude such as Opus is refused too. Adding one needs ADR 0030
   accepted and amended first, then the code.
3. **Licence.** The model's licence must pass `docs/adr/0002-licence-policy.md`. Record it in
   the catalogue (`licence:`).
4. **One issue, one PR per layer.** The steps below cross four code-owner areas. Use one PR
   each, in this order, so each owner reviews only their part. Keep each under 400 lines.

## Steps for a new alias on the `reason` server (recommended)

Example: `reason-hi`, the same Forge model as `reason` with more output and thinking, that users
can pick for harder questions. It needs no new server, no memory budget change, and goes through
LiteLLM like `reason` does.

| # | File | Change | Reviewer |
|---|---|---|---|
| 1 | `deploy/cortex/catalogue.yaml` | Add the alias under `aliases:` with `server: reason` (`thinking`, `thinking_budget`, `max_tokens`, `temperature`, timeouts). Copy `draft` as a template. | cortex-forge |
| 2 | — | `make forge-check` (catalogue), then `make forge-smoke` against the running `reason` server. | cortex-forge |
| 3 | `backend/src/utinix/cortex/ports.py` | Add the alias to `ChatAlias` (`REASON_HI = "reason-hi"`), with a one-line comment saying what it is for. | cortex-forge |
| 4 | `backend/src/utinix/conduit/config.py` | Mirror the catalogue: `CATALOGUE_MAX_TOKENS`, `CATALOGUE_SERVER` and, if it thinks, `CATALOGUE_THINKING_BUDGET`. Add it to `QUESTION_ALIASES` so each question counts once against the per-user limit. The drift tests (`backend/tests/unit/conduit/test_config.py`) fail until this matches step 1. | conduit |
| 5 | `deploy/litellm/litellm-config*.yaml` | Regenerate, never hand-edit: `uv run python -m utinix_server.litellm_config > ../deploy/litellm/litellm-config.yaml`, and the same with `--claude` for `litellm-config.claude.yaml`. | cortex-forge / bedrock |
| 6 | `backend/src/utinix/api/wiring.py` | In `ChatServices.answer_alias`, map the menu id to the new alias (`"reason-hi" → ChatAlias.REASON_HI`). Add a test next to the Claude ones in `tests/unit/test_api_chat.py`. | weave |
| 7 | `backend/src/utinix/api/chat.py` | Add the menu entry next to `_OUR_MODEL` (`id`, `name`, `desc`, `contextLen`, `enabled`, `external: false`) and return it from `list_models`. Put it behind a server switch if it is not on every deployment. | weave |
| 8 | `contracts/openapi/chat.yaml` | Update the `modelId` description (it names the values the server accepts). Regenerate clients as `contracts/README.md` says (it names `make contracts`; that target is not in the Makefile yet). | weave + converse-chat |
| 9 | — | Run the Proof gate on the answer path (AGENTS.md, definition of done 4). A new answering model is an answer-path change. | shield-proof |

After step 7 the model appears in the composer menu. The web app needs no change.

## A new model server (a different model)

Everything above, plus:

- **Budget first.** Add the server under `servers:` (model, pinned `revision`, `licence`, port,
  `gpu_memory_utilization`, `memory_limit_gib`, `max_model_len`, args) and point the alias at it.
  `make forge-check` must stay green: every Spark keeps 30 GiB free (ADR 0004).
- **The LiteLLM path.** `gateway_engine.py` only overrides the `reason` URL, so with
  `UTINIX_GATEWAY_ENGINE=litellm` a new server would skip the proxy entirely.
  Either add its URL override there (with a test, as for `REASON_OVERRIDE_ENV`), or decide in the
  PR that it is called directly. Link ADR 0027 either way.
- **The relay.** The proxy reaches vLLM only through `vllm-relay` (`deploy/litellm/relay.Caddyfile`
  and `docker-compose.yaml`). A new server routed through the proxy needs a route there too
  (bedrock review).

## What the user sees

The menu shows `name`, and a caption made from `desc` and `contextLen`. For an `external: true`
model, the caption instead says the question is sent outside the network. Keep names plain ("Utinix
Reason", "Utinix Reason (detailed)") and put what it is for in `desc`. `enabled: false` hides an
entry without removing it.

## Steps for an outside model (after the ADR)

The same table, with these differences:

- **Step 1:** add the model under `external:`, not `servers:` (provider, provider model id,
  `max_model_len`), and widen `_ALLOWED_EXTERNAL` in `cortex/catalogue.py`, as the ADR allows.
- **Step 4:** also add it to `EXTERNAL_ALIASES`. That gives it the small concurrency cap
  (`EXTERNAL_MAX_CONCURRENT`) and keeps it off the route unless the deployment allows outside
  models.
- **Step 6:** an outside pick must be refused (`None`) when the server has it switched off, never
  swapped silently for our model. Follow the Claude branch of `answer_alias`.
- **Step 7:** set `external: true`, so the menu warns that the question leaves the network.
- **Egress.** In Claude mode the proxy's only way out is `anthropic-relay`
  (`deploy/litellm/anthropic-relay.conf`, nginx SNI passthrough), which forwards
  `api.anthropic.com` and refuses every other name. Another provider needs its host added there,
  as the ADR allows (bedrock review).
- **The switch.** Outside models are off unless the operator turns them on:
  `cli/utinix litellm claude on` starts the proxy with the Claude override, and the API runs with
  `UTINIX_CLAUDE=on` (`gateway_engine.claude_enabled`, which refuses it without the LiteLLM
  engine). A second outside model needs its own switch or a rename of this one, decided in the ADR.
- **Keys:** the lead writes the provider key on the server. It never goes in the repo, a PR, a chat
  or an agent's prompt.

## Checklist for the PR description

- [ ] `make forge-check` green; budget agreed if it is a new server
- [ ] New server: LiteLLM URL override and relay route, or a stated reason it is called directly
- [ ] Outside model: ADR link, egress relay host, operator switch
- [ ] Catalogue, `ChatAlias`, Conduit mirrors and LiteLLM configs agree (drift tests green)
- [ ] `answer_alias` maps the new id, with a test
- [ ] `GET /api/v1/models` lists it, and the contract describes it
- [ ] Proof gate run on the answer path
- [ ] Runbook note if operators need to switch it on or off
