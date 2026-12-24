"""LiteLLMChat against a mocked ``litellm.acompletion``: no network, no model (ADR 0026).

Mirrors the chat cases in ``test_client.py`` so the LiteLLM engine proves the same behaviour the
hand-written client is held to: visible text only, reasoning dropped, usage/finish parsed, the
request params mirror ``VLLMCortex``, and load-shed maps to ``ModelOverloaded``.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any, cast

import litellm
import pytest

from utinix.cortex.catalogue import Catalogue
from utinix.cortex.errors import ModelOverloaded
from utinix.cortex.litellm_client import LiteLLMChat, configure_litellm_sovereign
from utinix.cortex.ports import ChatAlias, Finished, Message, OutputSchema, TextDelta

from .conftest import Recorder

MSGS = [Message("system", "Answer from policy."), Message("user", "What is the tamper penalty?")]


class _Chunk:
    """An OpenAI-shaped streaming chunk, as LiteLLM yields (``.model_dump()`` → dict)."""

    def __init__(self, payload: dict[str, Any]) -> None:
        self._payload = payload

    def model_dump(self) -> dict[str, Any]:
        return self._payload


def _delta(content: str | None = None, *, reasoning: str | None = None, finish: str | None = None):
    delta: dict[str, Any] = {}
    if content is not None:
        delta["content"] = content
    if reasoning is not None:
        delta["reasoning_content"] = reasoning
    return _Chunk({"model": "reason", "choices": [{"delta": delta, "finish_reason": finish}]})


def _usage(prompt: int, completion: int) -> _Chunk:
    return _Chunk(
        {
            "model": "reason",
            "choices": [{"delta": {}, "finish_reason": None}],
            "usage": {"prompt_tokens": prompt, "completion_tokens": completion},
        }
    )


def _patch_stream(monkeypatch: pytest.MonkeyPatch, chunks: list[_Chunk]) -> list[dict[str, Any]]:
    """Make ``litellm.acompletion`` yield ``chunks``; return the list that captures its kwargs."""
    seen: list[dict[str, Any]] = []

    async def fake_acompletion(**kwargs: Any) -> AsyncIterator[_Chunk]:
        seen.append(kwargs)

        async def gen() -> AsyncIterator[_Chunk]:
            for c in chunks:
                yield c

        return gen()

    monkeypatch.setattr(litellm, "acompletion", fake_acompletion)
    return seen


async def test_stream_yields_visible_text_and_drops_reasoning(
    catalogue: Catalogue, recorder: Recorder, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = _patch_stream(
        monkeypatch,
        [
            _delta(reasoning="secret plan"),
            _delta("Tamper "),
            _delta("penalty is 2x."),
            _delta(finish="stop"),
            _usage(42, 7),
        ],
    )

    client = LiteLLMChat(catalogue, observer=recorder)
    events = [e async for e in client.stream(ChatAlias.REASON, MSGS)]

    text = "".join(e.text for e in events if isinstance(e, TextDelta))
    assert text == "Tamper penalty is 2x."
    assert "secret plan" not in text
    final = events[-1]
    assert isinstance(final, Finished)
    assert final.finish_reason == "stop"
    assert (final.usage.prompt_tokens, final.usage.completion_tokens) == (42, 7)

    # params mirror VLLMCortex: OpenAI-addressed local vLLM, thinking off for reason, capped tokens
    (kwargs,) = seen
    assert kwargs["model"] == "openai/reason"
    assert kwargs["api_base"].endswith("/v1")
    assert kwargs["stream"] is True
    assert kwargs["extra_body"]["chat_template_kwargs"] == {"enable_thinking": False}
    assert kwargs["max_tokens"] == catalogue.aliases["reason"].max_tokens
    assert "thinking_token_budget" not in kwargs["extra_body"]

    (call,) = recorder.calls
    assert call.outcome == "ok"
    assert call.first_token_ms is not None
    assert (call.prompt_tokens, call.completion_tokens) == (42, 7)


async def test_draft_alias_turns_thinking_on(
    catalogue: Catalogue, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = _patch_stream(monkeypatch, [_delta("ok"), _delta(finish="stop")])

    client = LiteLLMChat(catalogue)
    _ = [e async for e in client.stream(ChatAlias.DRAFT, MSGS)]

    (kwargs,) = seen
    budget = catalogue.aliases["draft"].thinking_budget
    assert kwargs["extra_body"]["chat_template_kwargs"] == {"enable_thinking": True}
    assert kwargs["extra_body"]["thinking_token_budget"] == budget


async def test_load_shed_maps_to_model_overloaded(
    catalogue: Catalogue, recorder: Recorder, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_acompletion(**kwargs: Any) -> object:
        raise litellm.exceptions.RateLimitError("busy", "openai", "reason")

    monkeypatch.setattr(litellm, "acompletion", fake_acompletion)

    client = LiteLLMChat(catalogue, observer=recorder)
    with pytest.raises(ModelOverloaded):
        _ = [e async for e in client.stream(ChatAlias.REASON, MSGS)]

    (call,) = recorder.calls
    assert call.outcome == "overloaded"


async def test_json_output_is_validated_on_complete(
    catalogue: Catalogue, monkeypatch: pytest.MonkeyPatch
) -> None:
    schema = OutputSchema("verdict", {"type": "object"})
    _patch_stream(monkeypatch, [_delta('{"ok": true}'), _delta(finish="stop")])

    client = LiteLLMChat(catalogue)
    result = await client.complete(ChatAlias.SWIFT, MSGS, output=schema)
    assert result.text == '{"ok": true}'


async def test_sovereign_config_disables_telemetry_and_message_logging() -> None:
    configure_litellm_sovereign()
    assert litellm.telemetry is False
    assert litellm.turn_off_message_logging is True
    callbacks = cast("list[object]", litellm.success_callback)  # pyright: ignore[reportUnknownMemberType]
    assert list(callbacks) == []
