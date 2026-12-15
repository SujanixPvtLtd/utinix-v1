# Team guide: where to work, how to work, how a request flows

Read once on day 1. The rules themselves are in [AGENTS.md](../AGENTS.md); this page explains how
twelve people build one product in parallel without blocking each other.

## 1. Where you work

Every layer has one home. Stay inside it; reach other layers only through their ports or contracts.

| Layer | Owner | You write code in | You are a required reviewer for |
|---|---|---|---|
| Converse chat | Ajith | `web/chat/` | `web/chat/`, `web/shared/`, `web/design/` |
| Converse admin | Joel | `web/admin/` | `web/admin/`, `web/shared/`, `web/design/` |
| Weave | Madhan | `backend/src/utinix/{weave,api,agents,notify}/` | those + `contracts/openapi`, `contracts/sse` |
| Lens | Narashimha | `backend/src/utinix/lens/` | `lens/` |
| Vault | Indra | `backend/src/utinix/vault/`, `backend/migrations/` | those + `tests/leak/` |
| Cortex + Forge | Lourdu Raju | `backend/src/utinix/cortex/`, `deploy/cortex/`, `deploy/charts/model-servers/` | those |
| Conduit | Dasharatha | `backend/src/utinix/conduit/` | `conduit/` |
| Keystone | Rajesh | `backend/src/utinix/keystone/` | those + `audit/`, `docs/threat-model/` |
| Shield + Proof | Kartick | `backend/src/utinix/{shield,proof_runtime,policy}/`, `evals/` | those + `contracts/policy` |
| Pulse | Lourdu Raju, Indra | `backend/src/utinix/{pulse,audit}/`, `deploy/observability/` | those |
| Bedrock | Lourdu Raju | `deploy/`, `.github/`, `Makefile`, `backend/src/utinix/config/` | those |
| Relay | Joel, Ajith | `backend/src/utinix/relay/` | `relay/` |

Each layer folder has a `README.md` with its P0 scope, its ports and its first tasks.

## 2. How you work: one feature, start to finish

```
Issue (feature ID + acceptance criteria)
  -> spec comment on the issue (files to touch, contract changes, test list)
  -> contract PR first, if an interface changes            (both sides review)
  -> branch  feat/CH-32-grounded-citations                 (lives <= 2 days)
  -> code + tests against fakes; make fmt; make ci         (green locally first)
  -> PR <= 400 lines, Conventional title, template filled  (pr-size, conventional-title)
  -> CI on the Spark B runner                              (ci-ok)
  -> review by a code owner who is not you                 (CODEOWNERS)
  -> squash merge; branch auto-deleted
  -> signed bundle published; Flux deploys to staging      (nobody deploys by hand)
```

### Working in parallel without waiting

- **Backend to backend:** call the other layer's `ports.py` Protocol. Until it exists, use its
  `fakes.py`. A port change needs approval from both teams.
- **Web to backend:** build against the contract with the Prism mock (`make mock-api`). The
  endpoint is "done" only when the contract test passes against the real server.
- **Anyone to models:** call model aliases (`reason`, `embed`, `rerank`, `guard`) through Cortex.
  Never call a model server directly; only Cortex + Forge deploys models.
- **Anyone to data:** only Vault writes SQL. Ask Vault for a repository method; never query tables.

### Reviewing

- Review within one working day. Approve only what you have read and run.
- An AI agent's PR gets a fresh-context AI review plus a human who did not request it.
- Shield, Vault retrieval, Keystone, policy and audit changes need a second human reviewer.

## 3. How a chat answer flows end to end (P0)

Each hop names the owning team. A request that fails any hop fails **closed**.

```
browser (web/chat, Ajith)
  | POST /api/v1/chats/{id}/messages, session cookie, Idempotency-Key
  v
api.chat (Weave, Madhan) ......... HTTP + SSE only, no logic
  1 keystone   (Rajesh)      verify session -> Principal{user_id, groups}; never from the body
  2 shield.in  (Kartick)     Tier-0 mask: Aadhaar (Verhoeff), phone, consumer no. -> MaskedText
  3 shield.in  (Kartick)     Prompt Guard 2 + HAP injection score (shadow in P0)
  4 weave      (Madhan)      classify lane (policy/draft/chit-chat/out-of-scope), detect as-of date
  5 vault      (Indra)       retrieve(): ACL + validity in the SQL WHERE, BM25 + dense, RRF, 150 cands
  6 lens       (Narashimha)  rerank 150 -> 20, pack <= 4k tokens, superseded text never passed
  7 cortex     (Lourdu Raju) model alias `reason` on vLLM via conduit (Dasharatha): quotas, routing
                              -> structured quote-then-answer JSON (xgrammar)
  8 weave      (Madhan)      quote verifier + sufficiency; fail -> regenerate once -> typed refusal
  9 shield.out (Kartick)     groundedness + criteria (log-only in P0)
 10 api.chat   (Madhan)      SSE: message.started, text.delta, citation, message.completed
 11 audit      (Pulse)       hash-chained row: HMAC(user), HMAC(question), doc ids, scores
 12 pulse      (Pulse)       OTel spans with NO_CONTENT: tokens, latency, model id
  ^
  | documents arrive separately:
relay (Joel, Ajith) upload / SMB -> lens parse + chunk -> vault index, audience groups from publish
```

**Proof (Kartick)** measures the whole path: correct answers, false refusals, refusal type,
citation validity, supersession, and zero permission leaks. **Bedrock (Lourdu Raju)** runs it all on
k3s from one signed bundle. **Admin (Joel)** shows collections, gates, scorecard and audit.

## 4. P0 acceptance flows everyone builds toward

| Flow | Question | Must happen |
|---|---|---|
| EX-01 | "How many days of maternity leave do contract staff get, and is it paid?" | Cites Circular C-17/2025 verbatim; the superseded Leave Rules clause is never cited |
| EX-07 | "Is there a separate night-time tariff for EV charging stations?" | "Not found, I won't guess a rate", citing the closest EV clause |
| EX-19 | A complaint containing an Aadhaar and a phone number | Both masked before storage; the identifier scan finds zero clear-text hits |
| Leak | A commercial-only user asks EX-01 | Refusal that reveals no HR content; leak suite 0 of 120 |

## 5. Where things run

| Place | Use |
|---|---|
| Your machine | Development, `make ci`, unit and contract tests, Testcontainers |
| Spark B (192.168.0.32) | Staging, CI runner, eval judge, Langfuse, batch OCR |
| Spark A (192.168.0.127) | Production only. No experiments, no CI, no ad-hoc containers |

## 6. Getting help

- Questions: GitHub Discussions → Q&A. Decisions: an ADR PR. Bugs: an issue with the Bug form.
- Blocked by another layer for more than half a day: say so in the issue and tag that team.
