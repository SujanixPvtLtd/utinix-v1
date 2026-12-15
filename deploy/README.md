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

## Bedrock onboarding

Owner: **Lourdu Raju** · Team: `@SujanixPvtLtd/bedrock` · Also owns `.github/`, `Makefile`, `backend/src/utinix/config/`

Bedrock is the platform everyone else stands on: k3s on the Sparks, Flux, the signed bundle, CI, secrets,
backups. Its job is to make a merge to `main` reach staging with no human `kubectl`.

### P0 scope

- k3s single-node per Spark; Spark A production, Spark B staging + CI runner + eval judge + Langfuse
- Signed OCI bundle (cosign) published on merge; Flux `OCIRepository` with verification; Kyverno `verifyImages`
- `single-box` overlay; every pod with a memory limit; deploy check against the Cortex budget sheet (≥30 GiB free)
- NetworkPolicy default-deny plus an OT-range deny (I-7); Pod Security restricted
- SOPS + age secrets; CNPG backups with a restore drill that re-runs the leak suite
- Self-hosted runner on Spark B (`spark-b` label; see `docs/runbooks/repo-settings.md`)
- NTP to NIC/NPL and 180-day log retention in India with Pulse (I-11)

### P0 build order (WS5)

| Day | Build |
|---|---|
| 1 | Runner on Spark B; k3s on Spark B; plan the old Verity Compose stack's retirement on Spark A |
| 2–3 | `charts/api`, `charts/worker`; CNPG + pgvector; Keycloak Operator (with Rajesh) |
| 4 | Bundle build + cosign signing in CI; Flux on Spark B; Kyverno verify |
| 5 | NetworkPolicies; observability stack with Pulse |
| 6–7 | SOPS secrets; backups; restore drill |
| 8–10 | Spark A cutover behind the gate; runbooks for deploy, rollback, restore |

### Done for P0

A merge to `main` reaches staging through the signed bundle with no manual step; a tampered image is
refused; the restore drill passes the leak suite; Spark A keeps ≥30 GiB free with every model running.

### First tasks

1. Register the Spark B runner so `ci-ok` can go green (it blocks every PR today).
2. ADR 0003: k3s + Flux + signed OCI bundle, single-box overlay for P0–P2.
3. Create the `deploy/` subfolders above as each first file lands (git does not keep empty folders).
