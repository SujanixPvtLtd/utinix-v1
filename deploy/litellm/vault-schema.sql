-- LiteLLM's own tables in Vault's Postgres (ADR 0027 follow-up): schema `litellm`, role
-- `utinix_litellm`. LiteLLM creates and upgrades its tables there itself (Prisma); no other
-- service writes to them, and this role can touch nothing outside the schema.
--
-- Run once per database, as an admin, in the `utinix` database:
--   psql -v ON_ERROR_STOP=1 -v litellm_password="$PW" -d utinix -f vault-schema.sql
-- The password comes from the caller (deploy/litellm/.env), never from this file.

SELECT 'CREATE ROLE utinix_litellm'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'utinix_litellm') \gexec

ALTER ROLE utinix_litellm LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION
  PASSWORD :'litellm_password';

CREATE SCHEMA IF NOT EXISTS litellm AUTHORIZATION utinix_litellm;
ALTER ROLE utinix_litellm SET search_path = litellm;

-- No direct rights in public (Postgres 15+ already denies CREATE there to everyone). Vault's own
-- schemas grant nothing to PUBLIC, so this role cannot read them.
REVOKE ALL ON SCHEMA public FROM utinix_litellm;
