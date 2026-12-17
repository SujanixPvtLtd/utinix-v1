# Chat SPA — API inventory for the backend / Weave team

Status: **Draft for Weave (Madhan) review.** Generated from `utinix-chat` mockup ⟶
`web/chat/` port. Pair this with `contracts/openapi/chat.yaml` (the formal binding) and
`contracts/sse/events.schema.json` (the frozen streaming schema).

Every endpoint is **cookie-authenticated via `__Host-utinix_session`** (BFF). The SPA
never sees a token (**I-3**). Identity is read only from the session (**I-2**); client
requests never carry a `user_id`. All mutating calls accept `Idempotency-Key`; updates
accept `ETag` / `If-Match`. Errors are `application/problem+json` with a stable `code`.

Base URL: `/api/v1`. Cursor pagination on list endpoints (`?cursor=…&limit=…`). Workspace
scoping: every call is implicitly scoped to the active workspace on the session; the
switcher issues `POST /workspaces/:ws:switch`.

---

## 1. Identity, workspace, capabilities

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/me` | Current user, workspaces available, defaults `{model, style}`, usage, flags |
| `PATCH` | `/me/profile` | Nickname, dept, lang, "what should Utinix AI know about your work?" |
| `GET` | `/me/appearance` | Theme preset, font, text size, enter-to-send, show-thinking |
| `PATCH` | `/me/appearance` | Same body |
| `GET` | `/me/notifications` | Notification prefs matrix (event × channel) |
| `PATCH` | `/me/notifications` | Same body |
| `GET` | `/me/usage` | `{messages:{used,limit}, research:{used,limit}, files:{used,limit}, topAssistant}` |
| `POST` | `/me/limits:request` | `{kind:'messages'\|'research'\|'model', amount, reason}` |
| `POST` | `/me/export` | Export user data as a ZIP |
| `POST` | `/me/chats:deleteAll` | Delete every chat (keeps user, projects, assistants) |
| `GET` | `/workspaces` | Workspaces the current user can switch to |
| `POST` | `/workspaces/:ws:switch` | Rotates session to the chosen workspace |
| `GET` | `/capabilities` | Feature flags + per-workspace policy (Web search on/off, etc.) |
| `GET` | `/models` | Available models with `{id, name, desc, contextLen, enabled}` |

### Starters / home

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/workspaces/:ws/suggestions` | Greeter data: `{starters, recentProjects, recentArtifacts}` |
| `GET` | `/workspaces/:ws/banners` | Banners: maintenance, "reconnect connector", degraded models |

---

## 2. Chats

### 2.1 Chat list

```
GET /chats?ws=&tab=active|archived&starred=&project=in|out|all&q=&cursor=
```
→ `{items: ChatSummary[], nextCursor}`

```ts
interface ChatSummary {
  id: string;
  title: string;
  previewText: string;
  starred: boolean;
  projectId: string | null;
  when: 'today' | 'yesterday' | 'thisWeek' | 'older';
  updatedAt: string;          // ISO
  idleDays?: number;          // if > 83, UI shows "soon-to-archive" warning
  assistantId?: string;
  archived?: { at: string; autoAt: string; auto: boolean };
}
```

### 2.2 Chat details

```
GET /chats/:id → Chat
POST /chats/:id:archive
POST /chats/:id:restore
PATCH /chats/:id            { title?, starred?, projectId? }
DELETE /chats/:id
POST /chats/:id:share       { scope:'invited'|'workspace'|'org', invitees?:UserRef[] }
GET  /chats/:id:export?fmt=md|pdf
POST /chats:bulkMove        { ids:string[], projectId: string|null }
POST /chats:bulkDelete      { ids:string[] }
POST /chats:bulkExport      { ids:string[], fmt:'md'|'pdf' }
```

```ts
interface Chat extends ChatSummary {
  messages: Message[];
  artifactsReferenced: ArtifactSummary[];
}
```

### 2.3 Messages — send (SSE) and mutate

