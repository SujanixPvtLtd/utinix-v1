# 0041. `/api/v1/connectors`: chat-user connector listing and OAuth linking

- Status: Proposed
- Date: 2026-12-29
- Owner: Conduit (Dasharatha) + Weave (Madhan)
- Reviewers: leads, Keystone (Rajesh), Shield + Proof (Kartick)

## Context

`contracts/openapi/chat.yaml` has six `/connectors/*` routes (list, get, connect, disconnect,
reconnect, patch tool policy) plus `POST /connectors` for custom connectors. The chat-user
screen at `web/chat/src/pages/ConnectorsPage.tsx` is written and mocked; no backend route
exists. ADR 0025 (connector token storage) covers how tokens are stored and revoked; this ADR
covers what the chat user sees, how they link an account, and how per-tool policy is kept.

Forces:

- I-3: no token reaches the browser. The connect flow returns a server-generated redirect
  URL (the provider's OAuth consent page) and a state nonce; the callback hits the BFF, which
  stores the token in Vault (ADR 0025) and returns the user to the screen via a session
  cookie. The front end never holds a bearer or refresh token.
- I-2: a connector is scoped to the session user (user-level OAuth). Admin-provisioned
  org-level connectors exist in a separate ADR and their tokens sit in a different row with a
  different owner.
- I-5: `list` and `get` return only the caller's own connectors plus the catalogue of
  connectors the org has enabled. Another user's link never appears.
- I-10: the OAuth state nonce is ≥128 bits, stored hashed with its TTL, matching the
  share-token pattern.
- 400-line cap: read routes + `GET /capabilities` entry in one PR; OAuth
  connect/disconnect/reconnect in a second; per-tool policy in a third.
- Custom connectors (`POST /connectors`) are an admin flow (an org owner adds a tenant-scoped
  OAuth app). Chat users never create them; the route 403s for a non-admin.

## Decision

Seven routes, grouped by scope:

- **Read, every signed-in user:**
  - `GET /api/v1/connectors[?category=<str>]` → the connector catalogue: the connectors the
    org has enabled (`integration.connector` rows with `enabled = true`, migration 0017),
    joined with the caller's own link state (`connected` | `expired` | `error` |
    `never_connected`, mapped from `integration.connection.status`). Each entry carries its
    tool list with per-tool policy for the caller.
  - `GET /api/v1/connectors/{id}` → one connector's detail with the same join.
  Both routes 403 the whole response when the org has disabled connectors.
