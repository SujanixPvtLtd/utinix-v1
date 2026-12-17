# PR description — chat SPA scaffold (feat/CH-SCAFFOLD-aurora-mui)

Paste this into the PR body at merge time. The title to use:

```
feat(converse-chat): Aurora-based chat SPA scaffold with mock API (CH-SCAFFOLD)
```

Needs the `size/large-ok` label (approved by [ADR 0019](../adr/0019-chat-scaffold-aurora-mui.md)).

---

## Summary

Unblocks the chat P0 build order by landing:

1. **`web/chat/`** — a working Vite + React 19 + MUI 9 SPA that follows Aurora v2.3.0
   structural conventions (sidenav-driven routing, provider stack, SWR, axios with
   BFF cookie, iconify, notistack), adapted to utinix's invariants.
2. **`contracts/openapi/chat.yaml`** — expanded from `/healthz` to the full chat
   surface (≈120 endpoints) matching the mockup we built against.
3. **`contracts/blocks/`** — the P0 block set schemad as JSON Schema 2020-12 with a
   catalogue of the remaining 20 types to schema in P1.
4. **`docs/plans/04-chat-api-inventory.md`** — the handoff document for Weave: every
   endpoint, every DTO, every open question.
5. **`docs/adr/0019-chat-scaffold-aurora-mui.md`** — the decision record authorizing
   the four scoped waivers this PR takes.
6. **`web/design/`** — tokens v0.1 landed (palette + radii + shadows + font stack).

Everything demos against an MSW mock service worker so the SPA runs end-to-end
without a backend. `make mock-api` still proxies to Prism against the OpenAPI
file for integration work.

## Why

The P0 scope is 47 features over 13 surfaces in 10 working days. The repo had a
`<h1>Utinix AI</h1>` stub for chat. Neither the plan nor the mockup nor the
contract could drive forward until all three met in the same place. This PR
puts them there.

## What ships

### Scaffold (`web/chat/`)
- Providers: Settings, Theme, Auth, Chat, Notistack, Breakpoints, SettingsPanel
- Main layout: Rail / SectionPanel / Topbar / CommandPalette / WorkspaceSwitcher /
  NotificationsMenu / AvatarMenu / ThemeToggler / Breadcrumbs
- Section layouts: Chat / Project / Assistant / Agent / Knowledge
- Routes: every mockup route registered, lazy-imported; see `src/routes/paths.ts`
- Theme: MUI 9 factory keyed off `utinixColors[Dark]`, overrides for Button/Card/
  Dialog/Drawer/TextField/Chip

### Chat core
- `HomePage`, `ConversationPage`, `ChatListPage`, `ChatListArchivedPage`
- Composer with attach menu, tools menu, model dropdown, assistant picker,
  research toggle, slash-prompts palette
- Message list with typed block renderers for 30 block types (see
  `src/components/blocks/`)
- Source drawer, feedback modal, artifact panel, bulk actions bar, chat row menu
- Diff computed client-side (`src/lib/diff.ts`), no `dangerouslySetInnerHTML`

### Non-chat surfaces (list + detail, mock-backed)
Projects, Artifacts, Assistants, Agents, Tasks, Knowledge, Connectors,
Scheduled, Settings — each with the primary list view and the primary detail
view wired to MSW handlers. Settings has 10 sub-sections.

### Services
- `services/axios/client.ts` — `withCredentials:true`, no Authorization header
  (BFF cookie, I-3). On 401, dispatches `window:utinix:unauthorized`.
- `services/swr/fetcher.ts` — SWR-shaped, throws typed `ApiError`.
- `services/sse/consume.ts` — streaming consumer, 80 LOC, `Last-Event-ID`
  reconnection aware.
- `services/api/*` — hand-rolled per-area modules; typed to `services/api/types`.
  Matches the admin app's existing pragmatic deviation. Will be replaced by
  the generated client once `make contracts` lands.