```
POST /chats/:id/messages           (SSE response)
Content-Type: application/json
{
  text: string,
  files: FileRef[],                 // from /uploads
  research: boolean,
  assistantId?: string,
  modelId: string,
  styleId: string,
  connectors: string[],
  showThinking: boolean
}
```

**Streaming response** uses the frozen SSE schema in `contracts/sse/events.schema.json`.
Every event carries `{type, seq, message_id, ts}`; client resumes via
`Last-Event-ID = seq` (5-minute server replay buffer).

Events used by the chat:

| type | Extras | UI effect |
|---|---|---|
| `message.started` | `model_alias`, `assistant_id?` | Reserve the assistant bubble, bind `messageId` |
| `thinking.delta` | `summary` | Thinking panel (summary only — **never raw CoT**) |
| `tool.started` | `call_id`, `tool`, `label` | Step row with a spinner |
| `tool.finished` | `call_id`, `status:'ok'\|'denied'\|'failed'` | Resolve the step |
| `research.step` | `step`, `label` | Append to `rsch.steps[]`, increment counters |
| `text.delta` | `text` | Append to lead paragraph |
| `block` | `block_type`, `block` | Render typed block (see §9); unknown ⟶ **safe fallback** (MR-37) |
| `citation` | `ref`, `document_version_id`, `clause_id`, `title`, `page?`, `quote` | Populate the SRC drawer map |
| `message.completed` | `outcome:'answered'\|'partial'\|'refused'`, `refusal_type?`, `usage?` | Lock the bubble, show follow-up chips |
| `message.stopped` | `reason:'user'\|'timeout'\|'kill_switch'` | Show "Stopped" state |
| `error` | `code`, `retry_after_s?` | Show error block |
| `heartbeat` | — | Keep-alive, no UI |

Follow-up chips are delivered as a `block` event with `block_type: 'followups'`
(`{items: string[]}`); this is a chat-only extension on top of the generic `block` event.

### 2.4 Message control

```
POST   /messages/:mid:stop                               // cancels the stream
PATCH  /messages/:mid                                     { text }                  // edit user msg → truncates tail, re-streams
POST   /messages/:mid:retry                                                         // restreams assistant reply
POST   /messages/:mid:feedback   { thumb:'up'|'down', reasons:string[], note? }
```

### 2.5 Action approvals (write cards inside a message)

```
POST   /messages/:mid/actions/:actionIdx:approve  { fieldOverrides?, secondApproverId? } → { ref, submittedAt }
POST   /messages/:mid/actions/:actionIdx:cancel
PATCH  /messages/:mid/actions/:actionIdx           { fields:[[label,value]] }
```

Approver is **never** the AI (**I-8**). The UI surfaces a second-approver dropdown when
the batch size or risk threshold requires it.

---

## 3. Projects

```
GET    /projects?ws=&tab=mine|shared|archived&q=&cursor=
POST   /projects                              { name, desc, visibility:'invited'|'workspace' }
GET    /projects/:id
PATCH  /projects/:id                           { name?, desc?, instr?, defaultModelId?, allowPublish? }
POST   /projects/:id:archive
POST   /projects/:id:restore
DELETE /projects/:id

GET    /projects/:id/files
POST   /projects/:id/files                      // multipart ⟶ FileRef[]
POST   /projects/:id/files:addFromSource        { source:'sharepoint', path, sync:boolean }
POST   /projects/:id/files:addText              { kind:'text', title, body }
POST   /projects/:id/files:sync                 // kick off SharePoint sync
DELETE /projects/:id/files/:fileId

GET    /projects/:id/members
POST   /projects/:id/members                    { ids:UserRef[]|groupId, role:'owner'|'editor'|'chatter' }
PATCH  /projects/:id/members/:uid                { role }
DELETE /projects/:id/members/:uid

GET    /projects/:id/activity
```

