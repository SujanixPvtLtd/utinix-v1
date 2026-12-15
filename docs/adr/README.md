# Architecture decision records

Short MADR-style records: context, decision, alternatives, the **switch trigger**, and the
measurement that would reverse the decision. One decision per file, `NNNN-kebab-title.md`.
Every switch away from a default in plan 03 section 3 needs an ADR.

## Index

| # | Decision | Status | Owner |
|---|---|---|---|
| [0000](0000-template.md) | Template | - | - |
| [0001](0001-monorepo-and-module-walls.md) | Monorepo, modular monolith, module walls | Accepted | leads |
| [0002](0002-licence-policy.md) | Licence policy for a resold product | Accepted (counsel review pending) | leads |
| 0003 | k3s with `--cluster-init` on Spark A | Due P0 | Bedrock (Lourdu Raju) |
| 0004 | Reason model and memory budget | Due P0 | Cortex + Forge (Lourdu Raju) |
| 0005 | bge-m3 vs Qwen3-Embedding | Due P0 | Lens (Narashimha) + Vault (Indra) |
| [0006](0006-retrieval-function-and-fail-closed-rules.md) | Retrieval function and fail-closed rules | Proposed | Vault (Indra) |
| 0007 | Masking at ingress with no unmask | Due P0 | Shield + Proof (Kartick) |
| 0008 | Gate numbers and one config value | Due P0 | Shield + Proof (Kartick) |
| 0009 | Judge model (different family, pinned by hash) | Due P0 | Shield + Proof (Kartick) |
| 0010 | Langfuse off the serving box | Due P0 | Pulse (Lourdu Raju, Indra) |
| 0011 | Identity: Keycloak, OIDC + PKCE, BFF session cookie | Due P0 | Keystone (Rajesh) |
| 0012 | Conduit as an in-process module (no LiteLLM) | Due P0 | Conduit (Dasharatha) |
| [0013](0013-databases-schemas-and-roles.md) | Databases, schemas and roles | Proposed | Vault (Indra) |
| [0014](0014-object-storage-for-files-and-artifacts.md) | Object storage for uploaded files and artifacts | Proposed | Vault (Indra) + Bedrock |
| [0015](0015-sujanix-fleet-console.md) | Sujanix fleet console (super-admin portal) | Proposed (new scope) | Pulse (Lourdu Raju, Indra) |
