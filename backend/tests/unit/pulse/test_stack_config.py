"""The collector's second allowlist and the Python one stay in step; the stack stays local."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from utinix.pulse.attributes import ALLOWED_KEYS

PULSE = Path(__file__).resolve().parents[4] / "deploy" / "pulse"


def _yaml(name: str) -> Any:
    return yaml.safe_load((PULSE / name).read_text(encoding="utf-8"))


def test_collector_allowlist_covers_python_allowlist() -> None:
    redaction = _yaml("otelcol.yaml")["processors"]["redaction"]
    assert redaction["allow_all_keys"] is False
    missing = ALLOWED_KEYS - set(redaction["allowed_keys"])
    assert not missing, f"add to otelcol.yaml redaction.allowed_keys: {sorted(missing)}"


def test_every_service_is_capped_pinned_and_local() -> None:
    services = _yaml("compose.yaml")["services"]
    total_mib = 0
    for name, svc in services.items():
        assert "@sha256:" in svc["image"], f"{name} must be pinned by digest"
        total_mib += int(str(svc["mem_limit"]).rstrip("m"))
        assert "0.0.0.0" not in str(svc), f"{name} must bind to 127.0.0.1 only"  # noqa: S104
    assert total_mib <= 4096, f"Pulse stack caps sum to {total_mib} MiB > 4 GiB budget"


def test_log_retention_meets_cert_in() -> None:
    loki = _yaml("loki.yaml")
    assert loki["limits_config"]["retention_period"] == "4320h"
    assert loki["compactor"]["retention_enabled"] is True
    assert loki["analytics"]["reporting_enabled"] is False
