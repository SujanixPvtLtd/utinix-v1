# migrations

Alembic migrations for the `utinix` application database (ADR 0013). Owned by Vault.
One head, expand/contract only. See backend/AGENTS.md "Migrations".

SQL in `op.execute`, no autogenerate. Every column's comment starts with its privacy class
(`PUB ORG PER CPI RST AUD`). Only the migration job sets `UTINIX_MIGRATOR_URL`; tests migrate a
Testcontainers Postgres instead (`tests/integration/conftest.py`).