```ts
interface Project {
  id; name; color:'pri'|'sec'|'ok'|'warn'|'err';
  desc: string;
  instr: string;                       // system prompt scoped to the project
  members: UserRef[];
  starred: boolean;
  updatedAt: string;
  capacity: { usedPct: number };       // knowledge storage used
  defaults: { modelId: string; styleId: string };
  allowMemberPublish: boolean;
  files: ProjectFile[];
}
interface ProjectFile { id; name; type:'PDF'|'XLS'|'CSV'|'DOC'|'SP'|'SQL'|'IMG'|'TXT'; size:string; addedBy:UserId; addedAt:string }
```

---

## 4. Artifacts

Artifacts are **created by the stream** as `block.k='art'` references (see §9). The
client never POSTs an artifact directly; it only reads, versions, publishes, shares.

```
GET    /artifacts?ws=&type=&scope=mine|shared|published&q=&cursor=
GET    /artifacts/:id?version=
GET    /artifacts/:id/versions
GET    /artifacts/:id/download?fmt=md|sql|xlsx|docx
POST   /artifacts/:id:publish    { scope:'private'|'workspace'|'org', allowRemix:boolean } → { url, shareId }
POST   /artifacts/:id:share      { invitees, permission:'view'|'comment'|'edit' } → { url }
GET    /artifacts/:id/comments
POST   /artifacts/:id/comments   { body }
```

```ts
interface Artifact {
  id; type:'Document'|'Dashboard'|'Code'|'Diagram'|'App'|'Report';
  title; chatId; projectId: string|null;
  updatedAt; by:UserId;
  visibility:'onlyMe'|'workspace'|'sharedWithN'|'publishedWorkspace'|'publishedOrg';
  versions: number;
  interactive?: boolean;
  lang?: string;
  html: string;   // sanitized, pre-validated — SPA still renders typed (never dangerouslySetInnerHTML)
  code: string;   // source for Source tab
}
```

---

## 5. Assistants (owner-managed)

### 5.1 Gallery & detail

```
GET /assistants?ws=&dept=&q=&scope=all|mine|owned&cursor=
GET /assistants/:id
POST /assistants                        { name, desc, instr, starters, length, lang, collections, tools, publishScope:'me'|'request' }
PATCH /assistants/:id                   // writes to draft
POST /assistants/:id:publish            { comment? } → { releaseGate, liveVersion, pendingAdminItems }
POST /assistants/:id:discardDraft
POST /assistants/:id:tryAsDraft         // spin a chat using the draft version (owner/editor only)
POST /assistants/:id:handover           { toUserId }
POST /assistants/:id:requestPublish     { scope:groupId|'workspace'|'org', note } → { pendingAdminId }
POST /assistants/:id:suggestChange      { reasonCode, details, attach?: FileRef }
```

### 5.2 Setup — Q&A, tests, editors, collections, tools, docs

```
GET /assistants/:id/history
POST /assistants/:id/versions/:v:restore

GET|POST /assistants/:id/tests
POST /assistants/:id/tests:run           → [{id, result:'pass'|'fail'}]

GET|POST|PATCH|DELETE /assistants/:id/qa

POST /assistants/:id/docs                // multipart; ingestion streams at
                                         //   GET /assistants/:id/docs/:docId/ingest/stream
                                         // stages: 'uploading','reading','checking-pii','indexing', final 'live'|'held'|'rejected'
PATCH /assistants/:id/docs/:did          { st:'live'|'superseded', note? }
POST  /assistants/:id/docs/:did:mask     // mask PII and admit
DELETE /assistants/:id/docs/:did

GET|POST|PATCH|DELETE /assistants/:id/collections   // link/unlink knowledge collections

POST   /assistants/:id/tools/:toolKey:toggle      { on:boolean }
POST   /assistants/:id/tools:request              { toolKey, note }

GET    /assistants/:id/editors
POST   /assistants/:id/editors                     { userId }
DELETE /assistants/:id/editors/:uid
```

### 5.3 Release gate shape

