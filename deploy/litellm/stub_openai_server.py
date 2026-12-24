"""Recording OpenAI-compatible stub standing in for vLLM (ADR 0027 smoke harness).

Run: uv run uvicorn --app-dir ../deploy/litellm stub_openai_server:app --port 18000
It records the last request body so the smoke test can prove what the LiteLLM proxy forwards.
"""

from __future__ import annotations

import asyncio
import json
import os
from collections.abc import AsyncIterator
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

app = FastAPI()
LAST: dict[str, Any] = {}
COUNT: list[int] = []
STREAMS: dict[str, int] = {"finished": 0, "aborted": 0}
INFLIGHT: list[int] = [0, 0]  # [now, peak] requests the "model" is serving at the same moment

_USAGE = {"prompt_tokens": 42, "completion_tokens": 7}
_CHUNKS: list[dict[str, Any]] = [
    {"model": "reason", "choices": [{"delta": {"content": "Tamper "}, "finish_reason": None}]},
    {"model": "reason", "choices": [{"delta": {"content": "penalty is 2x."}, "finish_reason": None}]},
    {"model": "reason", "choices": [{"delta": {}, "finish_reason": "stop"}]},
    {"model": "reason", "choices": [], "usage": _USAGE},
]


@app.post("/v1/chat/completions")
async def chat(request: Request) -> Any:
    body: dict[str, Any] = await request.json()
    LAST.clear()
    LAST.update(body)
    COUNT.append(1)
    INFLIGHT[0] += 1
    INFLIGHT[1] = max(INFLIGHT[1], INFLIGHT[0])
    try:
        await asyncio.sleep(float(os.environ.get("SLEEP_S", "0")))
    finally:
        INFLIGHT[0] -= 1
    if body.get("stream"):

        chunk_sleep = float(os.environ.get("CHUNK_SLEEP_S", "0"))

        async def gen() -> AsyncIterator[str]:
            done = False
            try:
                for c in _CHUNKS:
                    payload = {"id": "x", "object": "chat.completion.chunk", "created": 0, **c}
                    yield f"data: {json.dumps(payload)}\n\n"
                    await asyncio.sleep(chunk_sleep)
                yield "data: [DONE]\n\n"
                done = True
            finally:
                STREAMS["finished" if done else "aborted"] += 1

        return StreamingResponse(gen(), media_type="text/event-stream")
    return JSONResponse(
        {
            "id": "x",
            "object": "chat.completion",
            "created": 0,
            "model": "reason",
            "choices": [
                {
                    "index": 0,
                    "message": {"role": "assistant", "content": "Tamper penalty is 2x."},
                    "finish_reason": "stop",
                }
            ],
            "usage": _USAGE,
        }
    )


# --- Anthropic Messages API stand-in: proves what LiteLLM sends to Claude (upstream=anthropic) ---
ANTHROPIC_LAST: dict[str, Any] = {}


def _sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps({'type': event, **data})}\n\n"


@app.post("/v1/messages")
async def anthropic_messages(request: Request) -> Any:
    body: dict[str, Any] = await request.json()
    ANTHROPIC_LAST.clear()
    ANTHROPIC_LAST.update(
        body=body,
        header_names=sorted(request.headers.keys()),  # names only: never record key values
        anthropic_beta=request.headers.get("anthropic-beta", ""),
    )
    model = body.get("model", "")
    structured = body.get("output_format") or (body.get("output_config") or {}).get("format")
    text = ['{"a": ', '"Tamper penalty is 2x."}'] if structured else ["Tamper ", "penalty is 2x."]
    if not body.get("stream"):
        return JSONResponse(
            {
                "id": "msg_x", "type": "message", "role": "assistant", "model": model,
                "content": [{"type": "text", "text": "".join(text)}],
                "stop_reason": "end_turn", "stop_sequence": None,
                "usage": {"input_tokens": 42, "output_tokens": 7},
            }
        )  # fmt: skip

    async def gen() -> AsyncIterator[str]:
        msg = {"id": "msg_x", "type": "message", "role": "assistant", "model": model,
               "content": [], "stop_reason": None, "stop_sequence": None,
               "usage": {"input_tokens": 42, "output_tokens": 1}}  # fmt: skip
        yield _sse("message_start", {"message": msg})
        # Opus 5.5 always thinks; with display "omitted" the block carries no text.
        yield _sse("content_block_start", {"index": 0, "content_block": {"type": "thinking", "thinking": ""}})
        yield _sse("content_block_delta", {"index": 0, "delta": {"type": "signature_delta", "signature": "sig"}})
        yield _sse("content_block_stop", {"index": 0})
        yield _sse("content_block_start", {"index": 1, "content_block": {"type": "text", "text": ""}})
        for t in text:
            yield _sse("content_block_delta", {"index": 1, "delta": {"type": "text_delta", "text": t}})
        yield _sse("content_block_stop", {"index": 1})
        yield _sse("message_delta", {"delta": {"stop_reason": "end_turn", "stop_sequence": None},
                                     "usage": {"output_tokens": 7}})  # fmt: skip
        yield _sse("message_stop", {})

    return StreamingResponse(gen(), media_type="text/event-stream")


@app.get("/_anthropic_last")
async def anthropic_last() -> dict[str, Any]:
    return ANTHROPIC_LAST


@app.get("/v1/models")
async def models() -> dict[str, Any]:
    return {"object": "list", "data": [{"id": "reason", "object": "model"}]}


@app.get("/_last_request")
async def last_request() -> dict[str, Any]:
    return LAST


@app.get("/_count")
async def count() -> dict[str, int]:
    return {"count": len(COUNT)}


@app.get("/_peak")
async def peak() -> dict[str, int]:
    """Highest number of requests in flight at once since the last reset."""
    return {"now": INFLIGHT[0], "peak": INFLIGHT[1]}


@app.post("/_peak/reset")
async def peak_reset() -> dict[str, int]:
    INFLIGHT[1] = INFLIGHT[0]
    return {"peak": INFLIGHT[1]}


@app.get("/_streams")
async def streams() -> dict[str, int]:
    return dict(STREAMS)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
