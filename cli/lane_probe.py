"""Run one fixed conversation through a single chat and print every reply's outcome.

Answers "is the lane classifier routing conversational messages to the general lane?"
(#241 follow-up): run it on the Spark after a deploy and read the outcomes --
`answered` with no citations on a conversational line means the general lane replied
(ADR 0021); `refused/not_found` there means the message went to the grounded lane
instead, which is the misrouting this probe exists to catch. A policy question at the
end must still answer with citations.

    cli/utinix ... runs cli tools through the backend venv, e.g.:
      uv --directory backend run python cli/lane_probe.py [--as USER]

Uses the same identity as `chat ask`: the dev identity, or a Keycloak test user when
`cli/utinix keystone up` has run. The conversation stays in one chat, so history and
the ADR 0022 rewrite are exercised between the lines.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time

import httpx
from dev_chat import API_URL, _auth  # same folder

CONVERSATION = [
    "my name is Madhan",
    "hi aMadhan",
    "whatis my name",
    "I dont have access to you name ?",
    "what is the penalty for meter tampering?",  # the grounded lane must still cite
    "what bullshit the LLM is?",
]


async def _ask_one(client: httpx.AsyncClient, chat_id: str, question: str) -> None:
    started = time.monotonic()
    answer: list[str] = []
    citations = 0
    outcome = "no stream"
    base = f"{API_URL}/api/v1/chats"
    async with client.stream(
        "POST", f"{base}/{chat_id}/messages", json={"content": question}
    ) as response:
        if response.status_code != 200:
            body = await response.aread()
            sys.stdout.write(f"  HTTP {response.status_code}: {body.decode()[:200]}\n")
            return
        async for line in response.aiter_lines():
            if not line.startswith("data: "):
                continue
            event = json.loads(line[6:])
            kind = event.get("type")
            if kind == "text.delta":
                answer.append(str(event.get("text", "")))
            elif kind == "citation":
                citations += 1
            elif kind == "message.completed":
                outcome = str(event.get("outcome"))
                if event.get("refusal_type"):
                    outcome += f"/{event['refusal_type']}"
            elif kind == "error":
                outcome += f" error={event.get('code')}"
    took = time.monotonic() - started
    sys.stdout.write(f"  {took:5.1f}s  {outcome}  citations={citations}\n")
    sys.stdout.write(f"  A: {''.join(answer).strip()[:300] or '(no text)'}\n")


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--as", dest="user", default=None, help="Keycloak test user, if up")
    args = parser.parse_args()

    base = f"{API_URL}/api/v1/chats"
    auth = _auth(args.user, mutating=True)
    async with httpx.AsyncClient(timeout=180, headers=auth) as client:
        created = await client.post(base, json={"prompt": "hello"})
        if created.status_code != 201:
            sys.exit(f"HTTP {created.status_code}: {created.text}")
        chat_id = str(created.json()["id"])
        sys.stdout.write(f"chat {chat_id}\n")
        for question in CONVERSATION:
            sys.stdout.write(f"\nQ: {question}\n")
            await _ask_one(client, chat_id, question)


if __name__ == "__main__":
    asyncio.run(main())
