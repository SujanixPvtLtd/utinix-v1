# contracts/

The source of truth for every interface between workstreams. Code follows contracts, never
the other way round.

| Path | What | Generated into | Owners |
|---|---|---|---|
| `openapi/chat.yaml` | `/api/v1` (staff chat) | `web/shared` TS client, `backend/.../contracts/generated` | Weave + Converse chat |
| `openapi/admin.yaml` | `/admin/v1` (console) | same | Weave + Converse admin |
| `sse/events.schema.json` | The 12-event SSE union | TS types, Pydantic models | Weave + Converse chat |
| `blocks/*.schema.json` | The 29 message block types | TS types, Pydantic models | Weave + Converse chat |
| `policy/*.schema.json` | The 74 policy objects (defaults, bounds) | Admin forms render from these | Shield/Proof + Converse admin |

## Rules

1. **Contract PR first.** Change the contract in its own small PR; both sides build against it
   (the web apps against a Prism mock server) until the endpoint lands.
2. **Generated, never hand-written.** `make contracts` regenerates clients and models. CI fails if
   generated files differ from a fresh generation.
3. **Breaking changes are explicit.** `oasdiff breaking --fail-on ERR` runs against `main`, plus a
   JSON Schema diff. A breaking change needs the `breaking` label and an ADR.
4. **Conventions.** Cursor pagination; `Idempotency-Key` on mutating calls; `ETag`/`If-Match` on
   updates; errors are `application/problem+json` with a stable `code`; no `user_id` in any request.
5. **Event envelope.** Every SSE event carries `seq`, `message_id`, `ts`. Unknown block types render a
   safe fallback. The UI never renders model-supplied HTML.
