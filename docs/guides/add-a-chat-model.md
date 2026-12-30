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
                                    LiteLLM proxy (generated from deploy/cortex/catalogue.yaml)
                                                   ▼
                                    Forge vLLM server (ours)  or  provider API (external)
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

## Before you start

1. **Memory budget.** For our own model: AGENTS.md says "never add a model without the budget
   sheet". Every Spark keeps 30 GiB free, and `make forge-check` enforces it. Agree the GiB with
   the Cortex lead first (ADR 0004).
2. **Outside models need an ADR.** A model outside our network (any provider API) changes where
   user questions go. ADR 0030 allows exactly one, Claude Haiku. `cortex/catalogue.py`
   (`_ALLOWED_EXTERNAL`) refuses any other model, and a larger Claude such as Opus is refused
   too. Adding one is an amendment to ADR 0030 first, then the code.
3. **Licence.** The model's licence must pass `docs/adr/0002-licence-policy.md`. Record it in
   the catalogue (`licence:`).
4. **One issue, one PR per layer.** The steps below cross four code-owner areas. Use one PR
   each, in this order, so each owner reviews only their part. Keep each under 400 lines.

## Steps for one of our own models (served by Forge)

Example: a new model `reason-hi` that users can pick for harder questions.

| # | File | Change | Reviewer |
|---|---|---|---|
| 1 | `deploy/cortex/catalogue.yaml` | Add the server under `servers:` (model, pinned `revision`, `licence`, port, `gpu_memory_utilization`, `memory_limit_gib`, `max_model_len`, args). Add the alias under `aliases:` (`server`, `thinking`, `max_tokens`, `temperature`, timeouts). Copy `reason` as a template. | cortex-forge |
| 2 | — | `make forge-check` (budget and catalogue), then start it locally and run `make forge-smoke`. | cortex-forge |
| 3 | `backend/src/utinix/cortex/ports.py` | Add the alias to `ChatAlias` (`REASON_HI = "reason-hi"`), with a one-line comment saying what it is for. | cortex-forge |
| 4 | `backend/src/utinix/conduit/config.py` | Mirror the catalogue: `CATALOGUE_MAX_TOKENS`, `CATALOGUE_SERVER` and, if it thinks, `CATALOGUE_THINKING_BUDGET`. Add it to `QUESTION_ALIASES` so each question counts once against the per-user limit. The drift tests (`backend/tests/unit/conduit/test_config.py`) fail until this matches step 1. | conduit |
| 5 | `deploy/litellm/litellm-config*.yaml` | Regenerate, never hand-edit: `uv run python -m utinix_server.litellm_config > ../deploy/litellm/litellm-config.yaml`, and the same with `--claude` for `litellm-config.claude.yaml`. | cortex-forge / bedrock |
| 6 | `backend/src/utinix/api/wiring.py` | In `ChatServices.answer_alias`, map the menu id to the new alias (`"reason-hi" → ChatAlias.REASON_HI`). Add a test next to the Claude ones in `tests/unit/test_api_chat.py`. | weave |
| 7 | `backend/src/utinix/api/chat.py` | Add the menu entry next to `_OUR_MODEL` (`id`, `name`, `desc`, `contextLen`, `enabled`, `external: false`) and return it from `list_models`. Put it behind a server switch if it is not on every deployment. | weave |
| 8 | `contracts/openapi/chat.yaml` | Update the `modelId` description (it names the values the server accepts). Regenerate clients as `contracts/README.md` says (it names `make contracts`; that target is not in the Makefile yet). | weave + converse-chat |
| 9 | — | Run the Proof gate on the answer path (AGENTS.md, definition of done 4). A new answering model is an answer-path change. | shield-proof |

After step 7 the model appears in the composer menu. The web app needs no change.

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
- **Keys:** the lead writes the provider key on the server. It never goes in the repo, a PR, a chat
  or an agent's prompt.

## Checklist for the PR description

- [ ] Budget agreed and `make forge-check` green (our own model)
- [ ] ADR link (outside model)
- [ ] Catalogue, `ChatAlias`, Conduit mirrors and LiteLLM configs agree (drift tests green)
- [ ] `answer_alias` maps the new id, with a test
- [ ] `GET /api/v1/models` lists it, and the contract describes it
- [ ] Proof gate run on the answer path
- [ ] Runbook note if operators need to switch it on or off
