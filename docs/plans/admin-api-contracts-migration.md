# Admin API contracts-first migration plan

## Status
Proposed. Not yet approved by a lead.

## Problem
The admin console (`web/admin/src/api/`) contains approximately 428 hand-written endpoint declarations
(`defineEndpoint` calls in `src/api/endpoints/*.ts`) plus a hand-written fetch client (`src/api/client.ts`).
The OpenAPI contract (`contracts/openapi/admin.yaml`) contains only `/admin/v1/healthz`.

Per `AGENTS.md` and `web/AGENTS.md`: "`contracts/` is the source of truth. Edit the contract, regenerate,
then implement. Never hand-write the TypeScript API client or the generated Pydantic models."

## Goal
Migrate admin endpoint declarations from hand-written TypeScript to a generated TypeScript client in
`@utinix/shared`, driven by `contracts/openapi/admin.yaml`, one layer at a time. Do not attempt an
uncontrolled migration of all 428 endpoints in a single PR.

## Migration order (by layer)

| Order | Layer | Rationale |
|-------|-------|-----------|
| 1 | `keystone` | Identity, users, access — foundation for all other layers (I-2) |
| 2 | `converse-admin` | Settings, organisation, branding — used by Settings pages |
| 3 | `shield` | Guardrails, PII, topic rails — security-relevant (I-6, I-7) |
| 4 | `conduit` | Gateway, routing, budgets — traffic management |
| 5 | `weave` | Assistants, agents — core product |
| 6 | `relay` | Integrations, MCP, channels — third-party connections |
| 7 | `proof` | Red-team, release gates — quality gating |
| 8 | `lens`, `vault`, `cortex`, `forge`, `bedrock`, `pulse` | Remaining layers as they are built |

## Steps per layer

1. **Add endpoints to `contracts/openapi/admin.yaml`** — define paths, methods, request/response schemas,
   query/path parameters, and error responses (RFC 9457 `Problem` with stable `code`).
2. **Validate the OpenAPI** — ensure it parses, all `$ref`s resolve, and security schemes use the
   `__Host-utinix_session` cookie (I-3).
3. **Generate the TypeScript client** into `web/shared/src/api/generated/` (never hand-edit).
4. **Migrate frontend pages** to import from `@utinix/shared` instead of `../../api/endpoints/*`.
5. **Remove hand-written declarations** only after verifying the generated client matches
   (paths, methods, types, mock files).
6. **Run `pnpm docs:api`** to regenerate `docs/api/` from the new declarations.
7. **Add CI guard** — fail if `src/api/endpoints/*` hand-written declarations drift from the
   generated client or the OpenAPI contract.

## Blockers

- **No backend OpenAPI-to-FastAPI codegen exists yet** — `contracts/openapi/admin.yaml` currently only
  has `/admin/v1/healthz`. The backend team needs to define the codegen path (FastAPI stubs, Pydantic
  models) before the contract can be authoritative for both sides.
- **No OpenAPI-to-TypeScript codegen tool selected** — need to pick a generator (e.g. openapi-generator,
  oraitis, or custom tsx script) and add it to `web/shared/package.json`.
- **428 endpoints is too many for one PR** — the layer-by-layer approach above keeps each PR under the
  400-line limit (`AGENTS.md` rule 3) unless a lead approves `size/large-ok`.

## Files involved

- `contracts/openapi/admin.yaml` — source of truth (to be expanded)
- `web/shared/src/api/generated/` — generated TS client (to be created)
- `web/admin/src/api/endpoints/*.ts` — hand-written declarations (to be removed per layer)
- `web/admin/src/api/client.ts` — hand-written fetch client (to be replaced by generated client)
- `web/admin/src/api/hooks.ts` — React Query bindings (may need to wrap generated client)
- `web/admin/src/api/registry.ts` — endpoint registry (may be replaced by generated exports)
- `web/admin/src/mock-server/handlers.ts` — mock server (may use generated client types)

## Definition of done for each layer

- [ ] OpenAPI contract includes all endpoints for the layer
- [ ] OpenAPI validates (no broken refs, correct security scheme)
- [ ] Generated client produced into `@utinix/shared`
- [ ] Pages using the layer's endpoints import from `@utinix/shared`
- [ ] Hand-written declarations for the layer removed
- [ ] `pnpm docs:api` regenerated successfully
- [ ] `make web-ci` passes (typecheck, lint, build, mock-artifact scan)
