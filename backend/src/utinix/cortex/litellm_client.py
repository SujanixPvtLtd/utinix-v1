"""LiteLLM-backed chat dispatch: Conduit's gateway engine (ADR 0026, supersedes 0012).

This is a drop-in ``ChatModelPort`` (``stream`` / ``complete``) that reaches the local vLLM
servers through LiteLLM instead of the hand-written HTTP client in ``client.py``. It is swapped in
behind Cortex's port, so **nothing in Conduit or the Cortex port changes** — the admission
pipeline, ``GatewayPort`` and the request log are untouched.

Invariants carried over from ``VLLMCortex``:

- Hidden reasoning is never surfaced, stored or logged; only visible ``content`` deltas are yielded.
- Telemetry carries numbers and ids only (I-1). Prompt and answer text never leave this module
  except as the return value.
- Every call has two deadlines (first visible token, then the whole answer); no silent retries.
- Load shedding (429/503) surfaces as ``ModelOverloaded`` with the server's retry hint.

Sovereign posture (ADR 0026): LiteLLM is pinned to the **local vLLM** base URL from the catalogue,
addressed as an OpenAI-compatible endpoint. Its own telemetry, callbacks and message/content
logging are turned off at construction, so it can neither phone home nor record prompts.
"""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncIterator, Awaitable, Callable, Sequence
from typing import Any, cast

import litellm
from litellm.exceptions import (
    APIConnectionError,
    APIError,
    RateLimitError,
    ServiceUnavailableError,
    Timeout,
)

from utinix.cortex.catalogue import Alias, Catalogue, ServerKind
from utinix.cortex.client import (
    _StreamState,  # pyright: ignore[reportPrivateUsage] - shared cortex parser, reused: no drift
)
from utinix.cortex.errors import (
    CortexError,
    InvalidModelOutput,
    ModelOverloaded,
    ModelTimeout,
    ModelUnavailable,
    UnknownAlias,
)
from utinix.cortex.ports import (
    CallObserver,
    CallRecord,
    ChatAlias,
    ChatEvent,
    ChatResult,
    Finished,
    Message,
    Outcome,
    OutputSchema,
    TextDelta,
)
from utinix.cortex.telemetry import PulseObserver

type _Json = dict[str, Any]


def configure_litellm_sovereign() -> None:
    """Lock LiteLLM to the sovereign posture: no telemetry, no callbacks, no content logging.

    Idempotent and cheap. Called at construction so merely using the adapter is safe; also
    exported so the composition root can call it explicitly at start-up.
    """
    # Set by name: several of these are unexported/private litellm attributes, and setattr keeps
    # the type checker out of litellm's lightly-typed surface. All are the sovereign defaults.
    settings: dict[str, object] = {
        "telemetry": False,  # no usage beacons off the box
        "turn_off_message_logging": True,  # never log prompts/responses (I-1)
        "suppress_debug_info": True,
        "set_verbose": False,
        "drop_params": False,  # send only known params; surface a bad one, never hide it
        "success_callback": [],
        "failure_callback": [],
        "callbacks": [],
        "_async_success_callback": [],
        "_async_failure_callback": [],
    }
    for name, value in settings.items():
        setattr(litellm, name, value)


def _retry_after_of(exc: Exception) -> float | None:
    value = getattr(exc, "retry_after", None)
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _chunk_dict(chunk: object) -> _Json:
    """LiteLLM yields OpenAI-shaped chunk objects; ``_StreamState.apply`` wants the dict form."""
    dump = getattr(chunk, "model_dump", None)
    if callable(dump):
        result: object = dump()
        if isinstance(result, dict):
            return cast("_Json", result)
    if isinstance(chunk, dict):
        return cast("_Json", chunk)
    return {}


