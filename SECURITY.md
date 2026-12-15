# Security policy

## Reporting a vulnerability

**Do not open a public issue.** Report privately through
[GitHub private vulnerability reporting](https://github.com/SujanixPvtLtd/utinix-v1/security/advisories/new).
Include steps to reproduce, the affected commit or bundle digest, and the impact you expect.
Use synthetic data only: never include real Aadhaar, phone or consumer numbers.

We acknowledge reports within 2 working days. Utility deployments are bound by the CERT-In
6-hour incident-reporting rule, so confirmed issues affecting a live deployment are triaged as
Sev-1 immediately.

## Scope

In scope: this repository's code, contracts, CI workflows and deployment manifests.
Out of scope: third-party services and models, except how this code configures or calls them.

## How we keep the product secure

- Permissions enforced in the retrieval query, never by a model; fail closed (invariant I-5).
- Personal identifiers masked at ingress with no unmask path (I-6); no content in logs (I-1).
- Signed, digest-pinned images; Kyverno blocks unsigned images; SBOM per release.
- No outbound telemetry from any component; no runtime egress from production.
- CodeQL, secret scanning with push protection, and gitleaks on every change.
