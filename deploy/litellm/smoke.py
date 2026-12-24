"""Smoke test: what does the LiteLLM proxy forward to vLLM? (ADR 0027, plan Task 1)

Needs the recording stub (stub_openai_server.py) on STUB and the proxy container on PROXY.
  uv run python ../deploy/litellm/smoke.py              # pass-through, usage, logs, health
  uv run python ../deploy/litellm/smoke.py concurrency  # with the stub started SLEEP_S=3
"""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import time
from typing import Any

import httpx

PROXY = os.environ.get("PROXY", "http://127.0.0.1:4000")
STUB = os.environ.get("STUB", "http://127.0.0.1:18000")
KEY = os.environ.get("LITELLM_MASTER_KEY", "")
AUTH = {"Authorization": f"Bearer {KEY}"}
MARKER = "MARKER-7731"
JSON_SCHEMA = {"type": "json_schema", "json_schema": {"name": "v", "schema": {"type": "object"}, "strict": True}}


def _stream(body: dict[str, Any]) -> tuple[str, dict[str, Any] | None]:
    text, usage = "", None
    with httpx.stream("POST", f"{PROXY}/v1/chat/completions", json=body, headers=AUTH, timeout=60) as r:
        r.raise_for_status()
        for line in r.iter_lines():
            if not line.startswith("data:") or line.strip() == "data: [DONE]":
                continue
            chunk = json.loads(line[5:])
            for ch in chunk.get("choices") or []:
                text += (ch.get("delta") or {}).get("content") or ""
            if chunk.get("usage"):
                usage = chunk["usage"]
    return text, usage


def _last() -> dict[str, Any]:
    return httpx.get(f"{STUB}/_last_request").json()


def _base(thinking: bool) -> dict[str, Any]:
    return {
        "model": "reason",
        "messages": [{"role": "user", "content": f"{MARKER} hi"}],
        "stream": True,
        "stream_options": {"include_usage": True},
        "max_tokens": 64,
        "chat_template_kwargs": {"enable_thinking": thinking},
    }


def check_models() -> None:
    ids = {m["id"] for m in httpx.get(f"{PROXY}/v1/models", headers=AUTH).json()["data"]}
    assert ids == {"reason"}, ids


RESULT: dict[str, Any] = {}


def check_passthrough_reason() -> None:
    RESULT["text"], RESULT["usage"] = _stream(_base(False))
    last = _last()
    assert last.get("chat_template_kwargs") == {"enable_thinking": False}, last
    assert last.get("model") == "reason", last
    assert last.get("max_tokens") == 64, last


def check_passthrough_draft() -> None:
    body = _base(True) | {"thinking_token_budget": 2048, "response_format": JSON_SCHEMA}
    _stream(body)
    last = _last()
    assert last.get("chat_template_kwargs") == {"enable_thinking": True}, last
    assert last.get("thinking_token_budget") == 2048, last
    assert last.get("response_format") == JSON_SCHEMA, last


def check_usage_equality() -> None:
    usage = RESULT["usage"] or {}
    assert (usage.get("prompt_tokens"), usage.get("completion_tokens")) == (42, 7), usage
    assert RESULT["text"] == "Tamper penalty is 2x.", RESULT["text"]


