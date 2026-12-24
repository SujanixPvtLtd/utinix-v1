"""UTINIX_GATEWAY_ENGINE routes only the reason server through the LiteLLM proxy (ADR 0027)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest

from utinix.cortex.catalogue import Catalogue, load_catalogue
from utinix_server.gateway_engine import (
    DEFAULT_PROXY_URL,
    ENGINE_ENV,
    PROXY_URL_ENV,
    REASON_OVERRIDE_ENV,
    apply_gateway_engine,
)

CAT = Path(__file__).resolve().parents[3] / "deploy" / "cortex" / "catalogue.yaml"
_TOUCHED = (REASON_OVERRIDE_ENV, "UTINIX_CORTEX_URL_EMBED", "UTINIX_CORTEX_URL_GUARD")


@pytest.fixture(autouse=True)
def _clean_env() -> Iterator[None]:
    saved = {k: os.environ.pop(k, None) for k in _TOUCHED}
    yield
    for k, v in saved.items():
        os.environ.pop(k, None)
        if v is not None:
            os.environ[k] = v


@pytest.fixture
def catalogue() -> Catalogue:
    return load_catalogue(CAT)


def test_default_is_vllm_and_touches_nothing() -> None:
    assert apply_gateway_engine({}) == "vllm"
    assert REASON_OVERRIDE_ENV not in os.environ


def test_explicit_vllm_touches_nothing() -> None:
    assert apply_gateway_engine({ENGINE_ENV: "vllm"}) == "vllm"
    assert REASON_OVERRIDE_ENV not in os.environ


def test_litellm_points_only_the_reason_server_at_the_proxy(catalogue: Catalogue) -> None:
    assert apply_gateway_engine({ENGINE_ENV: "litellm"}) == "litellm"
    assert os.environ[REASON_OVERRIDE_ENV] == DEFAULT_PROXY_URL
    assert catalogue.base_url("reason") == DEFAULT_PROXY_URL
    assert catalogue.base_url("embed").startswith("http://forge-embed")
    assert "UTINIX_CORTEX_URL_EMBED" not in os.environ
    assert "UTINIX_CORTEX_URL_GUARD" not in os.environ


def test_custom_proxy_url_strips_trailing_slash() -> None:
    apply_gateway_engine({ENGINE_ENV: "litellm", PROXY_URL_ENV: "http://proxy:4000/"})
    assert os.environ[REASON_OVERRIDE_ENV] == "http://proxy:4000"


def test_unknown_engine_fails_closed() -> None:
    with pytest.raises(ValueError, match=ENGINE_ENV):
        apply_gateway_engine({ENGINE_ENV: "openai"})
    assert REASON_OVERRIDE_ENV not in os.environ
