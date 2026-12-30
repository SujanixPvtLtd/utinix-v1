"""`cli/utinix keystone up`: the container has the theme that the realm asks for (SH-13)."""

from __future__ import annotations

import importlib
import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import httpx
import pytest

CLI = Path(__file__).resolve().parents[4] / "cli"
THEME = CLI.parent / "deploy" / "keystone" / "themes" / "utinix"
PUBLIC = "https://192.0.2.10:18443"
MOUNT = f"{THEME}:/opt/keycloak/themes/utinix:ro"


@pytest.fixture
def dev(monkeypatch: pytest.MonkeyPatch) -> Any:
    monkeypatch.setattr(sys, "path", [str(CLI), *sys.path])  # the scripts import each other
    monkeypatch.setenv("UTINIX_LAN_HOST", "192.0.2.10")  # else the import probes the network
    module = importlib.import_module("keystone_dev")
    monkeypatch.setattr(module.lan_proxy, "KEYCLOAK_URL", PUBLIC)
    monkeypatch.setattr(module, "secret", "test-{}".format)
    return module


def start(dev: Any, monkeypatch: pytest.MonkeyPatch, inspected: str | None) -> list[list[str]]:
    """The docker commands after `inspect`, which answers `inspected` (None: no container)."""
    calls: list[list[str]] = []

    def docker(*args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
        if args[0] == "inspect":
            return subprocess.CompletedProcess(args, int(inspected is None), inspected or "", "")
        calls.append(list(args))
        return subprocess.CompletedProcess(args, 0, "", "")

    monkeypatch.setattr(dev, "_docker", docker)
    dev._start_container()
    return calls


def test_a_new_container_has_the_theme_mounted_read_only(
    dev: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    [run] = start(dev, monkeypatch, None)
    assert run[0] == "run"
    assert run[run.index("-v") + 1] == MOUNT
    assert f"utinix.theme={THEME}" in run
    assert (THEME / "login" / "theme.properties").is_file()


@pytest.mark.parametrize(
    "labels",
    [f"{PUBLIC}|", f"{PUBLIC}|/another/checkout/utinix", f"https://198.51.100.1:18443|{THEME}"],
    ids=["no theme mount", "another folder", "another address"],
)
def test_a_container_made_differently_is_made_again(
    dev: Any, monkeypatch: pytest.MonkeyPatch, labels: str
) -> None:
    removed, run = start(dev, monkeypatch, f"true|{labels}\n")
    assert removed == ["rm", "-f", "utinix-keycloak"]
    assert MOUNT in run


@pytest.mark.parametrize(("running", "expected"), [("true", []), ("false", ["start"])])
def test_a_matching_container_is_kept(
    dev: Any, monkeypatch: pytest.MonkeyPatch, running: str, expected: list[str]
) -> None:
    calls = start(dev, monkeypatch, f"{running}|{PUBLIC}|{THEME}\n")
    assert [c[0] for c in calls] == expected


def test_the_realm_uses_the_theme_and_keeps_sign_up_off(dev: Any) -> None:
    sent: list[dict[str, Any]] = []

    def answer(request: httpx.Request) -> httpx.Response:
        if request.method == "GET":
            return httpx.Response(200, json={"attributes": []})
        sent.append(json.loads(request.content))
        return httpx.Response(201 if request.method == "POST" else 204)

    with httpx.Client(base_url="http://kc", transport=httpx.MockTransport(answer)) as http:
        dev._realm(SimpleNamespace(http=http))
    assert sent[0]["loginTheme"] == THEME.name
    assert sent[0]["registrationAllowed"] is False
