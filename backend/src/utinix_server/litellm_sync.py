"""utinix-litellm-sync: make LiteLLM's department teams and keys match the directory (#577).

Run it after `utinix litellm db on` (the proxy needs its database for teams and keys), and again
whenever departments or budgets change; a second run changes nothing. It is the only holder of
the LiteLLM master key. It writes the key file the API reads (#578), so the API needs no master
key for department calls.

Settings (environment):

- ``UTINIX_DATABASE_URL``, ``UTINIX_ORG_ID``: the API's database role and the org to sync.
- ``UTINIX_LITELLM_MASTER_KEY_FILE``: the master key, mode 600, written by the lead.
- ``UTINIX_LITELLM_BUDGETS_FILE``: the lead's budgets (YAML, below). No defaults are guessed:
  without the file the job stops.
- ``UTINIX_LITELLM_KEYS_FILE``: where the department keys go (JSON, mode 600).
- ``UTINIX_LITELLM_PROXY_URL`` (optional) and ``UTINIX_CORTEX_CATALOGUE`` (optional).

Budgets file, amounts in the catalogue's price unit (rupees). The numbers below are an example
of the format only; the real ones come from the lead::

    internal_monthly: 5000      # each department's team for our own models
    external_monthly: 1000      # each outside-model (Claude) team
    outside_departments: [IT]   # department codes allowed to use outside models

Nothing about a key is printed or logged; the job reports counts only.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import uuid
from collections.abc import Mapping
from pathlib import Path
from typing import cast

import yaml

from utinix.conduit.api import KeyMap, TeamBudget, sync_department_teams
from utinix.conduit.config import CATALOGUE_SERVER
from utinix.cortex.catalogue import load_catalogue
from utinix.cortex.litellm_admin import LiteLLMAdminClient
from utinix.vault import api as vault
from utinix_server.gateway_engine import DEFAULT_PROXY_URL, KEYS_FILE_ENV, PROXY_URL_ENV

REPO = Path(__file__).resolve().parents[3]
MASTER_KEY_FILE_ENV = "UTINIX_LITELLM_MASTER_KEY_FILE"
BUDGETS_FILE_ENV = "UTINIX_LITELLM_BUDGETS_FILE"


class SyncSettingsError(ValueError):
    """A setting is missing or wrong; the job stops before calling the proxy."""


def _required(env: Mapping[str, str], name: str) -> str:
    value = env.get(name, "")
    if not value:
        raise SyncSettingsError(f"{name} must be set")
    return value


def read_secret(path: Path) -> str:
    """A secret file's content; refused unless only its owner can read it (mode 600)."""
    if path.stat().st_mode & 0o077:
        raise SyncSettingsError(f"{path} must be readable by its owner only (chmod 600)")
    value = path.read_text(encoding="utf-8").strip()
    if not value:
        raise SyncSettingsError(f"{path} is empty")
    return value


def read_budgets(path: Path) -> tuple[TeamBudget, TeamBudget, list[str]]:
    raw: object = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise SyncSettingsError(f"{path} must be a YAML mapping")
    fields = cast(dict[str, object], raw)
    amounts: list[float] = []
    for name in ("internal_monthly", "external_monthly"):
        value = fields.get(name)
        if not isinstance(value, int | float) or isinstance(value, bool):
            raise SyncSettingsError(f"{path}: {name} must be a number")
        amounts.append(float(value))
    outside = fields.get("outside_departments", [])
    codes = cast(list[object], outside) if isinstance(outside, list) else None
    if codes is None or not all(isinstance(c, str) for c in codes):
        raise SyncSettingsError(f"{path}: outside_departments must be a list of codes")
    return TeamBudget(amounts[0]), TeamBudget(amounts[1]), [str(c) for c in codes]


def read_keys(path: Path) -> KeyMap:
    """The keys the last run wrote, in the format the API reads (#578); empty if none."""
    if not path.exists():
        return {}
    raw: object = json.loads(read_secret(path))
    departments = cast(dict[str, object], raw).get("departments") if isinstance(raw, dict) else None
    keys: KeyMap = {}
    for code, entry in cast(dict[str, object], departments or {}).items():
        if isinstance(entry, dict):
            for field, external in (("internal", False), ("external", True)):
                value = cast(dict[str, object], entry).get(field)
                if isinstance(value, str) and value:
                    keys[code, external] = value
    return keys


def write_keys(path: Path, keys: KeyMap) -> None:
    """Write the key file atomically with mode 600, so the API never reads half a file."""
    departments: dict[str, dict[str, str]] = {}
    for (code, external), key in sorted(keys.items()):
        departments.setdefault(code, {})["external" if external else "internal"] = key
    tmp = path.with_name(f".{path.name}.{uuid.uuid4().hex}")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        json.dump({"departments": departments}, out, indent=2, sort_keys=True)
        out.flush()
        os.fsync(out.fileno())
    tmp.replace(path)


async def run(env: Mapping[str, str]) -> dict[str, int]:
    """One sync run; returns counts for the report (never a key)."""
    org = uuid.UUID(_required(env, "UTINIX_ORG_ID"))
    master_key = read_secret(Path(_required(env, MASTER_KEY_FILE_ENV)))
    internal, external, outside = read_budgets(Path(_required(env, BUDGETS_FILE_ENV)))
    keys_file = Path(_required(env, KEYS_FILE_ENV))
    cat = load_catalogue(
        env.get("UTINIX_CORTEX_CATALOGUE", str(REPO / "deploy/cortex/catalogue.yaml"))
    )
    internal_models = sorted({s for s in CATALOGUE_SERVER.values() if s in cat.servers})
    external_models = sorted(cat.external)

    engine = vault.create_engine(_required(env, "UTINIX_DATABASE_URL"))
    admin = LiteLLMAdminClient(env.get(PROXY_URL_ENV, DEFAULT_PROXY_URL), master_key)
    try:
        departments = await vault.create_department_directory(engine).codes(org)
        keys = await sync_department_teams(
            admin,
            departments=departments,
            outside=outside,
            internal_models=internal_models,
            external_models=external_models,
            internal_budget=internal,
            external_budget=external,
            known_keys=read_keys(keys_file),
        )
    finally:
        await admin.aclose()
        await engine.dispose()
    write_keys(keys_file, keys)
    return {"departments": len(departments), "outside": len(outside), "keys": len(keys)}


def main() -> None:
    try:
        counts = asyncio.run(run(os.environ))
    except (SyncSettingsError, OSError) as exc:
        sys.stderr.write(f"utinix-litellm-sync: {exc}\n")
        raise SystemExit(2) from exc
    sys.stdout.write(
        f"synced {counts['departments']} departments ({counts['outside']} with outside models); "
        f"{counts['keys']} keys in the key file\n"
    )
