# backend/AGENTS.md

Rules for `backend/`, on top of the root [AGENTS.md](../AGENTS.md).

## Commands

```bash
uv sync                      # create .venv from uv.lock (commit uv.lock)
make -C .. backend-ci        # everything below, in CI order
uv run ruff check . && uv run ruff format --check .
uv run pyright               # strict; the type gate
uv run lint-imports          # module walls
uv run pytest -m "not integration"
uv run pytest -m integration # needs Docker
```

## Stack

Python 3.13, uv, FastAPI, Pydantic v2, SQLAlchemy 2 async + psycopg 3, Alembic, pytest,
ruff, pyright strict, import-linter. Add a dependency only with a licence check noted in the PR.

## Shape of a layer

```
src/utinix/<layer>/
  __init__.py     docstring: responsibility + owner (a test checks this)
  api.py          the public surface other layers may call
  ports.py        Protocols this layer depends on or offers
  fakes.py        an in-memory fake for every port, with production semantics
  internal/       private code; nothing outside the layer imports it
```

Vault is built first, by hand, as the **reference layer**. Other layers copy its patterns, and
reviewers compare generated code against it.

## Walls the owners add when the dependency arrives

When Vault adds SQLAlchemy and when Cortex adds httpx, add these `forbidden` contracts to
`pyproject.toml` in the same PR:

- only `utinix.vault` may import `sqlalchemy` or `psycopg`;
- only `utinix.cortex` and `utinix.relay` may import `httpx`.

## Tests

| Folder | What | Rule |
|---|---|---|
| `tests/unit/` | Pure logic against fakes | No network, no database, no sleep |
| `tests/contract/` | API and SSE against `/contracts` | Every endpoint and event |
| `tests/integration/` | Real Postgres, SeaweedFS, Keycloak in Testcontainers | Mark `integration`; never a live DB |
| `tests/leak/` | Cross-group permission probes | Mark `leak`; the gate is zero leaks |

`tests/conftest.py` aborts the session if `DATABASE_URL` is set. Do not weaken it.
Flaky tests are P1 bugs: quarantine, then fix or delete within a week. No retry-until-green.

## Migrations

Alembic, one head, expand/contract only. Every new column carries a privacy class
(`PUB`, `ORG`, `PER`, `CPI`, `RST`, `AUD`) in its comment; CI will fail a migration without one.
Migrations are written by, or reviewed by, the Vault owner.
