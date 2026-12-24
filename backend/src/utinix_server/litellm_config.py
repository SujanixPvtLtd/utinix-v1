"""Render the LiteLLM proxy config from the Cortex catalogue (ADR 0027).

The proxy config is generated, never hand-edited, so the served models live in one place
(``deploy/cortex/catalogue.yaml``). Regenerate with:

    uv run python -m utinix_server.litellm_config > ../deploy/litellm/litellm-config.yaml

A unit test fails if the committed file drifts from this output.

Two upstreams, one gateway path. ``vllm`` (``litellm-config.yaml``) serves the local Forge server.
``anthropic`` (``litellm-config.anthropic.yaml``) serves the same ``reason`` name from Claude, so
Cortex and Conduit are unchanged: Conduit still admits, limits and audits every call, and LiteLLM
translates the OpenAI-format request for Claude. The data leaves the box in that mode.

    uv run python -m utinix_server.litellm_config --upstream anthropic > \
        ../deploy/litellm/litellm-config.anthropic.yaml

Only the gateway's chat server(s) are listed: Cortex sends the *server* name as the model for
every generation alias, so reason/draft/swift are one entry, and the per-alias vLLM fields
(``enable_thinking``, ``thinking_token_budget``) pass through the proxy in the request body
(verified by ``deploy/litellm/smoke.py``). Embed, rerank and guard stay direct to vLLM.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Literal

import yaml

from utinix.conduit.config import CATALOGUE_SERVER
from utinix.cortex.catalogue import Catalogue, load_catalogue

_DEFAULT_CATALOGUE = Path(__file__).resolve().parents[3] / "deploy" / "cortex" / "catalogue.yaml"

# Sovereign posture, as verified in deploy/litellm/README.md ("Verified (Task 1)").
_LITELLM_SETTINGS: dict[str, object] = {
    "turn_off_message_logging": True,  # I-1: never store prompts or responses
    "telemetry": False,  # no usage beacons off the box
    "success_callback": [],
    "failure_callback": [],
    "callbacks": [],
    "drop_params": True,  # verified not to strip the vLLM extensions
}
_GENERAL_SETTINGS: dict[str, object] = {
    "background_health_checks": True,  # /health must not call the model on every probe
    "health_check_interval": 300,
    # The litellm schema in Vault keeps spend metadata (tokens, cost, model), never content (I-1).
    "store_prompts_in_spend_logs": False,
    "disable_error_logs": True,  # error rows can carry request text
    "maximum_spend_logs_retention_period": "180d",  # Conduit's RETENTION_DAYS
}
# Backstop concurrency cap per deployment (Conduit's 32-permit stays authoritative and sheds
# first). Verified on LiteLLM 1.115: the per-deployment `max_parallel_requests` caps in-flight
# requests at vLLM (queues briefly, then 429); `general_settings.global_max_parallel_requests` and
# `general_settings.max_parallel_requests` are ignored. In-memory, so --num_workers 1.
_MAX_PARALLEL_PER_DEPLOYMENT = 32

type Upstream = Literal["vllm", "anthropic"]
# Claude Opus 5.5. LiteLLM 1.115 knows it: prices (cost tracking), native structured output for
# `response_format`, and that it takes no `temperature`/`top_p` (dropped under drop_params).
_ANTHROPIC_MODEL = "anthropic/claude-opus-5-5"
# Fields VLLMCortex always sends that only vLLM understands; Claude rejects unknown fields.
_VLLM_ONLY_FIELDS = ["chat_template_kwargs", "thinking_token_budget"]


def _params(name: str, upstream: Upstream) -> dict[str, object]:
    if upstream == "vllm":
        return {
            "model": f"openai/{name}",
            "api_base": f"os.environ/FORGE_{name.upper().replace('-', '_')}_BASE",
            "api_key": "sk-no-auth",  # vLLM is unauthenticated on the private LAN
            "max_parallel_requests": _MAX_PARALLEL_PER_DEPLOYMENT,
        }
    return {
        "model": _ANTHROPIC_MODEL,
        "api_key": "os.environ/ANTHROPIC_API_KEY",
        "max_parallel_requests": _MAX_PARALLEL_PER_DEPLOYMENT,
        "additional_drop_params": list(_VLLM_ONLY_FIELDS),
        # Claude Opus 5.5 always thinks (adaptive). Low effort keeps the first visible word inside
        # Cortex's deadlines (swift 5 s, reason 10 s); raise it per measured need.
        "reasoning_effort": "low",
    }


def render_litellm_config(cat: Catalogue, upstream: str = "vllm") -> dict[str, object]:
    """The proxy config for the gateway's chat servers in ``cat``, served from ``upstream``."""
    if upstream not in ("vllm", "anthropic"):
        msg = f"upstream must be 'vllm' or 'anthropic', not {upstream!r}"
        raise ValueError(msg)
    up: Upstream = "vllm" if upstream == "vllm" else "anthropic"
    servers = sorted(name for name in set(CATALOGUE_SERVER.values()) if name in cat.servers)
    model_list = [{"model_name": name, "litellm_params": _params(name, up)} for name in servers]
    return {
        "version": "1",
        "model_list": model_list,
        "litellm_settings": dict(_LITELLM_SETTINGS),
        "general_settings": dict(_GENERAL_SETTINGS),
    }


def main(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    upstream = "vllm"
    if args[:1] == ["--upstream"]:
        upstream, args = args[1], args[2:]
    path = Path(args[0]) if args else _DEFAULT_CATALOGUE
    flag, suffix = ("", "") if upstream == "vllm" else (f" --upstream {upstream}", f".{upstream}")
    sys.stdout.write(
        "# GENERATED from deploy/cortex/catalogue.yaml - do not edit (ADR 0027).\n"
        f"# Regenerate: uv run python -m utinix_server.litellm_config{flag} > "
        f"../deploy/litellm/litellm-config{suffix}.yaml\n"
    )
    cfg = render_litellm_config(load_catalogue(path), upstream)
    text: str = yaml.safe_dump(cfg, sort_keys=False)  # pyright: ignore[reportUnknownMemberType] - stub overloads
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
