# 0039. `/me/usage`: counts from Vault, limits from one policy row

- Status: Proposed
- Date: 2026-12-29
- Owner: Weave (Madhan) + Vault (Indra)
- Reviewers: leads, Shield + Proof (Kartick), Keystone (Rajesh)

## Context

`contracts/openapi/chat.yaml` has `GET /api/v1/me/usage` returning
`Usage { messages: UsageCell, research: UsageCell, files: UsageCell, topAssistantId: string }`
where `UsageCell = { used: integer, limit: integer }`. The chat user's Settings → My usage
screen reads it and displays it; it never writes.

Today only `GET /api/v1/me` is implemented (`backend/src/utinix/api/auth.py`). Nothing under
`/me/*` else exists. No table counts a user's consumption; Conduit's `request_log` (ADR 0033)
is org-wide and per-model, not per-user, and Pulse carries no identity (I-1). The screen is
blocked on backend data.

Forces:

- I-1: counts are metadata, never text. Aggregation reads row counts and `assistant_id`, never
  the message body.
- I-2: the caller's own counts only. Identity from the verified session, never from a request
  parameter.
- I-5: filtered in SQL under the session user's `utinix_api` role, so a wrong principal fails
  closed to a 403 before any count is read.
- 400-line cap: one route + one Vault port method + one migration + unit tests.
- Deep-research is P1. The `research` cell exists in the contract today but no lane tags a
  message as research yet.
- "My usage is an information-only screen": it reads limits, does not enforce them. Rate
  enforcement stays with Conduit's gateway policies (POL-GW-01).

## Decision

Four open questions, settled:

1. **What counts as `research.used`.** A message routed through the deep-research lane, when
   that lane ships. Until then the value is `0`, not a lie: deep research runs no code paths
   that record it. Weave stamps `conversation.message.lane = 'research'` when the lane lands;
   the count SQL changes from `WHERE FALSE` to `WHERE lane = 'research'` at that point and the
   ADR amends with the switch date.
2. **What counts as `files.used`.** Chat attachments uploaded by the user this period, from
   `conversation.attachment` (migration 0020). Knowledge-ingestion uploads belong to the
   Knowledge collection owner and are counted on the admin Knowledge screen (ADR 0040), not
   here.
3. **Where limits live.** One row of a new `ops.user_usage_policy` table, admin-only (seeded
   from a migration default; changes need the four-eyes `ChangeRequest` of ADR 0024). Columns:
   `messages_per_month, research_per_month, files_per_month`, each a nullable `bigint`
   where `NULL` means no limit. The `UsageCell` schema in `contracts/openapi/chat.yaml`
   has `required: [used, limit]`, so omitting the field would break the contract: this ADR
   amends `chat.yaml` to make `limit` optional (`required: [used]`) and documents the
   nullable sentinel there. Not a per-user table. When per-user plans arrive they get
   their own ADR.
4. **Time window.** Calendar month in Asia/Kolkata (`IST`). The SQL casts
   `conversation.message.created_at AT TIME ZONE 'Asia/Kolkata'` and compares its `date`
   against the period boundary — `conversation.chat` has no `created_local_date` column and
   none is added, since the cast is pushed into the index-scanning query and deterministic
   under RLS. Resets at the 1st of each month. Not a rolling 30 days (reset dates are
   easier to reason about and to show on the screen).
5. **`topAssistantId`.** SQL aggregate over `conversation.message` rows the user wrote in the
   period, grouped by `conversation.chat.assistant_id`, ordered by count desc then
   `MAX(created_at)` desc. Omitted when there are no messages in the period.

Implementation layout:

- **Vault.** A new port `UsageRepository` in `utinix.vault.ports` with one method
  `get_usage(requester, period: IstMonth) -> UsageTotals`. The SQL is one `SELECT` with four
  subqueries (three counts + the top assistant), under RLS so a wrong user reads nothing. The
  `limit` fields come from the policy row, read by the same function.
- **Migration.** One new migration chained after main's head at merge time (`0034_collection_settings`
  on 30 Dec; re-chain to whatever is at HEAD when the PR goes in): creates
  `ops.user_usage_policy` as a single-row table with the three nullable-`bigint` columns
  plus an `updated_at`/`updated_by` audit pair, and seeds the row with `NULL` values (no
  limit). The API omits the `limit` field on cells whose policy value is `NULL`; the
  `chat.yaml` `UsageCell` required-list is loosened to match.
- **API.** A new `backend/src/utinix/api/me.py` with the single route; wires
  `UsageRepository`; returns the `Usage` struct, omitting `topAssistantId` when empty.
- **Tests.** Unit tests for the SQL on a Testcontainers Postgres (fixtures: two users, a
  handful of messages across two assistants, one period boundary); contract test that the
  shape matches `Usage`.

## Alternatives considered

| Option | Why not |
|---|---|
| A per-user `ops.user_quota` table | Real quotas need admin UI, four-eyes writes (ADR 0024) and audit. Defer. A single policy row fits today's fleet-admin usage and is one migration. |
| Aggregate counts from Pulse or Conduit `request_log` | Breaks I-1 for Pulse (no identity in telemetry) and `request_log` is org-wide. Vault owns identity; Vault owns these counts. |
| Mix knowledge uploads into `files.used` | The chat user does not own them; the Knowledge owner does. Showing them on the chat user's screen conflates two different numbers. |
| Rolling 30 days instead of calendar month | Harder to explain on a screen ("used 45/50 — reset when?") and needs a continuous recompute. The month reset date is readable. |
| Stub the whole endpoint with zeros until the data model is agreed | Zero `messages.used` is a visible lie; users have been chatting since P0. Count what we can count; be honest about what we cannot. |

## Switch trigger

Revisit when any of these holds:

- The deep-research lane ships (`research.used` stops being zero; SQL changes).
- Per-user plans arrive (the single policy row gives way to a quota table and an admin UI).
- The screen grows beyond information-only (e.g. a "request more messages" flow writes to
  `ActionRequest` per ADR 0024).

## Consequences

- One ADR + one PR (≤ 400 lines) unlocks the Settings → My usage screen.
- Limits are shown but not enforced here; enforcement remains Conduit's gateway rate limits
  (POL-GW-01, #576). The admin changes limits via a `ChangeRequest`, same as other policy
  values.
- `research.used = 0` appears next to `messages.used = N` until the lane lands. Screen copy
  should name this: "Deep research is not yet turned on." The ADR records this as a known
  presentation detail, owned by Converse chat.
- `/me/profile`, `/me/appearance`, `/me/notifications`, `/me/memory`, `/me/styles` follow the
  same route-in-`me.py` + Vault port pattern in later PRs. Each is its own ADR only if its
  data model is not obvious; routine pass-through routes do not need one.
- A later migration that changes the policy row's columns needs a four-eyes `ChangeRequest`
  and amends this ADR.
