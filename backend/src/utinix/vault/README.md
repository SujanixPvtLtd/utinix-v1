# Vault (`backend/src/utinix/vault`)

Owner: **Indra** · Team: `@SujanixPvtLtd/vault` · Also owns `backend/migrations/`; co-owns `tests/leak/`

The only module that writes SQL. Vault owns the schema, the repositories and **the one retrieval
function**: the only door to document chunks. Vault is the **reference layer**: it is hand-built first,
and every other layer copies its patterns (ports, fakes, typed repositories, tests).

## Where you work

- `vault/` public surface and `ports.py`/`fakes.py`; `vault/internal/` engine and SQL; `backend/migrations/`.
- When you add SQLAlchemy/psycopg, add the "only vault imports the driver" wall to `pyproject.toml` in the same PR.

## Ports you offer

| Port | Used by |
|---|---|
| `RetrievalPort.retrieve(principal, text, dense, as_of) -> list[RetrievedChunk]` | Weave |
| `ChatRepository`, `MessageRepository` (accepts `MaskedText`, never `str`) | Weave |
| `ChunkRepository.upsert_chunks(...)` with audience + validity | Lens, Relay |
| `AuditRepository.append(...)` INSERT-only | Pulse/audit |

## P0 scope

- Postgres 17 (CNPG) + pgvector 0.8.7 + pg_textsearch (BM25); Alembic, one head, expand/contract
- Schema: Chat, Message (MaskedText), Collection, Document, DocumentVersion, Clause, Chunk with
  `audience text[]`, `valid tstzrange` + exclusion constraint (one current version per clause)
- **KN-17** Permission-filtered retrieval (L): one SQL function applying `audience && :groups AND
  status = 'effective' AND valid @> :as_of` to **both** BM25 and dense legs before RRF fusion
- API DB role has `EXECUTE` on the function and no `SELECT` on chunk tables; RLS backstop on `app.user_groups`
- Fail closed: unknown group matches nothing; any error returns `[]`; no semantic cache
- Leak-test harness with Kartick

## P0 build order (WS1 + WS2)

| Day | Build |
|---|---|
| 3 | Schema + Alembic; MaskedText-only message repository |
| 4 | Retrieval SQL function (EXECUTE-only role, RLS backstop); leak harness |
| 4–5 | Hybrid search + RRF in SQL; as-of handling; supersession exclusion |
| 6–8 | Integration tests on Testcontainers; audit INSERT-only role |

## Invariants you own

I-5 (permissions in the query), I-6 at rest (no column stores unmasked user text), every column has a
privacy class (`PUB ORG PER CPI RST AUD`) in its comment.

## Done for P0

Leak suite 0 of 120 probes; fused recall@150 measured; supersession traps return only the current clause;
a restore from backup passes the same leak suite.

## First tasks

1. ADR 0006: the retrieval function and fail-closed rules (reviewers: Kartick, Rajesh, Madhan).
2. First migration PR: Chunk, DocumentVersion, Clause with the exclusion constraint.
3. Testcontainers fixture (pgvector image) that every integration test uses.