- **Write, every signed-in user, OAuth:**
  - `POST /api/v1/connectors/{id}:connect` → starts a PKCE flow. The server mints a
    `state` nonce (≥128 bits) and keeps it in an opaque, server-side signed session cookie
    (same signing material as the BFF session cookie) with a 10-minute TTL — no new table —
    and returns `redirectUrl` (the provider's consent URL with the PKCE challenge) plus
    `state`. The browser navigates there; the callback lands at
    `/api/v1/connectors/callback` which verifies the cookie's `state_hash` against the
    query `state`, exchanges the code via Conduit, stores the refresh and access tokens
    in Vault (ADR 0025), and redirects back to `/connectors/{id}`.
  - `POST /api/v1/connectors/{id}:disconnect` → revokes tokens at the provider (best effort)
    and transitions `integration.connection.status` to `revoked`. ADR 0025's CHECK
    constraint clears the sealed `access_token` and `refresh_token` on that transition, and
    the `revoked_at` / `revoked_by` columns carry the audit anchor — no separate retention
    window keeps tokens past the revoke, aligning with ADR 0025.
  - `POST /api/v1/connectors/{id}:reconnect` → same as `connect` but keeps the per-tool
    policy rows across the OAuth cycle.
- **Write, every signed-in user, per-tool:**
  - `PATCH /api/v1/connectors/{id}/tools/{toolKey}` with `{ policy: always | ask | blocked }`
    writes `integration.tool_policy(org_id, connector_id, tool, owner_user_id, policy,
    set_by)` with `owner_user_id = <caller>` (migration 0018). Default when no row exists:
    **deny** (fail closed — migration 0018 is explicit that no row means the gate denies).
    The UI shows the state as "ask" and prompts on first use; "ask" is written as an
    explicit row the first time the user is prompted. `blockedByAdmin` is reserved for
    org-wide rows an admin sets and is never written through this chat-user route.
    **Per-tool `always` never skips the I-8 ActionRequest gate for write-capable tools
    (ADR 0024): the Weave `effect_class` tagging still runs and a write tool opens an
    ActionRequest regardless of the user's `always` choice.**
- **Write, admin-only:**
  - `POST /api/v1/connectors` → `createCustomConnector` for an org owner only; writes a new
    `integration.connector` row (kind `oauth_api`) with an org-provided client id and the
    secret path in Keystone's vault, never in Postgres. 403 for any other caller.

- **Capability flag.** `connectors` in `GET /api/v1/capabilities`. Off, the rail item hides
  and routes redirect (same pattern as `artifacts`, ADR 0029).
- **Where state lives.** Reuses the `integration.*` tables from migrations 0017 and 0018 —
  no new schema:
  - `integration.connector(id, org_id, slug, display_name, kind, enabled, …)` — row per
    connector the org serves (migration 0017).
  - `integration.connection(id, org_id, connector_id, owner_user_id, status, token_epoch,
    access_token, refresh_token, scopes[], connected_at, revoked_at, …)` with RLS so a
    user sees only their own rows (migration 0017). The chat-user screen reads the
    caller's own row; its `status` maps to the UI's four states, and the sealed tokens
    live here per ADR 0025.
  - `integration.tool_policy(id, org_id, connector_id, tool, owner_user_id, policy,
    set_by, …)` with RLS (migration 0018). Chat-user rows have `owner_user_id = <caller>`
    and policy `always | ask | blocked`.
  Catalogue metadata the chat-user screen needs beyond `integration.connector`'s columns
  (per-connector tool schema, OAuth scopes list, auth kind, category) is read from the
  connector-registry YAML Conduit already holds in config, not a new table.
- **Logs.** Counts per route, the connector's `id`, the state transition
  (`connected → disconnected`); never the OAuth `state`, the code, the tokens, the provider's
  subject, the email, or the scopes the user granted (I-1).

## Alternatives considered

| Option | Why not |
|---|---|
| Hand the browser a short-lived code to exchange for a token client-side | Breaks I-3. The browser never holds a provider token. |
| Omit `state` from the connect response and track it server-side only | The screen uses the state nonce to correlate the redirect-back; returning it is standard OAuth PKCE and does not reveal more than the provider already does in its callback URL. |
| A new `integration.oauth_state(user_id, connector_id, state_hash, created_at)` table | One more table with a TTL and a nightly sweep for a value that only needs to survive the redirect round-trip. A signed, short-TTL session cookie carries the same guarantee with no schema. |
| Open `createCustomConnector` to any user | The client secret belongs to the org, and a custom connector's scopes bind every user it serves. This has to go through an admin and is already carved out as 403 above. |

## Switch trigger

Revisit when:

- An org-level, admin-provisioned shared connector arrives (separate ADR; the existing
  `integration.connection.owner_user_id` becomes NULL for org-wide rows and token access
  takes a different RLS predicate).
- A non-OAuth auth kind lands (API key, mTLS). The connect flow then branches on
  `integration.connector.kind` (already `mcp | oauth_api | portal`).
- A connector needs provider-side session state the chat user must act on (e.g. a webhook
  subscription that only the provider can revoke).

## Consequences

- Three PRs land the screen: read + capability; OAuth connect/disconnect/reconnect;
  per-tool policy. No migration is needed — `integration.connector`, `integration.connection`
  and `integration.tool_policy` (migrations 0017 and 0018) already exist on main. Read-only
  PR 1 keeps the screen functional even without any linked account.
- Custom-connector creation goes through the admin console; the admin flow is its own PR and
  its own route surface beyond this ADR.
- A disconnected user's tokens are revoked at the provider on best-effort; a provider that
  refuses the revoke still transitions `integration.connection.status` to `revoked` for the
  user, which clears the sealed tokens per ADR 0025's CHECK constraints. Audit records both
  the attempt and the outcome (the `revoked_by` / `revoked_at` columns are the anchor).
- No OAuth state table and no retention sweep: the `state` nonce rides in a signed
  session cookie with a 10-minute TTL, verified against the callback's query value.
- Per-tool policy writes do not need four-eyes (the user is choosing what the agent may do
  on their own behalf, not changing an org policy). But `always` is a convenience on the
  consent prompt, not a bypass: a tool whose `effect_class` is a write still opens an I-8
  ActionRequest (ADR 0024) and waits for approval, whatever the user's per-tool policy says.