def check_no_content_in_proxy_logs() -> None:
    logs = subprocess.run(["docker", "logs", "utinix-litellm"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    assert MARKER not in logs.stdout + logs.stderr, "prompt content found in proxy logs"


def check_refuses_calls_without_the_key() -> None:
    """Nothing reaches the model through the proxy without the master key (no Conduit bypass)."""
    r = httpx.post(f"{PROXY}/v1/chat/completions", json=_base(False) | {"stream": False}, timeout=30)
    assert r.status_code == 401, r.status_code


def check_health_is_cached() -> None:
    c0 = httpx.get(f"{STUB}/_count").json()["count"]
    httpx.get(f"{PROXY}/health", headers=AUTH, timeout=30)
    c1 = httpx.get(f"{STUB}/_count").json()["count"]
    assert c1 == c0, f"/health hit the model {c1 - c0} time(s)"


async def _one(client: httpx.AsyncClient) -> httpx.Response:
    return await client.post(f"{PROXY}/v1/chat/completions", json=_base(False) | {"stream": False}, headers=AUTH)


def check_concurrency_backstop() -> None:
    """40 at once: vLLM must never serve more than 32 at the same moment.

    Measured at the stub (its peak in-flight count), not by counting 429s: LiteLLM queues briefly
    for a free slot before rejecting, so 429s alone understate the cap. Needs the stub started
    with SLEEP_S=2 so the requests overlap.
    """
    httpx.post(f"{STUB}/_peak/reset")

    async def run() -> list[httpx.Response]:
        async with httpx.AsyncClient(timeout=120) as c:
            return list(await asyncio.gather(*(_one(c) for _ in range(40))))

    responses = asyncio.run(run())
    codes = [r.status_code for r in responses]
    peak = httpx.get(f"{STUB}/_peak").json()["peak"]
    shed = [r for r in responses if r.status_code == 429]
    print(f"   status codes: { {c: codes.count(c) for c in set(codes)} }, peak at vLLM: {peak}")
    if shed:
        print(f"   Retry-After on 429: {shed[0].headers.get('retry-after')!r}")
    assert peak <= 32, f"vLLM saw {peak} requests at once (cap is 32)"
    assert peak > 1, "requests did not overlap; start the stub with SLEEP_S=2"


def check_disconnect_propagates() -> None:
    """A client that hangs up mid-stream must abort the upstream vLLM generation too.

    Otherwise vLLM keeps generating after Conduit has released its permit, and real load at vLLM
    drifts past 32. Needs the stub started with CHUNK_SLEEP_S=2.
    """
    before = httpx.get(f"{STUB}/_streams").json()
    with httpx.stream(
        "POST", f"{PROXY}/v1/chat/completions", json=_base(False), headers=AUTH, timeout=60
    ) as r:
        for line in r.iter_lines():
            if line.startswith("data:"):
                break  # first chunk received; hang up now
    deadline = time.monotonic() + 15
    after = before
    while time.monotonic() < deadline:
        after = httpx.get(f"{STUB}/_streams").json()
        if after["aborted"] > before["aborted"] or after["finished"] > before["finished"]:
            break
        time.sleep(0.5)
    assert after["aborted"] == before["aborted"] + 1, f"upstream not aborted: {before} -> {after}"


VAULT_DB = os.environ.get("VAULT_DB_CONTAINER", "utinix-dev-db")


def _vault(sql: str) -> str:
    argv = ["docker", "exec", VAULT_DB, "psql", "-U", "postgres", "-d", "utinix", "-tAc", sql]
    return subprocess.run(argv, capture_output=True, text=True, check=True, encoding="utf-8").stdout.strip()


def check_spend_metadata_in_vault_without_content() -> None:
    """A request through the proxy leaves a spend row in Vault's litellm schema, and no prompt text.

    LiteLLM writes spend rows in batches, so this polls for up to 90 s.
    """
    before = int(_vault('select count(*) from litellm."LiteLLM_SpendLogs"'))
    _stream(_base(False))
    deadline, after = time.monotonic() + 90, before
    while time.monotonic() < deadline and after <= before:
        time.sleep(5)
        after = int(_vault('select count(*) from litellm."LiteLLM_SpendLogs"'))
    assert after > before, "no spend row reached Vault within 90 s"
    row = _vault(
        'select prompt_tokens, completion_tokens from litellm."LiteLLM_SpendLogs" '
        'order by "startTime" desc limit 1'
    )
    assert row == "42|7", row
    dump = subprocess.run(
        ["docker", "exec", VAULT_DB, "pg_dump", "-U", "postgres", "-d", "utinix", "-n", "litellm", "--data-only"],
        capture_output=True, text=True, check=True, encoding="utf-8", errors="replace",
    ).stdout  # fmt: skip
    assert MARKER not in dump, "prompt content found in Vault's litellm schema"


def main() -> int:
    modes = {
        "concurrency": [check_concurrency_backstop],
        "disconnect": [check_disconnect_propagates],
        "vault": [check_spend_metadata_in_vault_without_content],
    }
    checks = modes[sys.argv[1]] if sys.argv[1:] else [
        check_models,
        check_passthrough_reason,
        check_passthrough_draft,
        check_usage_equality,
        check_no_content_in_proxy_logs,
        check_health_is_cached,
        check_refuses_calls_without_the_key,
    ]
    failed = 0
    for check in checks:
        try:
            check()
            print(f"PASS {check.__name__}")
        except Exception as exc:  # noqa: BLE001 - report every check
            failed += 1
            print(f"FAIL {check.__name__}: {exc}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
