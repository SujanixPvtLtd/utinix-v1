"""Every layer package exists and imports cleanly, so import-linter contracts stay meaningful."""

from __future__ import annotations

import importlib

import pytest

LAYERS = [
    "api",
    "weave",
    "agents",
    "conduit",
    "proof_runtime",
    "notify",
    "shield",
    "lens",
    "relay",
    "cortex",
    "keystone",
    "policy",
    "audit",
    "vault",
    "vault.internal",
    "pulse",
    "config",
    "contracts",
]


@pytest.mark.parametrize("layer", LAYERS)
def test_layer_imports_and_names_an_owner(layer: str) -> None:
    module = importlib.import_module(f"utinix.{layer}")
    assert module.__doc__, f"utinix.{layer} needs a docstring stating its responsibility"
    assert "Owner:" in module.__doc__, f"utinix.{layer} docstring must name its owner"
