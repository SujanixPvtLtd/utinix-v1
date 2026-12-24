"""LiteLLM's tables live in a `litellm` schema in Vault's Postgres, behind their own role."""

from __future__ import annotations

import re
from pathlib import Path

SQL = (Path(__file__).resolve().parents[3] / "deploy" / "litellm" / "vault-schema.sql").read_text(
    encoding="utf-8"
)
CODE = "\n".join(line.split("--", 1)[0] for line in SQL.splitlines()).lower()


def test_role_owns_only_the_litellm_schema() -> None:
    assert "create schema if not exists litellm authorization utinix_litellm" in CODE
    assert "alter role utinix_litellm set search_path = litellm" in CODE
    # No rights on any other schema: the only other schema named is public, and only to revoke.
    others = {s for s in re.findall(r"on schema (\w+)", CODE) if s != "litellm"}
    assert others == {"public"}
    assert "revoke all on schema public from utinix_litellm" in CODE
    # Never a grant on tables (another schema's data).
    assert not re.search(r"\bgrant\b[^;]*\bon (all )?tables?\b", CODE)


def test_role_cannot_escalate() -> None:
    assert re.search(r"\bnosuperuser\b", CODE)
    assert re.search(r"\bnocreatedb\b", CODE)
    assert re.search(r"\bnocreaterole\b", CODE)


def test_password_is_never_in_the_file() -> None:
    assert ":'litellm_password'" in CODE  # supplied by psql -v at run time
    assert "password '" not in CODE
