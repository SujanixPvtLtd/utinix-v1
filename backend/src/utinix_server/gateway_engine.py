"""The gateway-engine switch (ADR 0027): send chat generation via the LiteLLM proxy, or not.

``UTINIX_GATEWAY_ENGINE=litellm`` points the Cortex ``reason`` server at the LiteLLM proxy by
setting ``UTINIX_CORTEX_URL_REASON``, the per-server override ``Catalogue.base_url`` already
honours. Nothing else changes: Conduit's admission pipeline and ``VLLMCortex`` are untouched, and
the embed, rerank and guard servers keep calling vLLM directly (the proxy serves only the
generation server). The default, ``vllm``, leaves the environment alone, so rolling back is
unsetting one variable. Any other value fails start-up rather than silently picking an engine.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from typing import Literal

ENGINE_ENV = "UTINIX_GATEWAY_ENGINE"
PROXY_URL_ENV = "UTINIX_LITELLM_PROXY_URL"
DEFAULT_PROXY_URL = "http://127.0.0.1:4000"
REASON_OVERRIDE_ENV = "UTINIX_CORTEX_URL_REASON"

type Engine = Literal["vllm", "litellm"]


def apply_gateway_engine(env: Mapping[str, str]) -> Engine:
    """Apply the engine named in ``env`` to ``os.environ`` and return it."""
    engine = env.get(ENGINE_ENV, "vllm")
    if engine == "vllm":
        return "vllm"
    if engine == "litellm":
        os.environ[REASON_OVERRIDE_ENV] = env.get(PROXY_URL_ENV, DEFAULT_PROXY_URL).rstrip("/")
        return "litellm"
    msg = f"{ENGINE_ENV} must be 'vllm' or 'litellm', not {engine!r}"
    raise ValueError(msg)
