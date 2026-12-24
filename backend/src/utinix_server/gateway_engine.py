"""The gateway-engine switch (ADR 0027): send chat generation via the LiteLLM proxy, or not.

``UTINIX_GATEWAY_ENGINE=litellm`` points the Cortex ``reason`` server at the LiteLLM proxy by
setting ``UTINIX_CORTEX_URL_REASON``, the per-server override ``Catalogue.base_url`` already
honours. Nothing else changes: Conduit's admission pipeline and ``VLLMCortex`` are untouched, and
the embed, rerank and guard servers keep calling vLLM directly (the proxy serves only the
generation server). The default, ``vllm``, leaves the environment alone, so rolling back is
unsetting one variable. Any other value fails start-up rather than silently picking an engine.

The proxy refuses calls without its master key, so with ``litellm`` the API builds the HTTP client
it hands to ``VLLMCortex`` (its documented ``http=`` hook): the client adds
``Authorization: Bearer <UTINIX_LITELLM_KEY>`` to requests for the proxy's origin only, so the key
never reaches the vLLM servers. Cortex's own code is unchanged.
"""

from __future__ import annotations

import os
from collections.abc import Generator, Mapping
from typing import Literal

import httpx

ENGINE_ENV = "UTINIX_GATEWAY_ENGINE"
PROXY_URL_ENV = "UTINIX_LITELLM_PROXY_URL"
DEFAULT_PROXY_URL = "http://127.0.0.1:4000"
REASON_OVERRIDE_ENV = "UTINIX_CORTEX_URL_REASON"
KEY_ENV = "UTINIX_LITELLM_KEY"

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


class _ProxyKeyAuth(httpx.Auth):
    """Bearer key on requests to the proxy's origin (scheme, host, port); nothing elsewhere."""

    def __init__(self, proxy_url: str, key: str) -> None:
        self._origin = _origin(httpx.URL(proxy_url))
        self._header = f"Bearer {key}"

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response]:
        if _origin(request.url) == self._origin:
            request.headers["Authorization"] = self._header
        yield request


def _origin(url: httpx.URL) -> tuple[str, str, int | None]:
    default = {"http": 80, "https": 443}.get(url.scheme)
    return (url.scheme, url.host, url.port or default)


def cortex_http_client(env: Mapping[str, str]) -> httpx.AsyncClient | None:
    """The HTTP client for ``VLLMCortex``: ``None`` (its own default) unless the engine is litellm.

    Timeouts and pool limits match ``VLLMCortex``'s default client; Cortex enforces its per-call
    read deadlines itself.
    """
    if env.get(ENGINE_ENV, "vllm") != "litellm":
        return None
    key = env.get(KEY_ENV, "")
    if not key:
        msg = (
            f"{KEY_ENV} must be set when {ENGINE_ENV}=litellm (the proxy refuses calls without it)"
        )
        raise ValueError(msg)
    proxy = env.get(PROXY_URL_ENV, DEFAULT_PROXY_URL).rstrip("/")
    return httpx.AsyncClient(
        auth=_ProxyKeyAuth(proxy, key),
        timeout=httpx.Timeout(connect=2.0, read=None, write=10.0, pool=5.0),
        limits=httpx.Limits(max_connections=128, max_keepalive_connections=32),
    )
