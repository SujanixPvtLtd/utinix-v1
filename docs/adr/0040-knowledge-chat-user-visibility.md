# 0040. `/api/v1/knowledge`: what the chat user sees and may do

- Status: Proposed
- Date: 2026-12-29
- Owner: Vault (Indra) + Weave (Madhan)
- Reviewers: leads, Lens (Narasimha), Shield + Proof (Kartick), Converse chat (Ajith)

## Context

`contracts/openapi/chat.yaml` has seven `/knowledge/*` routes (list, get, search, upload,
suggest, review, requestAccess). The chat-user screen at `web/chat/src/pages/KnowledgePage.tsx`
is written and mocked; no backend route exists today, so the real screen cannot render. The
admin console has its own, richer Knowledge screens on separate routes (`/admin/*`); this ADR
covers only the chat-user view.

The underlying store is Vault's `knowledge.collection` and `knowledge.document_version`, with
audience-group row-level security already enforced inside `retrieval.search_chunks()` (ADR
0006). A chat user sees a collection when the collection's `default_audience` intersects the
user's `groups` from the verified session (I-2, I-5). Masking at ingress removed PII from
chunk content (I-6, ADR 0007); the search result that the screen shows is already masked.

Forces:

- I-5: every leg of this (list, get, search, docs, suggest, review, requestAccess) filters by
  the audience × session groups overlap in SQL. The API never carries a principal from the
  request body.
- I-6: `search` returns chunks straight from `retrieval.search_chunks()`; nothing is
  re-fetched from source files on the read path, so the "unmask path" that I-6 forbids is not
  reachable from here.
- I-1: findings and audit rows name document ids and clause anchors, never content.
- 400-line cap: read routes (list + get + search) in one PR; writes (suggest + review +
  requestAccess + upload) in follow-ups. Upload (`addKnowledgeDoc`) belongs to the Knowledge
  owner's flow, not the chat user's.
- The admin console has a richer view with per-collection docs, recalculating recall, retry
  of failed jobs. None of that leaks here.

## Decision

Seven routes, grouped by role and by ADR scope:

- **Read, every signed-in chat user (this ADR, implemented in #709):**
  - `GET /api/v1/knowledge` → every collection the caller can read. #709 landed this with a
    `KnowledgeReader` port that resolves `role` to `owner | reader` only: `owner` when the
    user is the collection's `knowledge.collection.owner_user_id` (migration 0006, a global
    role via `ops.has_role`), `reader` when they have an audience match. A collection the
    user has neither owns nor matches is never listed — listing it would leak existence to a
    cross-group probe (I-5). **No `editor` role in P0**: migration 0006 has no
    collection-scoped `knowledge_editor` grant table; a per-collection editor needs a new
    `knowledge.collection_editor` table in a follow-up migration and is out of scope here.
    `usedBy`, `sources`, `reviewCount` and `mySuggestions` come from Vault aggregates
    described below.
  - `GET /api/v1/knowledge/{id}` → the same view for one collection. 404 when the collection
    exists but has no audience match, so cross-group probes look identical to misses (I-5).
  - `GET /api/v1/knowledge/{id}/search?q=...` → calls `retrieval.search_chunks()` under the
    session user, cap at 20 hits, no rerank (the screen's search is one click; the chat lane
    does the rerank). Returns breadcrumb + snippet + document id + version id.
- **Read, same scope, but filtered:**
  - `GET /api/v1/knowledge/{id}/docs` → documents visible to the caller. For a `reader`:
    every effective version. For an `owner`: effective + draft/held versions they may act
    on (ADR 0032).
