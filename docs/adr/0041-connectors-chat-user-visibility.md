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
- 400-line cap: read routes + `GET /capabilities` entry + state table migration in one PR;
  OAuth connect/disconnect/reconnect in a second; per-tool policy in a third.
- Custom connectors (`POST /connectors`) are an admin flow (an org owner adds a tenant-scoped
  OAuth app). Chat users never create them; the route 403s for a non-admin.

## Decision

Seven routes, grouped by scope:

- **Read, every signed-in user:**
  - `GET /api/v1/connectors[?category=<str>]` → the connector catalogue: the connectors the
    org has enabled (`conduit.connector_type` table seeded from a YAML of built-in
    connectors + any `createCustomConnector` rows), joined with the caller's own link state
    (`connected` | `disconnected` | `needs_reconnect` | `never_connected`). Each entry
    carries its tool list with per-tool policy for the caller.
  - `GET /api/v1/connectors/{id}` → one connector's detail with the same join.
  Both routes 403 the whole response when the org has disabled connectors.
- **Write, every signed-in user, OAuth:**
  - `POST /api/v1/connectors/{id}:connect` → starts a PKCE flow. The server mints a
    `state` nonce (≥128 bits, hashed, ADR 0025 pattern), stores `(user_id, connector_id,
    state_hash, created_at)` with a 10-minute TTL, and returns `redirectUrl` (the provider's
    consent URL with the PKCE challenge) plus `state`. The browser navigates there; the
    callback lands at `/api/v1/connectors/callback` (the one new unversioned-at-this-layer
    route) which exchanges the code via Conduit, stores the refresh and access tokens in
    Vault (ADR 0025), and redirects back to `/connectors/{id}`.
  - `POST /api/v1/connectors/{id}:disconnect` → revokes tokens at the provider (best effort)
    and marks the link `disconnected`. Tokens stay in Vault for the audit retention window
    (I-11), then purge.
  - `POST /api/v1/connectors/{id}:reconnect` → same as `connect` but keeps the per-tool
    policy rows across the OAuth cycle.
- **Write, every signed-in user, per-tool:**
  - `PATCH /api/v1/connectors/{id}/tools/{toolKey}` with `{ policy: always | ask | blocked }`
    writes `conduit.user_tool_policy(user_id, connector_id, tool_key, policy)`. Default when
    a row is missing: `ask`.
- **Write, admin-only:**
  - `POST /api/v1/connectors` → `createCustomConnector` for an org owner only; writes a new
    `conduit.connector_type` row with an org-provided client id and the secret path in
    Keystone's vault, never in Postgres. 403 for any other caller.

- **Capability flag.** `connectors` in `GET /api/v1/capabilities`. Off, the rail item hides
  and routes redirect (same pattern as `artifacts`, ADR 0029).
- **Where state lives.** Three new tables in `conduit` schema:
  - `conduit.connector_type(id, category, display_name, tool_schema, client_id_secret_path,
    scopes[], auth_kind, enabled)` — row per connector the org serves.
  - `conduit.user_connector(user_id, connector_type_id, state, provider_account_sub,
    linked_at, last_refresh_at)` with RLS so a user sees only their own rows.
  - `conduit.user_tool_policy(user_id, connector_type_id, tool_key, policy)` same RLS.
  Token rows live in Vault per ADR 0025 and are not duplicated here; `conduit.user_connector`
  carries the display state only.
- **Logs.** Counts per route, the connector's `id`, the state transition
  (`connected → disconnected`); never the OAuth `state`, the code, the tokens, the provider's
  subject, the email, or the scopes the user granted (I-1).

## Alternatives considered

| Option | Why not |
|---|---|
| One table joining user, connector type and tokens | Tokens live in Keystone/Vault per ADR 0025 for a reason: they are the most sensitive row in the DB and have a different backup/access profile. Splitting state (here) from tokens (there) matches that boundary. |
| Hand the browser a short-lived code to exchange for a token client-side | Breaks I-3. The browser never holds a provider token. |
| Omit `state` from the connect response and track it server-side only | The screen uses the state nonce to correlate the redirect-back; returning it is standard OAuth PKCE and does not reveal more than the provider already does in its callback URL. |
| Let each connector type own its tables | More tables, same constraints repeated. One state table is enough until a connector needs a unique column (e.g. per-provider cursor). |
| Open `createCustomConnector` to any user | The client secret belongs to the org, and a custom connector's scopes bind every user it serves. This has to go through an admin and is already carved out as 403 above. |

## Switch trigger

Revisit when:

- An org-level, admin-provisioned shared connector arrives (separate ADR; new owner field on
  `user_connector`, separate `org_connector` table, different token owner).
- A non-OAuth auth kind lands (API key, mTLS). The connect flow then branches on
  `connector_type.auth_kind`.
- A connector needs provider-side session state the chat user must act on (e.g. a webhook
  subscription that only the provider can revoke).

## Consequences

- Three PRs land the screen: read + capability + schema; OAuth connect/disconnect/reconnect;
  per-tool policy. The migration adds all three tables in PR 1 with the write routes landing
  in PR 2 and 3. Read-only PR 1 keeps the screen functional even without any linked account.
- Custom-connector creation goes through the admin console; the admin flow is its own PR and
  its own route surface beyond this ADR.
- A disconnected user's tokens are revoked at the provider on best-effort; a provider that
  refuses the revoke still marks the link `disconnected` for the user, and audit records
  both the attempt and the outcome. Tokens then follow the retention rule in ADR 0025.
- The OAuth state table needs a retention sweep (`state_hash` rows past TTL are expunged
  nightly). The sweep job joins Pulse's maintenance cron, not this ADR's scope.
- Per-tool policy writes do not need four-eyes (the user is choosing what the agent may do
  on their own behalf, not changing an org policy).