### Mocks (`src/mocks/`)
- Handlers for every endpoint in the OpenAPI
- Scripted SSE stream in `handlers/stream.ts` that walks the frozen 12-event
  union and renders every one of the 30 block types at least once
- Seed data ported from `utinix-mockups/utinix-chat/js/data.js`, `data2.js`,
  `examples.js` — Indian DISCOM flavor throughout
- `VITE_FEATURE_MOCK=1` toggles the worker

### Contracts
- `contracts/openapi/chat.yaml` — expanded to full chat surface
- `contracts/blocks/{paragraph,list,heading,table,code,callout,source-chips,notice,status-line,action,followups}.schema.json` — P0 schemas
- `contracts/blocks/catalogue.md` — what's schema'd + what still needs it

## Waivers (all tracked in ADR 0019, lapse per follow-up PRs)

| Rule | Why waived | Lapses when |
|---|---|---|
| PR ≤400 lines | Scaffold can't ship in chunks without blocking P0 schedule | This PR merges |
| DNR-06 (hidden, not mocked) | Non-P0 surfaces ship under `VITE_FEATURE_MOCK=1`, default **off in prod builds** | Each feature-ID lands, flag flipped per-area |
| Generated client only | Matches admin's existing pragmatic deviation | `make contracts` pipeline lands |
| Design-system frozen | `@utinix/design` tokens v0.1 lands with this PR | — (tokens become new baseline) |

## Rules kept

- No `localStorage`/`sessionStorage` (I-3). Settings read/write `/me/appearance`.
- No `dangerouslySetInnerHTML`. Paragraph blocks parse `[cite ref=N]` tokens into
  typed React trees with `<CiteButton/>` inlines. MR-37 fallback for unknown types.
- No `console.*`. `src/lib/log.ts` is a typed no-op until Pulse lands the real
  sink.
- Identity only from `/me` cookie (I-2). No request carries a `user_id`.
- Noto fonts in the stack (DNR-103). **Woff2 files land in a follow-up PR** —
  current fallback is system UI.
- Axe accessibility: planned follow-up pass; the scaffold doesn't add any
  dangerously inaccessible patterns, but a zero-serious violation audit is a
  separate PR before P0 completes.

## Known follow-ups (tracked by ADR 0019 §Follow-ups)

1. `make contracts` pipeline (bedrock) — generates TS from the OpenAPI, moves
   chat off hand-rolled `services/api/*`.
2. Noto woff2 files bundled into `@utinix/design`.
3. Axe pass across every new route.
4. Per-area feature-ID PRs that flip surfaces off the mock flag.
5. Reconcile two small SSE naming drifts between mockup and frozen contract.
6. `useRef`-ify streaming state in `ChatProvider`.
7. `useCallback`-wrap context dispatchers.
8. Subscribe Topbar to the `utinix:open-palette` CustomEvent so global `Ctrl+K`
   opens the command palette.
9. Flesh out 20 remaining block JSON schemas (listed in `contracts/blocks/catalogue.md`).

## How to run

```bash
pnpm install
pnpm --filter @utinix/chat dev            # http://localhost:5173
# (one-time) pnpm --filter @utinix/chat exec msw init public --save
```

## Review guide

The PR is big by design — reviewers should split as follows:

| Reviewer | What to look at |
|---|---|
| Lead | ADR 0019, waivers, PR size approval |
| Converse chat (Ajith) | Everything under `web/chat/` |
| Converse admin (Joel) | `@utinix/design` tokens v0.1, `web/chat/package.json` deps |
| Weave (Madhan) | `contracts/openapi/chat.yaml`, `docs/plans/04-chat-api-inventory.md` §16 open questions, `contracts/blocks/` |
| Shield (Kartick) | `components/blocks/NoticeBlock.tsx`, PII handling in uploads, approval endpoints wiring |
| Design leads | Theme palette + Noto font stack + the main-layout shell |

## Co-authored-by

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