- **Writes, deferred to follow-up PRs (listed here so one ADR covers the screen):**
  - `POST /api/v1/knowledge/{id}/docs:suggest` — chat user uploads a file as a suggestion
    (Lens ingests, parks under `suggested`, the Knowledge owner decides). `reader` only;
    refuses when the user is already the owner (they upload directly).
  - `POST /api/v1/knowledge/{id}/review/{did}` — owner decides on a suggestion.
    `knowledge_owner` only; `self_approval` applies (I-9 four-eyes — changing what a
    knowledge library holds is a policy change, not an action).
  - `POST /api/v1/knowledge/{id}:requestAccess` — opens an `ActionRequest` (ADR 0024) for the
    collection owner. **The route still runs an audience-existence check**: the caller
    must be able to name the collection by a token they obtained out of band (an invite
    link or a direct URL someone shared); the response is a uniform `202 Accepted` whether
    the collection exists or not, so the route can't be used to enumerate which collections
    the org holds. Without this check, `requestAccess` would be a probe for collection ids
    (I-5 leak).
  - `POST /api/v1/knowledge/{id}/docs` (full upload) — admin-only in P0 (I-9 four-eyes:
    changing what a knowledge library holds is a four-eyes policy change, as ADR 0028
    treats library-add; the chat-user equivalent is `:suggest`, which routes through the
    knowledge owner's I-9 approval). The route exists in the contract and the admin
    console uses it.

- **Vault ports.** The read half (`list_collections`, `get_collection`) lives on the
  `KnowledgeReader` port in `utinix.vault.ports` added by #709. The write half
  (`list_docs`, `suggest_doc`, `review_doc`, `request_access`) lands on a follow-up
  `KnowledgeWriter` port in PRs 2 and 3; `search` reuses `retrieval.search_chunks()`
  directly through the existing `RetrievalPort`.
- **Role derivation.** `KnowledgeRole = owner | reader`; resolved in SQL against
  `knowledge.collection.owner_user_id` (migration 0006, `knowledge_owner` is a global
  role via `ops.has_role`) and a `default_audience × session groups` overlap. No
  collection-scoped editor grant exists in P0. The role is resolved inside the read SQL
  (same discipline as `retrieval.search_chunks()`, ADR 0006); no code path recomputes it
  in Python.
- **`mySuggestions` and `reviewCount`.** Aggregates on a new `knowledge.suggestion` row
  (document version with status `suggested`): `mySuggestions` is ids of suggestions I filed,
  `reviewCount` is the number pending review for collections I own.
- **Capability flag.** `knowledge` key in `GET /api/v1/capabilities` (open map, ADR 0029
  pattern). Off, the rail item and route redirect to today's placeholder; on, the screen
  loads real data.
- **Logs.** Counts per route, never query text (`q` is user text, I-1), never document
  titles. Suggestion decisions write an `audit.knowledge_decision` outbox row (ADR 0013).

## Alternatives considered

| Option | Why not |
|---|---|
| One route tree for admin and chat users, with role-based response shaping | The chat user's view is a subset but the admin view carries fields the chat user must not read (ingestion job state, held findings, RLS-unsafe counts). Two trees keep the forbidden fields out of the chat user's response schema entirely. |
| Compute roles in Python from session groups | A second implementation of the SQL rule. The `caller_role` function stays authoritative, same discipline as `retrieval.search_chunks()` (ADR 0006). |
| `GET /knowledge?audience=all` to show inaccessible collections for discovery | Discoverability is a different feature; it needs a separate screen and a separate ADR (what the user may see vs. what they may read). Not shipping it leaves `requestAccess` for ids the user obtained out-of-band. |
| Return 403 on a cross-audience probe | 403 leaks that the collection exists. 404 is indistinguishable from "no such id" (ADR 0006 pattern). |
| Include `addKnowledgeDoc` (full upload) for chat users behind a feature flag | Admin-only in P0 is the simpler rule; `:suggest` covers the chat user's intent. Switching later is a route-level grant, not a schema change. |

## Switch trigger

Revisit when:

- A chat-user "discover other collections I cannot read" flow lands (changes `list` and
  `get`).
- Per-collection editor role becomes a per-collection ACL rather than a workspace role.
- The suggestion flow grows a second reviewer (the current `review` is one owner's decision).

## Consequences

- Three PRs land the whole screen:
  1. Read routes + `KnowledgeRepository` + `caller_role` SQL + capability (this ADR's core).
  2. `:suggest` and `:requestAccess`.
  3. `/review/{did}` and the owner-decision flows.
  The migration for the suggestion state and the `caller_role` function is in PR 1; nothing
  writes to it until PR 2 and 3.
- The admin console's richer Knowledge view stays on its own ADR when it needs one; this ADR
  does not constrain it.
- `/knowledge/{id}/search` returns breadcrumb + snippet + document and version ids, never the
  raw passage used for reranking; the chat lane's search is a separate, richer call made
  during an answer.
- A `requestAccess` filed under a group boundary becomes an `ActionRequest` at the collection
  owner; those are already reviewed on the admin console (ADR 0024).
- Audit rows for `review` and `suggest` write through the outbox; the relay that copies
  outbox rows to `utinix_audit` is still pending as noted in ADR 0032.