```ts
interface ReleaseGate {
  passPct: number;            // must be ≥ 80
  tests: { total: number; passed: number; failed: TestFailure[] };
  leaks: number;              // permission-leak suite, must be 0
  pendingAdminItems: DraftItem[];   // tool access / cross-workspace sharing requiring IT
}
```

---

## 6. Agents

```
GET  /agents?ws=&cursor=
GET  /agents/:id
POST /agents            { name, dept, level:1|2|3|4, trigger, desc, tools, limits, plan, source:'template'|'draft', goalFreeText? }
PATCH /agents/:id       { level, trigger, limits, plan, on }
POST /agents/:id:toggle { on }
POST /agents/:id:run    { test?:boolean }              → { runId }
GET  /agents/:id/runs

GET  /runs/:id
POST /runs/:id:stop
GET  /runs/:id/stream   // SSE: step.update, step.wait, run.complete, limit.breach
POST /runs/:id/steps/:idx:approve   { overrides?, secondApproverId? }
POST /runs/:id/steps/:idx:skip      { reason }
PATCH /runs/:id/steps/:idx          { editedFields }
```

```ts
type AgentLevel = 1|2|3|4;  // 1 Suggest · 2 Approve each · 3 Approve plan · 4 Scheduled w/ IT limits
interface Agent {
  id; name; dept; level: AgentLevel; trigger: string; on: boolean;
  owner: UserId; status:'active'|'draft'|'paused'; desc: string;
  tools: Array<{ system: string; action: string; permitted: 'yes'|'yesWithNotice'|'no' }>;
  limits: { maxSteps: number; maxMinutes: number; maxCostINR: number; maxRecords: number };
  plan: Step[]; runs: number; ok: number; costSavedINR: string;
}
interface Step { title; kind:'read'|'check'|'write'|'think'; tool: string; out: string; detail?: string;
                 state?: 'done'|'running'|'waiting'|'skipped'|'todo' }
interface Run {
  id; agentId; startedAt; startedBy;
  status:'running'|'waiting-for-you'|'completed'|'stopped'|'failed';
  steps: Step[]; used:{ steps:number; minutes:number; costINR:number };
  outputs: Array<{ filename:string; type:string; detail:string }>;
  planOk?: boolean; waitingStepIdx?: number;
  liveStepIdx?: number; note?: string; test?: boolean;
}
```

---

## 7. Scheduled tasks

```
GET    /scheduled?ws=&tab=active|paused
POST   /scheduled               { name, prompt, sched:{repeat,time,tz}, projectId, notify:string[], modelId }
PATCH  /scheduled/:id
POST   /scheduled/:id:toggle    { on }
POST   /scheduled/:id:runNow    → { runId, chatId }
GET    /scheduled/:id/runs
DELETE /scheduled/:id
```

---

## 8. Connectors

```
GET   /connectors?category=
GET   /connectors/:id
POST  /connectors/:id:connect     → { redirectUrl, state }   // SSO redirect
POST  /connectors/:id:disconnect
POST  /connectors/:id:reconnect
PATCH /connectors/:id/tools/:toolKey   { policy:'always'|'ask'|'blocked' }
POST  /connectors                       { name, mcpUrl, auth:'sso'|'none', audience }  // custom MCP
```

```ts
interface Connector {
  id; name; shortName; category:'data'|'documents'|'communication'|'work-tracking'|'custom-mcp';
  status:'connected'|'expired'|'available';
  tone: string; desc: string; custom?: boolean;
  tools: Array<{ tool:string; desc:string; policy:'always'|'ask'|'blocked'|'blockedByAdmin' }>;
}
```

---

## 9. Knowledge collections (workspace-wide)

Distinct from project-local files (§3): these are curated collections owned by a dept.

