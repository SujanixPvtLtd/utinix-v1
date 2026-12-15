# 0001. Monorepo, modular monolith, module walls

- Status: Accepted
- Date: 2026-12-15
- Owner: leads
- Reviewers: all layer teams

## Context

The previous attempt produced tightly coupled, agent-generated code with no enforced boundaries
and large changesets (plan 01, "Four failures"; plan 03 section 2.5). DORA 2025 finds AI amplifies
whatever architecture it meets. Twelve layer owners must work in parallel without blocking each other.

## Decision

One monorepo holds backend, web, contracts, evals and deploy. The backend is one Python package,
`utinix`, with one subpackage per layer, organised in four layers (interfaces, application, domain,
foundation). `import-linter` contracts fail CI on any upward import, any import between independent
domain siblings, or any import of `utinix.vault.internal` from outside Vault. Layers talk through
`ports.py` Protocols with in-memory fakes. Interfaces between workstreams are files in `contracts/`.
PRs are capped at 400 changed lines. Ownership is enforced by CODEOWNERS with one GitHub team per layer.

## Alternatives considered

| Option | Why not |
|---|---|
| Microservices per layer | Twenty deployables on one GB10; network hops in the answer path; harder transactions across ACL, version and audit |
| Polyrepo per layer | Contract drift between repos; no atomic cross-layer change; more CI to run |
| Monolith without walls | The failure we are fixing |

## Switch trigger

A layer needs independent scaling or a different runtime that the shared image cannot provide.

## Consequences

Fast, deterministic unit tests against fakes; architecture is reviewable by CI. Owners must keep
contracts few: Packwerk's lesson is that the dependency graph is the value, not API design in the tool.