class LiteLLMChat:
    """Implements ``ChatModelPort`` against the local vLLM servers via LiteLLM (ADR 0026).

    Chat only. Embeddings and reranking stay on ``VLLMCortex`` — they are retrieval, not the
    gateway, and are out of scope for the gateway-engine switch.
    """

    def __init__(self, catalogue: Catalogue, *, observer: CallObserver | None = None) -> None:
        self._cat = catalogue
        self._observer = observer or PulseObserver()
        configure_litellm_sovereign()

    # ------------------------------------------------------------------ helpers
    def _resolve(self, alias: str) -> tuple[str, Alias]:
        try:
            name, server, cfg = self._cat.server_for(alias)
        except CortexError as exc:
            raise UnknownAlias(str(exc)) from exc
        if server.kind is not ServerKind.CHAT:
            raise UnknownAlias(f"alias {alias!r} is not a chat alias")
        return name, cfg

    def _record(self, **fields: Any) -> None:
        self._observer.record(CallRecord(**fields))

    def _params(
        self,
        name: str,
        cfg: Alias,
        messages: Sequence[Message],
        output: OutputSchema | None,
        max_tokens: int | None,
    ) -> _Json:
        """Mirror ``VLLMCortex._chat_body`` exactly, as LiteLLM kwargs for an OpenAI endpoint.

        The model is addressed as ``openai/<name>`` with ``api_base`` pointing at the catalogue's
        local vLLM server, so LiteLLM speaks the OpenAI-compatible protocol and never a real
        vendor. vLLM-specific fields go through ``extra_body``.
        """
        extra_body: _Json = {"chat_template_kwargs": {"enable_thinking": cfg.thinking}}
        params: _Json = {
            "model": f"openai/{name}",
            "api_base": f"{self._cat.base_url(name)}/v1",
            "api_key": "sk-no-auth",  # vLLM is unauthenticated on the private LAN; never a secret
            "messages": [{"role": m.role, "content": m.content} for m in messages],
            "stream_options": {"include_usage": True},
        }
        limit = max_tokens if max_tokens is not None else cfg.max_tokens
        if cfg.thinking and cfg.thinking_budget is not None:
            if limit is not None and limit <= cfg.thinking_budget:
                msg = (
                    f"{name}: max_tokens {limit} must exceed thinking_budget {cfg.thinking_budget}"
                )
                raise ValueError(msg)
            extra_body["thinking_token_budget"] = cfg.thinking_budget
        if limit is not None:
            params["max_tokens"] = min(limit, cfg.max_tokens) if cfg.max_tokens else limit
        if cfg.temperature is not None:
            params["temperature"] = cfg.temperature
        if cfg.top_p is not None:
            params["top_p"] = cfg.top_p
        if output is not None:
            params["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": output.name, "schema": dict(output.schema), "strict": True},
            }
        params["extra_body"] = extra_body
        return params

    # ------------------------------------------------------------------ chat
    async def stream(
        self,
        alias: ChatAlias,
        messages: Sequence[Message],
        *,
        output: OutputSchema | None = None,
        max_tokens: int | None = None,
    ) -> AsyncIterator[ChatEvent]:
        name, cfg = self._resolve(alias.value)
        params = self._params(name, cfg, messages, output, max_tokens)
        state = _StreamState(name, cfg.first_token_timeout_s, cfg.total_timeout_s)
        start = time.monotonic()
        first_deadline = start + cfg.first_token_timeout_s
        total_deadline = start + cfg.total_timeout_s
        outcome: Outcome = "error"
        # LiteLLM is only lightly typed; cross the boundary once with an explicit type so the
        # stream iteration below is fully checked.
        acompletion = cast(
            "Callable[..., Awaitable[AsyncIterator[object]]]",
            litellm.acompletion,  # pyright: ignore[reportUnknownMemberType]
        )
        try:
            agen = (await acompletion(**params, stream=True)).__aiter__()
            while True:
                deadline = total_deadline if state.first_token_ms is not None else first_deadline
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise TimeoutError
                try:
                    chunk = await asyncio.wait_for(agen.__anext__(), timeout=remaining)
                except StopAsyncIteration:
                    break
                for text in state.apply(_chunk_dict(chunk)):
                    yield TextDelta(text)
            state.done = True
            state.check_complete()
            outcome = "ok"
            yield Finished(state.finish_reason, state.usage, state.model)
        except (GeneratorExit, asyncio.CancelledError):
            outcome = "cancelled"
            raise
        except (TimeoutError, Timeout) as exc:
            outcome = "timeout"
            raise ModelTimeout(f"{name}: deadline exceeded") from exc
        except (RateLimitError, ServiceUnavailableError) as exc:
            outcome = "overloaded"
            raise ModelOverloaded(f"{name} shed load", retry_after_s=_retry_after_of(exc)) from exc
        except APIConnectionError as exc:
            outcome = "unavailable"
            raise ModelUnavailable(f"{name}: {type(exc).__name__}") from exc
        except CortexError as exc:
            outcome = exc.outcome
            raise
        except APIError as exc:
            # The message may echo the prompt, so only the exception type is kept (I-1).
            outcome = "error"
            raise CortexError(f"{name}: {type(exc).__name__}") from exc
        finally:
            self._record(
                alias=alias.value,
                model=state.model,
                outcome=outcome,
                latency_ms=state.elapsed_ms(),
                first_token_ms=state.first_token_ms,
                prompt_tokens=state.usage.prompt_tokens,
                completion_tokens=state.usage.completion_tokens,
            )

    async def complete(
        self,
        alias: ChatAlias,
        messages: Sequence[Message],
        *,
        output: OutputSchema | None = None,
        max_tokens: int | None = None,
    ) -> ChatResult:
        parts: list[str] = []
        finished: Finished | None = None
        async for event in self.stream(alias, messages, output=output, max_tokens=max_tokens):
            if isinstance(event, TextDelta):
                parts.append(event.text)
            else:
                finished = event
        if finished is None:  # pragma: no cover - stream always ends with Finished or raises
            raise InvalidModelOutput("stream ended without a finish event")
        text = "".join(parts)
        if output is not None:
            if finished.finish_reason == "length":
                raise InvalidModelOutput(f"{alias.value}: output cut at max_tokens")
            try:
                json.loads(text)
            except json.JSONDecodeError as exc:
                raise InvalidModelOutput(f"{alias.value}: output is not valid JSON") from exc
        return ChatResult(text, finished.finish_reason, finished.usage, finished.model)
