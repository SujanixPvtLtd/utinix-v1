# web/AGENTS.md

Rules for `web/`, on top of the root [AGENTS.md](../AGENTS.md).

## Packages

| Package | What | Owner |
|---|---|---|
| `chat/` | Staff chat SPA (React 19 + Vite) | Converse chat (Ajith) |
| `admin/` | Admin console SPA | Converse admin (Joel) |
| `shared/` | Generated API client, SSE client, block renderers | both |
| `design/` | Tokens, fonts, components. Frozen per phase | both + leads |

## Commands

```bash
pnpm install                # Node 22, pnpm via corepack
pnpm dev:chat | dev:admin   # Vite dev servers on :5173 / :5174, /api proxied to the Prism mock
pnpm typecheck && pnpm lint && pnpm build
```

## Rules

- **Static bundles only.** No Node server in production; no server-side rendering.
- **Generated client only.** Call the API through `@utinix/shared`; never hand-write fetch calls to
  `/api` or `/admin`. Regenerate with `make contracts` after a contract change.
- **No web storage for data or tokens (I-3).** ESLint blocks `localStorage`/`sessionStorage`. Auth is
  the BFF session cookie; the SPA never sees a token.
- **No HTML from the model.** ESLint blocks `dangerouslySetInnerHTML`. Render typed blocks; unknown
  block types render the safe fallback (MR-37).
- **Hidden, not mocked.** A capability that is not built is hidden by its server-side flag, never
  shown with a demo toast (chat DNR-06).
- **Design system changes** go through `design/` and need both app owners plus a lead. Redesigns
  ship only behind flags, after the P1 quality gate.
- **Accessibility.** WCAG 2.2 AA. axe must report zero serious violations on every route you touch;
  every flow works by keyboard. Self-hosted Noto fonts for Indic scripts.
