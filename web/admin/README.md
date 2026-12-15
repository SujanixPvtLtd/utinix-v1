# Converse admin (`web/admin`)

Owner: **Joel** · Team: `@SujanixPvtLtd/converse-admin` · Co-owns `web/shared/` and `web/design/` with Ajith

The admin console: collections, access, guardrail decisions, gateway log, models, release gates,
scorecard and audit. Same design system and auth flow as chat; separate SPA.

## Where you work

- `web/admin/` (yours), `web/shared/`, `web/design/` (shared with Ajith).
- Never: backend code, typing values into screens that the server should compute
  (compliance counts, gate numbers, health: the prototype faked these).

## What you consume

| From | What | Until it lands |
|---|---|---|
| `contracts/openapi/admin.yaml` (Weave) | `/admin/v1` endpoints | Prism mock |
| `contracts/policy/*.schema.json` (Kartick) | Policy objects; forms render from schema | Hand-written fixtures in tests only |
| `evals/gates.yaml` (Kartick) | Gate numbers: the copy shows what the server enforces (DNR-69) | Read via the admin API |
| Keystone (Rajesh) | Console sign-in with MFA, FIDO2 for admins, 30-min idle | Mock session |

## P0 scope (34 admin features, plan 03 §7.1)

- **Shell:** AD-SH-01 Sign-in, 02 Rail, 05 Health footer, 11 Overview (KPIs and pipeline), 13, 14
- **Users:** AD-US-17 Admin roles, 22 Document permissions (group ACL), 28 Directory and SSO
- **Knowledge:** AD-KN-01 Collections, 02 Wizard, 03 Sources, 06 SMB share, 10 Access, 12 Review, 13 First-read (L), 15 Documents, 17 Upload
- **Shield:** AD-SF-04 India PII pack (read-only), 11 Decision log
- **Gateway:** AD-GW-02 Routes, 10 Request log, 11 Policies · **Models:** AD-MD-01 Register
- **Assistants:** AD-AS-01, 09 Tests scorecard, 11 Promote with gate
- **Proof:** AD-PF-01 Gates, 03 Scorecard, 04 Test sets, 06 Eval runs
- **Ops:** AD-MO-05 Audit log, AD-DP-01 Environment, AD-PV-01 Retention

## P0 build order

| Day | Build |
|---|---|
| 1 | Console shell (AD-SH-01/02/13/14) on the shared design system |
| 2 | Directory and SSO page (AD-US-28), admin roles (AD-US-17) |
| 3 | Collections list and wizard (AD-KN-01/02/03/10/12) |
| 4 | Upload and SMB source (AD-KN-06/17), documents tab |
| 5 | Release gates, test sets (AD-PF-01/04) |
| 6 | Scorecard, eval runs (AD-PF-03/06), Tests tab (AD-AS-09) |
| 7 | Gateway routes, log, policies (AD-GW-02/10/11) |
| 8 | Overview KPIs (AD-SH-11), audit log (AD-MO-05), retention (AD-PV-01) |
| 9 | Promote with gate (AD-AS-11); axe pass |
| 10 | Demo |

## Invariants you enforce

I-3, I-9 (no screen writes a live policy value; edits create ChangeRequests), admins are not
super-readers (show metadata, never document or chat content), counts match on every screen (DNR-08).

## Done for P0

Demo steps 1–3, 8 and 10–11: FIDO2 sign-in, health footer with ≥30 GiB free, two collections with
matching counts and group ACLs, gate at 80/10 with the latest run, decision log and audit rows with no clear text.

## First tasks

1. Open issues for AD-SH-01, AD-KN-01, AD-PF-01.
2. With Ajith: generate the shared TS client and agree the component list for the design freeze.
3. With Kartick: the gate and scorecard response shapes (contract PR to `admin.yaml`).
