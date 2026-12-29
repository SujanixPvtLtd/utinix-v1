"""The LiteLLM sync job's files: secrets, budgets and the key file (#577). No proxy, no database."""

from __future__ import annotations

import json
import stat
from pathlib import Path

import pytest

from utinix.conduit.api import department_keys_from_file
from utinix_server.litellm_sync import (
    SyncSettingsError,
    read_budgets,
    read_keys,
    read_secret,
    write_keys,
)


def test_a_secret_others_can_read_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "master"
    path.write_text("sk-master\n", encoding="utf-8")
    path.chmod(0o644)
    with pytest.raises(SyncSettingsError, match="chmod 600"):
        read_secret(path)
    path.chmod(0o600)
    assert read_secret(path) == "sk-master"


def test_budgets_come_only_from_the_leads_file(tmp_path: Path) -> None:
    path = tmp_path / "budgets.yaml"
    path.write_text(
        "internal_monthly: 5000\nexternal_monthly: 1000.5\noutside_departments: [IT]\n",
        encoding="utf-8",
    )
    internal, external, outside = read_budgets(path)
    assert (internal.max_budget, external.max_budget, outside) == (5000.0, 1000.5, ["IT"])


@pytest.mark.parametrize(
    "text",
    ["[]", "internal_monthly: 5000\n", "internal_monthly: yes\nexternal_monthly: 1\n"],
)
def test_a_wrong_budgets_file_stops_the_job(tmp_path: Path, text: str) -> None:
    path = tmp_path / "budgets.yaml"
    path.write_text(text, encoding="utf-8")
    with pytest.raises(SyncSettingsError):
        read_budgets(path)


def test_the_key_file_is_mode_600_and_the_api_reads_it(tmp_path: Path) -> None:
    path = tmp_path / "keys.json"
    keys = {("Billing", False): "sk-b", ("Billing", True): "sk-b-ext", ("HR", False): "sk-h"}
    write_keys(path, keys)

    assert stat.S_IMODE(path.stat().st_mode) == 0o600
    assert read_keys(path) == keys
    api = department_keys_from_file(path)  # the same format #578's reader expects
    assert api.key_for("billing", external=True) == "sk-b-ext"
    assert json.loads(path.read_text(encoding="utf-8"))["departments"]["HR"] == {"internal": "sk-h"}
    assert list(tmp_path.iterdir()) == [path]  # no temporary file left behind


def test_no_key_file_yet_means_no_known_keys(tmp_path: Path) -> None:
    assert read_keys(tmp_path / "keys.json") == {}
