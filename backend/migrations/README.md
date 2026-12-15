# migrations

Alembic migrations for the `utinix` application database (ADR 0013). Owned by Vault.
One head, expand/contract only. See backend/AGENTS.md "Migrations".

SQL in `op.execute`, no autogenerate. Every column's comment starts with its privacy class
(`PUB ORG PER CPI RST AUD`). Only the migration job sets `UTINIX_MIGRATOR_URL`; tests migrate a
Testcontainers Postgres instead (`tests/integration/conftest.py`).

## `audit/`: the `utinix_audit` database

A second, separate Alembic environment (its own history and `alembic.ini`), so the application
roles in `utinix` can never reach audit rows. The migration job sets `UTINIX_AUDIT_MIGRATOR_URL`:

    uv run alembic -c migrations/audit/alembic.ini upgrade head

Roles: `utinix_audit_writer` (INSERT only), `utinix_auditor` (SELECT and `audit.verify_chain`),
`utinix_audit_chain` (owns the chaining trigger; no login). Rows are hash-chained per org and
append-only; 180-day retention drops whole monthly partitions.
