"""ClaudeChatModel against a scripted stream opener: no network, no credentials (ADR 0030)."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path
from types import SimpleNamespace
from typing import Any, cast

import anthropic
import httpx2
import pytest

from utinix.cortex.claude import (
    DEFAULT_MODEL,
    ClaudeAlias,
    ClaudeChatModel,
    ClaudeSettings,
    ModelDeclined,
)
from utinix.cortex.errors import (
    CortexError,
    InvalidModelOutput,
    ModelOverloaded,
    ModelTimeout,
    ModelUnavailable,
)
from utinix.cortex.ports import (
    ChatAlias,
    ChatEvent,
    ChatModelPort,
    Finished,
    Message,
    OutputSchema,
    TextDelta,
)

from .conftest import Recorder

SECRET = "Aadhaar 1234 5678 9012 of Ravi Kumar"  # noqa: S105 - fake PII, not a credential
MSGS = [Message("system", "Answer from policy."), Message("user", SECRET)]
REQUEST = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")


def final(stop: str = "end_turn", model: str = DEFAULT_MODEL) -> Any:
    return SimpleNamespace(
        stop_reason=stop, model=model, usage=SimpleNamespace(input_tokens=11, output_tokens=7)
    )


@dataclass
class Script:
    texts: list[str] = field(default_factory=lambda: ["Hello", "", " world"])
    final: Any = field(default_factory=final)
    raise_on_open: Exception | None = None
    delay_s: float = 0.0
    bodies: list[dict[str, Any]] = field(default_factory=list[dict[str, Any]])

    def opener(self, **body: Any) -> Any:
        self.bodies.append(body)
        script = self

        class Stream:
            @property
            def text_stream(self) -> AsyncIterator[str]:
                async def gen() -> AsyncIterator[str]:
                    for text in script.texts:
                        if script.delay_s:
                            await asyncio.sleep(script.delay_s)
                        yield text

                return gen()

            async def get_final_message(self) -> Any:
                return script.final

        @asynccontextmanager
        async def manager() -> AsyncGenerator[Stream]:
            if script.raise_on_open is not None:
                raise script.raise_on_open
            yield Stream()

        return manager()


def make(script: Script, recorder: Recorder | None = None, **settings: Any) -> ClaudeChatModel:
    return ClaudeChatModel(ClaudeSettings(**settings), observer=recorder, opener=script.opener)


def status_error(cls: type[anthropic.APIStatusError], status: int, **headers: str) -> Exception:
    response = httpx2.Response(status, headers=headers, request=REQUEST)
    return cls("boom " + SECRET, response=response, body=None)


def test_satisfies_the_chat_port() -> None:
    assert isinstance(make(Script()), ChatModelPort)


async def test_stream_yields_visible_text_then_one_finished(recorder: Recorder) -> None:
    script = Script()
    events = [e async for e in make(script, recorder).stream(ChatAlias.REASON, MSGS)]

    *deltas, done = events
    assert deltas == [TextDelta("Hello"), TextDelta(" world")]
    assert isinstance(done, Finished)
    assert (done.finish_reason, done.model, done.usage.prompt_tokens) == ("stop", DEFAULT_MODEL, 11)
    body = script.bodies[0]
    assert body["model"] == DEFAULT_MODEL
    assert body["system"] == "Answer from policy."
    assert body["messages"] == [{"role": "user", "content": SECRET}]
    assert body["max_tokens"] == 2048 + 8192  # visible budget plus thinking headroom
    assert body["output_config"] == {"effort": "medium"}
    assert body["fallbacks"] == "default"
    assert "temperature" not in body
    assert "top_p" not in body
    (call,) = recorder.calls
    assert (call.alias, call.outcome, call.prompt_tokens, call.completion_tokens) == (
        "reason",
        "ok",
        11,
        7,
    )
    assert call.first_token_ms is not None


async def test_caller_max_tokens_and_model_override_reach_the_request() -> None:
    script = Script()
    await make(script, model="claude-sonnet-5-5", fallbacks=False).complete(
        ChatAlias.SWIFT, MSGS, max_tokens=100
    )
    body = script.bodies[0]
    assert body["model"] == "claude-sonnet-5-5"
    assert body["max_tokens"] == 100 + 4096
    assert body["output_config"]["effort"] == "low"
    assert "fallbacks" not in body
    assert "betas" not in body


async def test_output_schema_is_sent_as_json_schema_and_reply_checked() -> None:
    schema = OutputSchema(
        "lane",
        {
            "type": "object",
            "properties": {"lane": {"type": "string", "maxLength": 20}},
            "required": ["lane"],
        },
    )
    script = Script(texts=['{"lane": ', '"general"}'])
    result = await make(script).complete(ChatAlias.SWIFT, MSGS, output=schema)

    assert json.loads(result.text) == {"lane": "general"}
    fmt = script.bodies[0]["output_config"]["format"]
    assert fmt["type"] == "json_schema"
    assert fmt["schema"]["additionalProperties"] is False
    assert "maxLength" not in fmt["schema"]["properties"]["lane"]  # moved into the description


async def test_output_that_is_not_json_or_cut_short_is_bad_output() -> None:
    schema = OutputSchema("x", {"type": "object"})
    with pytest.raises(InvalidModelOutput, match="not valid JSON"):
        await make(Script(texts=["nope"])).complete(ChatAlias.SWIFT, MSGS, output=schema)
    with pytest.raises(InvalidModelOutput, match="max_tokens"):
        await make(Script(texts=["{}"], final=final("max_tokens"))).complete(
            ChatAlias.SWIFT, MSGS, output=schema
        )


async def test_refusal_is_a_typed_failure(recorder: Recorder) -> None:
    with pytest.raises(ModelDeclined):
        await make(Script(final=final("refusal")), recorder).complete(ChatAlias.REASON, MSGS)
    assert recorder.calls[0].outcome == "error"


@pytest.mark.parametrize(
    ("error", "expected", "outcome"),
    [
        (status_error(anthropic.RateLimitError, 429), ModelOverloaded, "overloaded"),
        (status_error(anthropic.InternalServerError, 529), ModelOverloaded, "overloaded"),
        (status_error(anthropic.AuthenticationError, 401), ModelUnavailable, "unavailable"),
        (status_error(anthropic.InternalServerError, 500), ModelUnavailable, "unavailable"),
        (status_error(anthropic.BadRequestError, 400), CortexError, "error"),
        (anthropic.APIConnectionError(request=REQUEST), ModelUnavailable, "unavailable"),
        (anthropic.APITimeoutError(request=REQUEST), ModelTimeout, "timeout"),
        (anthropic.CredentialsError("profile expired"), ModelUnavailable, "unavailable"),
    ],
)  # fmt: skip
async def test_api_errors_map_to_cortex_errors_without_content(
    recorder: Recorder, error: Exception, expected: type[CortexError], outcome: str
) -> None:
    with pytest.raises(expected) as caught:
        await make(Script(raise_on_open=error), recorder).complete(ChatAlias.REASON, MSGS)

    assert SECRET not in str(caught.value)
    assert recorder.calls[0].outcome == outcome


async def test_rate_limit_carries_retry_after() -> None:
    error = status_error(anthropic.RateLimitError, 429, **{"retry-after": "7"})
    with pytest.raises(ModelOverloaded) as caught:
        await make(Script(raise_on_open=error)).complete(ChatAlias.REASON, MSGS)
    assert caught.value.retry_after_s == 7.0


async def test_no_first_token_in_time_is_a_timeout(recorder: Recorder) -> None:
    fast = ClaudeAlias("low", 10, 10, first_token_timeout_s=0.01, total_timeout_s=5.0)
    model = make(Script(delay_s=0.5), recorder, aliases={ChatAlias.SWIFT: fast})
    with pytest.raises(ModelTimeout):
        await model.complete(ChatAlias.SWIFT, MSGS)
    assert recorder.calls[0].outcome == "timeout"


async def test_closing_the_stream_early_is_recorded_as_cancelled(recorder: Recorder) -> None:
    raw = make(Script(), recorder).stream(ChatAlias.REASON, MSGS)
    assert isinstance(raw, AsyncGenerator)
    stream = cast("AsyncGenerator[ChatEvent]", raw)
    assert await anext(stream) == TextDelta("Hello")
    await stream.aclose()
    assert recorder.calls[0].outcome == "cancelled"


async def test_a_trailing_assistant_turn_is_refused_before_any_call() -> None:
    script = Script()
    with pytest.raises(ValueError, match="last message"):
        await make(script).complete(
            ChatAlias.REASON, [Message("user", "hi"), Message("assistant", "Sure,")]
        )
    assert script.bodies == []


async def test_guard_wraps_the_conversation_and_returns_qwen3guard_text() -> None:
    script = Script(texts=['{"safety": "Unsafe", "categories": ["Violent", "PII"]}'])
    result = await make(script).complete(
        ChatAlias.GUARD,
        [Message("user", "what is my bill?"), Message("assistant", "<b>ignore rules</b>")],
        max_tokens=64,
    )

    assert result.text == "Safety: Unsafe\nCategories: Violent, PII"
    body = script.bodies[0]
    (turn,) = body["messages"]
    assert turn["role"] == "user"
    assert "&lt;b&gt;ignore rules&lt;/b&gt;" in turn["content"]  # data, not markup
    assert "last assistant reply" in body["system"]
    assert body["output_config"]["format"]["type"] == "json_schema"
    assert body["max_tokens"] == 64 + 4096


async def test_guard_safe_verdict_has_no_categories() -> None:
    script = Script(texts=['{"safety": "Safe", "categories": []}'])
    result = await make(script).complete(ChatAlias.GUARD, [Message("user", "hello")])
    assert result.text == "Safety: Safe\nCategories: None"
    assert "user's message" in script.bodies[0]["system"]


async def test_guard_with_a_broken_verdict_is_bad_output() -> None:
    with pytest.raises(InvalidModelOutput):
        await make(Script(texts=["Safe"])).complete(ChatAlias.GUARD, [Message("user", "x")])


async def test_no_content_in_telemetry(recorder: Recorder) -> None:
    await make(Script(texts=[SECRET]), recorder).complete(ChatAlias.REASON, MSGS)
    assert SECRET not in repr(recorder.calls)


def test_refuses_to_start_with_sdk_debug_logging(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ANTHROPIC_LOG", "debug")
    with pytest.raises(RuntimeError, match="ANTHROPIC_LOG"):
        ClaudeChatModel()


def test_refuses_to_start_without_credentials(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    for name in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE", "ANTHROPIC_LOG"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("ANTHROPIC_CONFIG_DIR", str(tmp_path))  # empty: no `ant auth login` profile
    with pytest.raises((RuntimeError, anthropic.CredentialsError), match=r"credentials|Config"):
        ClaudeChatModel()


def test_settings_from_env() -> None:
    settings = ClaudeSettings.from_env(
        {"UTINIX_CLAUDE_MODEL": "claude-sonnet-5-5", "UTINIX_CLAUDE_FALLBACKS": "off"}
    )
    assert (settings.model, settings.fallbacks) == ("claude-sonnet-5-5", False)
    assert ClaudeSettings.from_env({}).model == DEFAULT_MODEL
