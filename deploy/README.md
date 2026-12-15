# deploy/ (Bedrock)

One signed OCI bundle reaches every target; only the overlay changes.

| Path | What | Owner |
|---|---|---|
| `charts/` | Helm charts per deployable: `api`, `worker`, `model-servers`, stateful services | Bedrock; `model-servers` Cortex + Forge |
| `flux/` | Flux `OCIRepository` + Kustomizations per environment (cosign verification on) | Bedrock |
| `overlays/` | `single-box` (P0–P2), `k8s-ha` (P3), `airgap` (P4), `sovereign` (P5) | Bedrock |
| `zarf/` | Air-gap package definition (Hauler as fallback) | Bedrock |
| `policies/` | Kyverno `verifyImages`, NetworkPolicy default-deny + OT-range deny, Pod Security | Bedrock + Shield |
| `cortex/` | Model catalogue and the memory budget sheet (sum of vLLM fractions ≤ 0.65) | Cortex + Forge |
| `observability/` | OTel Collector (NO_CONTENT), Prometheus, Loki, Tempo, Grafana, alerts | Pulse |

Rules: images pinned by digest, never by tag; every pod has a memory limit; secrets are SOPS + age
encrypted in git, never plain; nothing is applied by hand - merges to `main` publish, Flux applies.
