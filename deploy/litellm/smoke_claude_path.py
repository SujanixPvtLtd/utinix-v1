"""The real app path to Claude: VLLMCortex -> LiteLLM proxy (upstream=anthropic) -> Claude stub.

Proves what reaches Claude for reason/draft/swift, using the same Cortex client and proxy-key
client the API builds. Needs the recording stub on :18000 and the proxy started with a copy of
litellm-config.anthropic.yaml that adds `api_base: http://host.docker.internal:18000` (README).
  cd backend && set -a && . ../deploy/litellm/.env && set +a
  uv run python ../deploy/litellm/smoke_claude_path.py ../deploy/cortex/catalogue.yaml
"""
import asyncio
import json
import os
import sys
from pathlib import Path

import httpx

from utinix.cortex.catalogue import load_catalogue
from utinix.cortex.client import VLLMCortex
from utinix.cortex.ports import ChatAlias, Message, OutputSchema
from utinix_server.gateway_engine import apply_gateway_engine, cortex_http_client

CAT = Path(sys.argv[1])
env = {"UTINIX_GATEWAY_ENGINE": "litellm", "UTINIX_LITELLM_KEY": os.environ["LITELLM_MASTER_KEY"]}
apply_gateway_engine(env)
cortex = VLLMCortex(load_catalogue(CAT), http=cortex_http_client(env))
SCHEMA = OutputSchema("answer", {"type": "object", "properties": {"a": {"type": "string"}},
                                 "required": ["a"], "additionalProperties": False})
fails = 0

def check(name, ok, detail=""):
    global fails
    fails += 0 if ok else 1
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f": {detail}"))

async def main():
    ready = await cortex.ready()
    check("ready() sees the proxy as up (key sent to /health)", ready.get("reason") is True, ready)
    for alias, out in [(ChatAlias.REASON, None), (ChatAlias.DRAFT, SCHEMA), (ChatAlias.SWIFT, None)]:
        r = await cortex.complete(alias, [Message("user", "MARKER-7731 hi")], output=out)
        last = httpx.get("http://127.0.0.1:18000/_anthropic_last").json()
        b = last["body"]
        tag = alias.value
        check(f"{tag}: answer text arrives", "Tamper penalty is 2x." in r.text, r.text)
        check(f"{tag}: usage 42/7", (r.usage.prompt_tokens, r.usage.completion_tokens) == (42, 7), r.usage)
        check(f"{tag}: model is claude-opus-5-5", b.get("model") == "claude-opus-5-5", b.get("model"))
        check(f"{tag}: no temperature/top_p (Opus 5.5 rejects them)",
              "temperature" not in b and "top_p" not in b, list(b))
        check(f"{tag}: no vLLM-only fields",
              "chat_template_kwargs" not in b and "thinking_token_budget" not in b, list(b))
        check(f"{tag}: no budget_tokens thinking (400 on Opus 5.5)",
              "budget_tokens" not in json.dumps(b.get("thinking") or {}), b.get("thinking"))
        check(f"{tag}: no forced tool_choice (400 on Opus 5.5)",
              (b.get("tool_choice") or {}).get("type") not in ("any", "tool"), b.get("tool_choice"))
        check(f"{tag}: api key sent as x-api-key", "x-api-key" in last["header_names"], last["header_names"])
        if out is not None:
            fmt = b.get("output_format") or (b.get("output_config") or {}).get("format")
            check(f"{tag}: json_schema sent as native structured output",
                  bool(fmt) and fmt.get("type") == "json_schema", {k: b.get(k) for k in ("output_format", "output_config", "tools")})
        print(f"   {tag}: max_tokens={b.get('max_tokens')} keys={sorted(b)} beta={last['anthropic_beta']!r}")
    await cortex.aclose()

asyncio.run(main())
sys.exit(1 if fails else 0)
