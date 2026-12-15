# Utinix AI

A private AI workspace for an Indian electricity distribution utility (DISCOM). It gives staff
cited answers over policy and regulation, drafting, analytics and approval-gated agents, and
runs entirely inside the utility's own data centre.

This repository is the **monorepo** for the whole product: backend, both web apps, contracts,
evaluations and deployment. It is built **gate-first**: nothing ships unless the Proof quality
gate, the permission-leak suite and the invariant tests pass.

> Status: **P0 setup.** The structure, tooling, CI and ownership are in place; features land
> through small PRs from here on. See [the phase plan](docs/plans/03-utility-implementation-plan.pdf) §7.

## Start here

| You are… | Read |
|---|---|
| New to the project | [docs/README.md](docs/README.md), then the three [plans](docs/plans/) |
| Joining a layer team | [docs/GUIDE.md](docs/GUIDE.md), then your layer's `README.md` |
| Writing code (human or AI agent) | [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) |
| Changing an API or event | [contracts/README.md](contracts/README.md) |
| Making a technical decision | [docs/adr/README.md](docs/adr/README.md) |
| Reporting a vulnerability | [SECURITY.md](SECURITY.md) |

## Quick start

```bash
make setup     # backend venv (uv), web deps (pnpm), pre-commit hooks
make ci        # the full PR pipeline, locally - same targets the runner executes
make help      # every target
```

Requirements: Python 3.13 via [uv](https://docs.astral.sh/uv/), Node 22 with pnpm (`corepack enable`),
Docker (for Testcontainers). Versions are pinned in `.python-version` and `.node-version`.

## Repository layout

```
contracts/     Source of truth for every interface: OpenAPI, SSE events, blocks, policy schemas
backend/       Python modular monolith (package `utinix`): api + worker entrypoints, one image
web/           pnpm workspace: chat SPA, admin SPA, shared client, design system
evals/         Proof: golden sets, leak suite, red team, recorded responses
deploy/        Helm charts, Flux environments, Zarf air-gap package, Kyverno policies
docs/          Plans, ADRs, runbooks, threat model, compliance controls
.github/       CI workflows, CODEOWNERS, templates
```

## Layers and owners

Each layer has one owning team. CODEOWNERS makes that team a required reviewer for its paths.

| # | Layer | What it does | Owner(s) | Team |
|---|---|---|---|---|
| 1 | Converse - chat | Staff chat SPA | Ajith | `@SujanixPvtLtd/converse-chat` |
| 2 | Converse - admin | Admin console SPA | Joel | `@SujanixPvtLtd/converse-admin` |
| 3 | Weave | Answer engine: retrieve, rerank, quote-then-answer, refuse | Madhan | `@SujanixPvtLtd/weave` |
| 4 | Lens | Parsing, clause trees, chunking, reranking | Narashimha | `@SujanixPvtLtd/lens` |
| 5 | Vault | Postgres store; the one retrieval function | Indra | `@SujanixPvtLtd/vault` |
| 6 | Cortex + Forge | Model catalogue and vLLM serving | Lourdu Raju | `@SujanixPvtLtd/cortex-forge` |
| 7 | Conduit | In-process AI gateway | Dasharatha | `@SujanixPvtLtd/conduit` |
| 8 | Keystone | Identity (Keycloak, OIDC, groups) | Rajesh | `@SujanixPvtLtd/keystone` |
| 9 | Shield + Proof | Guardrails; evals and release gates | Kartick | `@SujanixPvtLtd/shield-proof` |
| 10 | Pulse | Observability and audit | Lourdu Raju, Indra | `@SujanixPvtLtd/pulse` |
| 11 | Bedrock | Platform: k3s, Flux, CI, backups, signing | Lourdu Raju | `@SujanixPvtLtd/bedrock` |
| 12 | Relay | Connectors and ingestion sources | Joel, Ajith | `@SujanixPvtLtd/relay` |
| - | Cross-cutting | Contracts, repo rules, phase scope | Project manager | `@SujanixPvtLtd/leads` |

## How work flows

1. An issue names a **feature ID** from the catalogue (e.g. `CH-32`, `AD-KN-01`) and its acceptance criteria.
2. The owner writes a short spec on the issue, then opens a branch `<type>/<feature-id>-<slug>` that lives at most 2 days.
3. The PR changes at most **400 lines** (generated files excluded) and passes `make ci` on the self-hosted runner.
4. A code owner who is not the author approves. Changes to Shield, Vault retrieval, Keystone, policy or audit need a second reviewer.
5. Merging to `main` publishes a signed artifact; Flux deploys it. No one deploys by hand.

## Non-negotiables

The invariants in [AGENTS.md](AGENTS.md#invariants) are enforced by tests and CI, not by review alone.
The most important: permissions are enforced in the retrieval query, never by the model; personal
identifiers are masked before anything is stored; every policy answer cites a verified quote.

## Licence

Proprietary. Copyright © 2026 Sujanix Pvt Ltd. All rights reserved. The source is visible, but no
licence to use, copy, modify or distribute it is granted.