```
GET /knowledge?ws=&cursor=
GET /knowledge/:id
GET /knowledge/:id/search?q=                     → [{snippet, docId, page, score}]

POST   /knowledge/:id/docs                        // owner/editor; multipart
POST   /knowledge/:id/docs:suggest                 // reader; multipart + reason
PATCH  /knowledge/:id/docs/:did                   { st:'live'|'superseded', note? }
POST   /knowledge/:id/docs/:did:mask
DELETE /knowledge/:id/docs/:did
GET    /knowledge/:id/docs/:did/ingest/stream     // SSE ingestion events + final 'live'|'held'|'rejected'

POST   /knowledge/:id/review/:did                 { decision:'approve'|'reject', comment? }
POST   /knowledge/:id:requestAccess               { reason }

GET|POST|DELETE /knowledge/:id/editors
```

Ingestion SSE event names reuse the generic `block` envelope with a dedicated
`block_type: 'ingest.stage'` (`stage: 'uploading'|'reading'|'checking-pii'|'indexing'`)
and a terminal `message.completed` carrying `outcome:'answered'|'refused'` + a
`refusal_type:'held-pii'|'rejected-quality'` on rejection.

---

## 10. Tasks (workflow approvals)

```
GET  /tasks?inbox=todo|started|done&cursor=
GET  /tasks/:id
POST /tasks/:id:decide           { decision:'approve'|'reject'|'sendBack'|'submit', comment?, choice?, secondApproverId? }

GET  /workflows/forms
GET  /workflows/forms/:i
POST /workflows/forms/:i:start   { fields:{label:value}, attachments:FileRef[] } → { runId }
GET  /workflows/runs
```

```ts
interface WorkflowTask {
  id; kind:'approval'|'input'; title; workflowId; runId;
  dueAt: string; dueSoon?: boolean; fromUserId; role: string;
  summary: string; status:'todo'|'done'; doneAt?: string;
  facts?: [label:string, value:string][];
  checks?: [label:string, result:string][];
  sampleText?: string;                   // drafted reply/notice
  choices?: string[];                    // for kind='input'
  steps: Array<{ name; type:'trigger'|'system'|'ai'|'agent'|'approval'|'task'|'notify'|'wait'|'condition'; state:'done'|'current'|'todo' }>;
}
```

---

## 11. Sources (citations drawer)

```
GET /sources/:id → Source
```

```ts
interface Source {
  id; title: string;
  kind: 'db-table' | 'pdf-project' | 'pdf-attached' | 'sharepoint-doc' | 'knowledge-article';
  via: string;                    // "Billing DB", "Project knowledge", "HR rules and circulars", …
  excerpt: string;                // verbatim span used in the answer (I-4)
  accessOk: boolean;
  retrievedAt: string;
  deepLinkUrl?: string;           // connector-specific open-source link
}
```

---

## 12. Personal data (settings)

```
GET|POST|PATCH|DELETE /me/memory            { text }
POST   /me/memory:clear
GET|POST|PATCH|DELETE /me/styles            { name, sample }
PATCH  /me/styles/:id:default
GET|POST|DELETE /me/prompts                 { name, body }
```

```ts
interface Memory { id; text; addedAt: string; source?: 'manual'|'inferred' }
interface Style  { id; name; desc?: string; builtin?: boolean }
```

---

## 13. Notifications & global search

```
GET  /notifications?unread=
POST /notifications:readAll
POST /notifications/:id:ack
GET  /search?q=&types=chat,project,artifact,connector,assistant,agent,knowledge → ranked items[]

WS   /stream       // live events: notification.new, run.wait, task.wait, connector.expired,
                   //              memory.hint, scheduled.ran
```

---

## 14. Uploads (shared primitive)

```
POST /uploads          multipart; max 100 MB/file; antivirus, PII scan upstream
                       → { fileId, kind, size, name, pii?: { held:boolean, reason?:string } }
```

Returned `FileRef` is what the client passes to chat messages, project files,
assistant knowledge and workflow form attachments.

---

## 15. Block type catalogue (what `event: block` payloads may carry)

The 29-block set is specified in `contracts/blocks/`. The chat SPA renders the
following at launch; **unknown types fall back** to a safe notice (MR-37).

