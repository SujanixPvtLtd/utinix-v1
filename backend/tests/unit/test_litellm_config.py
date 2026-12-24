"""The LiteLLM proxy config is generated from the Cortex catalogue, never hand-edited (ADR 0027)."""

from __future__ import annotations

from pathlib import Path
from typing import Any, cast

import pytest
import yaml

from utinix.cortex.catalogue import load_catalogue
from utinix_server.litellm_config import render_litellm_config

REPO = Path(__file__).resolve().parents[3]
CAT = REPO / "deploy" / "cortex" / "catalogue.yaml"
COMMITTED = REPO / "deploy" / "litellm" / "litellm-config.yaml"


def _cfg() -> dict[str, Any]:
    return render_litellm_config(load_catalogue(CAT))


def test_model_list_is_exactly_the_gateway_servers() -> None:
    model_list = cast(list[dict[str, Any]], _cfg()["model_list"])
    assert {m["model_name"] for m in model_list} == {"reason"}  # not guard, embed or rerank
    (m,) = model_list
    assert m["litellm_params"]["model"] == "openai/reason"
    assert m["litellm_params"]["api_base"] == "os.environ/FORGE_REASON_BASE"
    # The per-deployment cap is the one LiteLLM 1.115 enforces (verified: peak 32 at vLLM).
    assert m["litellm_params"]["max_parallel_requests"] == 32


def test_sovereign_and_backstop_settings() -> None:
    cfg = _cfg()
    s = cast(dict[str, Any], cfg["litellm_settings"])
    assert s["turn_off_message_logging"] is True
    assert s["telemetry"] is False
    assert s["success_callback"] == []
    assert s["failure_callback"] == []
    assert s["callbacks"] == []
    g = cast(dict[str, Any], cfg["general_settings"])
    # global_max_parallel_requests / max_parallel_requests here are IGNORED by LiteLLM 1.115
    # (verified: all requests reached vLLM at once), so they must not be relied on.
    assert "global_max_parallel_requests" not in g
    assert "max_parallel_requests" not in g
    assert g["background_health_checks"] is True


def test_database_keeps_spend_metadata_only() -> None:
    """In Vault's litellm schema LiteLLM keeps spend rows, never prompt content (I-1)."""
    g = cast(dict[str, Any], _cfg()["general_settings"])
    assert g["store_prompts_in_spend_logs"] is False
    assert g["disable_error_logs"] is True  # error rows can carry request text
    assert g["maximum_spend_logs_retention_period"] == "180d"  # matches Conduit's RETENTION_DAYS


def test_committed_config_matches_generator() -> None:
    assert yaml.safe_load(COMMITTED.read_text(encoding="utf-8")) == _cfg()


# --- upstream = anthropic: the same gateway path, Claude instead of local vLLM ------------------

COMMITTED_ANTHROPIC = REPO / "deploy" / "litellm" / "litellm-config.anthropic.yaml"


def _anthropic() -> dict[str, Any]:
    return render_litellm_config(load_catalogue(CAT), upstream="anthropic")


def test_anthropic_keeps_the_reason_name_so_cortex_and_conduit_are_unchanged() -> None:
    (m,) = cast(list[dict[str, Any]], _anthropic()["model_list"])
    assert m["model_name"] == "reason"  # Cortex sends model="reason" for reason/draft/swift
    p = m["litellm_params"]
    assert p["model"] == "anthropic/claude-opus-5-5"
    assert p["api_key"] == "os.environ/ANTHROPIC_API_KEY"  # never a literal key
    assert "api_base" not in p
    assert p["max_parallel_requests"] == 32
    # vLLM-only fields Cortex always sends; Claude would reject them with a 400.
    assert set(p["additional_drop_params"]) == {"chat_template_kwargs", "thinking_token_budget"}
    # Opus 5.5 always thinks; low effort keeps the first word inside swift's 5 s / reason's 10 s.
    assert p["reasoning_effort"] == "low"


def test_anthropic_keeps_the_privacy_settings() -> None:
    cfg, vllm = _anthropic(), _cfg()
    assert cfg["litellm_settings"] == vllm["litellm_settings"]
    assert cfg["general_settings"] == vllm["general_settings"]


def test_unknown_upstream_fails() -> None:
    with pytest.raises(ValueError, match="upstream"):
        render_litellm_config(load_catalogue(CAT), upstream="openai")


def test_committed_anthropic_config_matches_generator() -> None:
    assert yaml.safe_load(COMMITTED_ANTHROPIC.read_text(encoding="utf-8")) == _anthropic()
