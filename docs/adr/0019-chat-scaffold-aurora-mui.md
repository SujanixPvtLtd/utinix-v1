# ADR 0019 — Chat SPA scaffold: Aurora layout + MUI, with four waivers

Status: **Proposed.** Supersedes nothing. Blocks the chat P0 build order until merged.

Date: 2026-12-16

Deciders: Converse Chat (Ajith), Design (leads), Weave (Madhan), Bedrock (Lourdu Raju).

## Context

`web/chat/` ships as a bare `<h1>Utinix AI</h1>` stub while the 47-feature P0 plan
(`03-utility-implementation-plan.pdf §7.1`) demands a full Aurora-grade experience
over 13 top-level surfaces (chats, projects, artifacts, assistants, agents, tasks,
knowledge, connectors, scheduled, settings, source drawer, command palette,
notifications). The clickable mockup at `utinix-mockups/utinix-chat/` is the
authoritative visual reference and has settled the ergonomics: stacked rail,
section panel, bottom composer, maroon theme, DM Sans. The admin console
(`web/admin/`) chose a custom non-MUI stack; chat needs more surface-area than
admin and the composed MUI library (data-grid, date-pickers, dialogs, drawers,
TipTap editor, ECharts bindings) saves weeks of bespoke work for primitives we
would otherwise rebuild.

We also need to hand Weave a complete, binding API surface before the SPA can
stream, since every conversation and every list is an API call. Shipping the
contract and the client scaffold together, inside one PR, is the only way the
10-day chat P0 schedule holds.

## Decision

1. **Code structure follows Aurora Vite JS v2.3.0.**
   `src/{routes,layouts,providers,components,services,theme,data,locales,lib,hooks}`.
   Imports via `jsconfig` path alias (`'providers/AuthProvider'`, not `'./...'`).
   Routing is a single `src/routes/router.jsx` with `createBrowserRouter` and
   `React.lazy()` per page. Sidenav is driven by `src/routes/sitemap.js`.

2. **UI library: MUI 9.** `@mui/material` + `@mui/lab` + `@mui/x-data-grid` +
   `@mui/x-date-pickers`. ECharts via `echarts-for-react`. Icons via `@iconify/react`
   with the offline bundle Aurora ships. TipTap for the composer when rich text
   is required; plain `<textarea>` in MUI chrome when it isn't.

3. **Fonts: self-hosted Noto Sans + Noto Sans Devanagari + Noto Sans Bengali.**
   Fulfils DNR-103 (no Google Fonts). The design system exports a `@font-face`
   stylesheet; Aurora's default `DM Sans` loader is removed.

4. **State I/O: no `localStorage`/`sessionStorage`.**
   Settings and auth read from a BFF cookie + in-memory React state. Aurora's
   `getItemFromStore`/`setItemToStore` helpers are rewritten to a `useAppStorage`
   hook that reads `/me/appearance` and writes back through
   `PATCH /me/appearance`. Keeps **I-3**.

5. **No `dangerouslySetInnerHTML` anywhere.**
   The mockup's HTML-string blocks (`k:'p'` with inline cite buttons, `k:'diff'`
   with `<del>/<ins>`) are parsed into typed React trees by `BlockRenderer`.
   Inline citations ride a server-side `[cite ref=N]` token the renderer walks.
   Enforces MR-37 + the top-level invariant against rendering model HTML.

6. **API contract is co-shipped.** This PR extends
   `contracts/openapi/chat.yaml` from `/healthz` to the full chat surface
   (≈120 endpoints) and reconciles two SSE naming drifts against
   `contracts/sse/events.schema.json`. All 29 `block_type`s named in the
   mockup are stubbed in `contracts/blocks/` with `TODO` shapes so Weave can
   land schemas incrementally.

7. **Mock service layer with MSW.** Match admin's pattern: MSW handlers +
   per-area JSON fixtures under `web/chat/src/mocks/`. The dev server starts
   MSW; `make mock-api` still proxies to Prism for integration work. This is
   the explicit **waiver** of DNR-06 for the scaffold phase (see §Waivers).

8. **Hand-rolled HTTP layer (temporarily).** Matches admin. `web/shared/`
   remains the future home for the generated client; chat uses
   `services/axios` + per-area `services/api/*` modules until the contract
   lands and `make contracts` is wired (tracked by this ADR's §Follow-ups).

## Waivers

Each waiver lives in this scaffold PR only. They lapse once the chat P0 build
order completes.

| Rule | Waiver | Lapses when |
|---|---|---|
| PR ≤400 lines (AGENTS §Workflow) | `size/large-ok` from a lead for this one PR | Scaffold merges |
| DNR-06 "hidden, not mocked" | Non-P0 surfaces (projects, artifacts, assistants beyond gallery, agents, knowledge, tasks, connectors, scheduled) ship with MSW-backed mock data behind a `VITE_FEATURE_MOCK=1` flag, default **off in production builds** | Each feature-ID lands with a real backend, flag flipped per-area |
| Generated-client-only (web/AGENTS §Rules) | Hand-rolled `services/api/*`, matches admin's existing deviation | `make contracts` generator lands (tracked as bedrock task) |
| Design-system frozen (web/AGENTS §Rules) | Chat lands `@utinix/design` tokens v0.1 (Noto fonts, maroon palette, radii, shadows) as part of this PR; design leads review and sign off alongside merge | — (tokens become the frozen baseline) |

## Consequences

- One large PR (expect ≈8–10k LOC excluding generated) opens with the
  `size/large-ok` label and ADR 0019 linked. Review is split across the chat
  owner, both app owners (chat touches `design/`), and a lead.
- Bundle size rises materially — MUI tree-shakes decently but the composed
  surfaces push us past the admin app's budget. We track the gzipped main
  bundle in `pulse` with a budget alert at 500 KB.
- Admin and chat diverge at the UI-library level. `design/` remains the shared
  layer (tokens + fonts only); any shared React component must be MUI- *and*
  custom-renderable, so we keep `design/` component-free until the next cycle.

## Follow-ups (tracked as separate PRs)

1. **`make contracts` pipeline** (bedrock): generates TS from
   `contracts/openapi/chat.yaml`, lands in `web/shared/`, replaces chat's
   hand-rolled modules.
2. **Per-area feature-ID PRs**: each surface (projects, artifacts, …) flips
   from mock to real backend inside its own feature branch and removes the
   `VITE_FEATURE_MOCK` branch for that area.
3. **Design tokens v0.2**: absorbs anything the chat build surfaced
   (status tones, rail chrome, composer surface, source-drawer chrome).
4. **Accessibility pass**: axe on every new route; keyboard flow for the
   composer, source drawer, source-chips, and action-card approve/cancel.
5. **i18n**: Noto Bengali and Devanagari fonts land here; translation keys
   land in P1.

## Alternatives considered

- **Lean custom components matching admin.** Rejected: four weeks of
  reimplementing MUI primitives (DataGrid, DatePicker, DialogRoot, Drawer,
  Autocomplete, TreeView) with equal or worse a11y. Chat has 3× the surfaces
  of admin and a far richer composer; custom ends up ≈50% larger over the
  P0+P1 horizon.
- **Hidden-not-mocked on day one (no DNR-06 waiver).** Rejected: forces
  users to look at a half-empty app for the whole P0; blocks product
  reviews and the Weave handoff because the empty UI cannot drive the API
  design conversation. The waiver is bounded and lapses per-surface.
- **Fresh repo seeded from Aurora.** Rejected: splits the monorepo, loses
  `contracts/` co-location, forces manual sync of ADRs and CI.