| `block_type` | Payload (abbrev.) |
|---|---|
| `paragraph` | `{ html: string /* cite buttons as safe `[cite ref=N]` tokens, parsed client-side */ }` |
| `list` | `{ ordered: boolean; items: string[] }` |
| `heading` | `{ text: string; level: 2|3 }` |
| `table` | `{ head: string[]; rows: string[][]; foot?: string[] }` |
| `code` | `{ lang: string; code?: string; artifactId?: string }` |
| `callout` | `{ tone:'info'|'warn'|'success'; text: string }` |
| `draft` | `{ title: string; body: string }` |
| `art` | `{ artifactId: string }` |
| `source-chips` | `{ ids: string[] }` |
| `action` | `{ system; title; fields:[string,string][]; state:'pending'|'busy'|'done'|'cancelled'; ref?: string }` |
| `chart` | `{ type:'bar'|'line'|'donut'|'hbar'; title; sub?; unit?; labels?; series?; items?; target?; targetLabel? }` |
| `kpis` | `{ items: Array<{ label:string; value:string; delta?:string; direction?:'up'|'down' }> }` |
| `file` | `{ name; type:FileType; detail:string; csv?: string }` |
| `check` | `{ items: Array<{ label:string; checked:boolean }> }` |
| `quote` | `{ text; cite: string }` |
| `compare` | `{ items: Array<{ title; sub?; winner?:boolean; pros:string[]; cons:string[] }> }` |
| `timeline` | `{ items: Array<{ when; title; detail?; state:'done'|'now'|'next' }> }` |
| `ask` | `{ question: string; options: Array<{ text:string; hint?:string }> }` |
| `kv` | `{ items: [label:string, value:string][] }` |
| `trans` | `{ items: Array<{ lang; text; bcp47; smsParts:number }> }` |
| `email` | `{ to; cc?; subject; body }` |
| `diff` | `{ before: string; after: string }`   /* client renders a word-level diff; no HTML */ |
| `math` | `{ latex: string; where?: string }` |
| `details` | `{ summary: string; blocks: Block[] }` |
| `run` | `{ script: string; lang: string; stdout?: string }` |
| `notice` | `{ kind:'guard'|'error'|'memory'|'notfound'|'info'; text: string }` |
| `photo` | `{ url: string; caption: string }` |
| `flow` | `{ items: Array<{ label; kind?:'decision'|'end'}>; note?: string }` |
| `agentplan` | `{ name; trigger; level:1|2|3|4; goal; steps: [string, 'read'|'check'|'write'|'think'][] }` |
| `followups` | `{ items: string[] }`  /* chip row rendered under the message */ |

---

## 16. Open questions for Weave

1. **SSE event-name drift.** The mockup uses `message.start` / `tool.start`; the
   frozen contract uses `message.started` / `tool.started`. The SPA will honour
   the contract names. Confirm.
2. **Research progress.** Where does `research.step` carry the sources-seen /
   kept / minutes telemetry? Proposal: stream it as `block` events with
   `block_type: 'research.progress'`, keeping the frozen SSE union intact.
3. **Followups and ingest-stage.** Both are proposed as `block` events with
   dedicated `block_type` names so we don't widen the SSE union. OK?
4. **Action approvals.** Confirm the mid-stream cards ride on
   `block` with `block_type: 'action'` and are mutated via the dedicated
   `/messages/:mid/actions/:actionIdx:…` endpoints (not SSE patches).
5. **Permission-leak at list endpoints.** Every list (`/chats`, `/projects`,
   `/artifacts`, `/knowledge`, `/assistants`) is scoped by the retrieval SQL
   (**I-5**). Confirm that the API layer never filters in application code.
6. **Share tokens** carry ≥128 bits of entropy and are stored hashed (**I-10**).
   Confirm the publish/share endpoints enforce this.
7. **Multilingual.** `/messages` accepts user content in any language; `trans`
   block is produced server-side. Does any endpoint expect `Accept-Language`
   routing?
8. **Audit.** Every write endpoint (approvals, publishes, shares, deletions)
   must emit to the audit DB (**CO-10**). Which endpoints does Weave not own?
