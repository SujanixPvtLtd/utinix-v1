"""Utinix work console: every port with a live check, model tests, and a box to ask the model.

    cli/utinix console start        # web page on http://127.0.0.1:13080
    cli/utinix status | test | urls | ask "question"

Runs in the backend venv (for PyYAML). Reads model ports and aliases from the Forge catalogue,
so this file never disagrees with what runs. No user text is logged or stored anywhere: the
server writes no access log, and questions go straight to the model and back (I-1).
Bound to 127.0.0.1: the question box reaches the raw model with no login, so it is not for
the office LAN. The page is read-only apart from asking; starting and stopping is the CLI's job.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import socket
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[1]
CATALOGUE = ROOT / "deploy" / "cortex" / "catalogue.yaml"
PAGE = Path(__file__).with_name("console.html")
OFFSET = 10000  # run-local.sh serves catalogue port + 10000 on 127.0.0.1
CONSOLE_PORT = int(os.environ.get("UTINIX_CONSOLE_PORT", "13080"))
CONSOLE_ADDR = os.environ.get("UTINIX_CONSOLE_ADDR", "127.0.0.1")
LAN_IP = os.environ.get("UTINIX_LAN_IP", "192.168.0.127")
FLOOR_GIB = 30
MAX_QUESTION = 4000
PLAYBOOK = (
    "https://github.com/SujanixPvtLtd/utinix-v1/blob/main/docs/playbook/lourdu-raju-e2e-playbook.md"
)
CSP = "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"


def out(text: str = "", *, end: str = "\n", err: bool = False) -> None:
    stream = sys.stderr if err else sys.stdout
    stream.write(text + end)
    stream.flush()


def catalogue() -> dict[str, Any]:
    data: dict[str, Any] = yaml.safe_load(CATALOGUE.read_text(encoding="utf-8"))
    return data


def services() -> list[dict[str, Any]]:
    """Everything that listens, in the order a person reads it. probe: http path or tcp."""
    cat = catalogue()
    models = [
        {
            "group": "Forge models",
            "name": f"{name} ({spec['model'].split('/')[-1]})",
            "owner": "Lourdu (Forge)",
            "port": spec["port"] + OFFSET,
            "probe": "/health",
            "url": None,
        }
        for name, spec in cat["servers"].items()
    ]
    local = "http://127.0.0.1"
    rest = [
        ("API", "utinix-api", "everyone", 8000, "/api/v1/healthz", f"{local}:8000/api/v1/healthz"),
        ("API", "API metrics", "Lourdu (Pulse)", 19464, "/metrics", None),
        ("API", "bench metrics (smoke only)", "Lourdu (Pulse)", 19465, "/metrics", None),
        (
            "Pulse",
            "Grafana (office LAN)",
            "Lourdu + Indra",
            13000,
            "/api/health",
            f"http://{LAN_IP}:13000",
        ),
        ("Pulse", "Prometheus", "Lourdu + Indra", 19090, "/-/ready", f"{local}:19090/alerts"),
        ("Pulse", "Alertmanager", "Lourdu + Indra", 19093, "/-/ready", f"{local}:19093"),
        ("Pulse", "Loki (logs, 180 d)", "Lourdu + Indra", 13100, "/ready", None),
        ("Pulse", "Tempo (traces)", "Lourdu + Indra", 13200, "/ready", None),
        ("Pulse", "OTel collector health", "Lourdu + Indra", 13133, "/", None),
        ("Pulse", "OTLP gRPC in", "Lourdu + Indra", 14317, "tcp", None),
        ("Pulse", "OTLP HTTP in", "Lourdu + Indra", 14318, "tcp", None),
        ("Pulse", "node-exporter", "Lourdu + Indra", 19100, "/metrics", None),
        ("Console", "this console", "Lourdu", CONSOLE_PORT, "/api/ping", f"{local}:{CONSOLE_PORT}"),
    ]
    keys = ("group", "name", "owner", "port", "probe", "url")
    return models + [dict(zip(keys, row, strict=True)) for row in rest]


def probe(svc: dict[str, Any]) -> dict[str, Any]:
    start = time.perf_counter()
    try:
        if svc["probe"] == "tcp":
            with socket.create_connection(("127.0.0.1", svc["port"]), timeout=2):
                code = 0
        else:
            req = urllib.request.Request(f"http://127.0.0.1:{svc['port']}{svc['probe']}")
            with urllib.request.urlopen(req, timeout=3) as resp:  # noqa: S310 - fixed local URL
                code = resp.status
        up, detail = True, ("open" if code == 0 else f"HTTP {code}")
    except urllib.error.HTTPError as exc:
        # Loki and Tempo answer 503 for ~15 s after a start while their ingester settles.
        up, detail = False, "starting" if exc.code == 503 else f"HTTP {exc.code}"
    except OSError as exc:
        up, detail = False, "refused" if isinstance(exc, ConnectionRefusedError) else "no answer"
        if isinstance(exc, urllib.error.URLError) and isinstance(
            exc.reason, ConnectionRefusedError
        ):
            detail = "refused"
    ms = round((time.perf_counter() - start) * 1000, 1)
    return {**svc, "up": up, "detail": detail, "ms": ms}


def memory() -> dict[str, float]:
    info = dict(
        line.split(":", 1) for line in Path("/proc/meminfo").read_text().splitlines() if ":" in line
    )

    def gib(key: str) -> float:
        return round(int(info[key].split()[0]) / 1048576, 1)

    return {
        "available_gib": gib("MemAvailable"),
        "total_gib": gib("MemTotal"),
        "floor_gib": FLOOR_GIB,
    }


def status() -> dict[str, Any]:
    with ThreadPoolExecutor(max_workers=16) as pool:
        rows = list(pool.map(probe, services()))
    return {"services": rows, "memory": memory(), "checked": time.strftime("%H:%M:%S")}


def chat_aliases() -> dict[str, dict[str, Any]]:
    cat = catalogue()
    return {
        name: {
            **alias,
            "served": alias["server"],
            "port": cat["servers"][alias["server"]]["port"] + OFFSET,
        }
        for name, alias in cat["aliases"].items()
        if cat["servers"][alias["server"]].get("kind") == "chat"
    }


def _post(port: int, path: str, body: dict[str, Any], timeout: float) -> Any:
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}{path}",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    return urllib.request.urlopen(req, timeout=timeout)  # noqa: S310 - fixed local URL


def ask(alias: str, question: str) -> Iterator[dict[str, Any]]:
    """Stream an answer as events: token / done / error. Hidden thinking is never returned."""
    aliases = chat_aliases()
    if alias not in aliases:
        yield {"t": "error", "v": f"unknown alias {alias!r}; use one of {', '.join(aliases)}"}
        return
    question = question.strip()
    if not question or len(question) > MAX_QUESTION:
        yield {"t": "error", "v": f"ask 1 to {MAX_QUESTION} characters"}
        return
    cfg = aliases[alias]
    body: dict[str, Any] = {
        "model": cfg["served"],
        "messages": [{"role": "user", "content": question}],
        "stream": True,
        "stream_options": {"include_usage": True},
        "chat_template_kwargs": {"enable_thinking": bool(cfg.get("thinking"))},
        "max_tokens": cfg.get("max_tokens", 1024),
    }
    if cfg.get("thinking") and cfg.get("thinking_budget"):
        body["thinking_token_budget"] = cfg["thinking_budget"]
    if cfg.get("temperature") is not None:
        body["temperature"] = cfg["temperature"]
    start = time.perf_counter()
    first: float | None = None
    tokens = 0
    finish = "unknown"
    try:
        with _post(
            cfg["port"], "/v1/chat/completions", body, cfg.get("total_timeout_s", 300)
        ) as resp:
            for raw in resp:
                line = raw.decode().strip()
                if not line.startswith("data:") or line == "data: [DONE]":
                    continue
                chunk = json.loads(line[5:])
                if chunk.get("usage"):
                    tokens = chunk["usage"].get("completion_tokens", tokens)
                for choice in chunk.get("choices", []):
                    text = choice.get("delta", {}).get("content")
                    if text:
                        first = first or time.perf_counter()
                        yield {"t": "token", "v": text}
                    finish = choice.get("finish_reason") or finish
    except (OSError, ValueError) as exc:
        yield {
            "t": "error",
            "v": f"{alias}: {type(exc).__name__} (is the model up? utinix models status)",
        }
        return
    total = time.perf_counter() - start
    yield {
        "t": "done",
        "alias": alias,
        "first_word_ms": round((first - start) * 1000) if first else None,
        "total_ms": round(total * 1000),
        "tokens": tokens,
        "tok_per_s": round(tokens / total, 1) if total else None,
        "finish": finish,
    }


def selftest() -> list[dict[str, Any]]:
    """Fixed, non-personal inputs through every model, via the real Cortex client for embed and
    rerank (it adds the reranker's prompt format). Same idea as forge-smoke, in seconds."""
    for name, spec in catalogue()["servers"].items():
        os.environ.setdefault(
            f"UTINIX_CORTEX_URL_{name.upper().replace('-', '_')}",
            f"http://127.0.0.1:{spec['port'] + OFFSET}",
        )
    from utinix.cortex.catalogue import load_catalogue  # noqa: PLC0415 - after the env is set
    from utinix.cortex.client import VLLMCortex  # noqa: PLC0415
    from utinix.cortex.errors import CortexError  # noqa: PLC0415

    docs = [
        "The canteen opens at 9 in the morning.",
        "Section 4.2: tampering with a domestic meter attracts a penalty.",
        "Bills are due within 15 days of issue.",
    ]
    checks: list[dict[str, Any]] = []

    def record(name: str, start: float, ok: bool, detail: str) -> None:
        ms = round((time.perf_counter() - start) * 1000, 1)
        checks.append({"check": name, "ok": ok, "detail": detail, "ms": ms})

    async def via_cortex() -> None:
        cortex = VLLMCortex(load_catalogue(CATALOGUE))
        try:
            start = time.perf_counter()
            try:
                vec = (await cortex.embed(["meter tampering penalty"], kind="query"))[0]
                record("embed", start, True, f"{len(vec)} dims")
            except CortexError as exc:
                record("embed", start, False, type(exc).__name__)
            start = time.perf_counter()
            try:
                top = (await cortex.rerank("penalty for meter tampering", docs, top_n=1))[0]
                right = "tampering" in docs[top.index]
                record(
                    "rerank",
                    start,
                    right,
                    f"top: {docs[top.index][:32]!r} score {top.score:.3f}"
                    + ("" if right else " (WRONG passage)"),
                )
            except CortexError as exc:
                record("rerank", start, False, type(exc).__name__)
        finally:
            await cortex.aclose()

    asyncio.run(via_cortex())
    start = time.perf_counter()
    events = list(ask("swift", "Reply with the single word: ready"))
    done = next((e for e in events if e["t"] in ("done", "error")), {"t": "error", "v": "no reply"})
    if done["t"] == "error":
        record("answer (swift)", start, False, str(done["v"]))
    else:
        words = "".join(e["v"] for e in events if e["t"] == "token").strip()
        record(
            "answer (swift)",
            start,
            bool(words),
            f"{words[:20]!r} first word {done['first_word_ms']} ms",
        )
    return checks


class Handler(BaseHTTPRequestHandler):
    server_version = "utinix-console"

    def log_message(self, format: str, *args: Any) -> None:
        """No access log: nothing about a request is written anywhere (I-1)."""

    def _json(self, data: Any, code: int = 200) -> None:
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/":
            body = PAGE.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Security-Policy", CSP)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/api/ping":
            self._json({"ok": True})
        elif self.path == "/api/status":
            self._json(status())
        elif self.path == "/api/aliases":
            self._json(
                {
                    k: {"thinking": bool(v.get("thinking")), "max_tokens": v.get("max_tokens")}
                    for k, v in chat_aliases().items()
                }
            )
        else:
            self._json({"error": "not found"}, 404)

    def do_POST(self) -> None:
        if self.path == "/api/selftest":
            self._json(selftest())
            return
        if self.path != "/api/ask":
            self._json({"error": "not found"}, 404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if length > MAX_QUESTION * 4 + 200:
            self._json({"error": "too long"}, 413)
            return
        try:
            req = json.loads(self.rfile.read(length))
            alias, question = str(req["alias"]), str(req["question"])
        except (ValueError, KeyError, TypeError):
            self._json({"error": "send {alias, question}"}, 400)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        for event in ask(alias, question):
            self.wfile.write((json.dumps(event) + "\n").encode())
            self.wfile.flush()


def _required_down(data: dict[str, Any]) -> list[str]:
    return [r["name"] for r in data["services"] if not r["up"] and "smoke only" not in r["name"]]


def _print_status(wait_s: int = 0) -> int:
    data = status()
    deadline = time.monotonic() + wait_s
    while _required_down(data) and time.monotonic() < deadline:
        time.sleep(3)
        data = status()
    group = None
    for row in data["services"]:
        if row["group"] != group:
            group = row["group"]
            out(f"\n{group}")
        mark = "up  " if row["up"] else "DOWN"
        url = f"  {row['url']}" if row["url"] else ""
        out(
            f"  {mark}  {row['port']:>5}  {row['name']:<42} {row['detail']:<9} "
            f"{row['ms']:>6} ms{url}"
        )
    mem = data["memory"]
    floor = "ok" if mem["available_gib"] >= mem["floor_gib"] else "BELOW FLOOR"
    out(
        f"\nmemory available {mem['available_gib']} of {mem['total_gib']} GiB "
        f"(floor {mem['floor_gib']}, {floor})"
    )
    return 1 if _required_down(data) else 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="console.py")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("serve")
    p_status = sub.add_parser("status")
    p_status.add_argument("--wait", type=int, default=0, help="seconds to wait for all to be up")
    sub.add_parser("test")
    sub.add_parser("urls")
    p_ask = sub.add_parser("ask")
    p_ask.add_argument("-a", "--alias", default="reason")
    p_ask.add_argument("question", nargs="+")
    args = parser.parse_args()

    if args.cmd == "serve":
        server = ThreadingHTTPServer((CONSOLE_ADDR, CONSOLE_PORT), Handler)
        out(f"utinix console on http://{CONSOLE_ADDR}:{CONSOLE_PORT}")
        server.serve_forever()
    if args.cmd == "status":
        return _print_status(args.wait)
    if args.cmd == "test":
        code = _print_status()
        out("\nmodel checks")
        for c in selftest():
            out(
                f"  {'ok  ' if c['ok'] else 'FAIL'}  {c['check']:<16} {c['ms']:>8} ms  "
                f"{c['detail']}"
            )
            code = code or (0 if c["ok"] else 1)
        return code
    if args.cmd == "urls":
        for row in services():
            if row["url"]:
                out(f"{row['name']:<28} {row['url']}")
        out(f"{'playbook':<28} {PLAYBOOK}")
        return 0
    if args.cmd == "ask":
        for event in ask(args.alias, " ".join(args.question)):
            if event["t"] == "token":
                sys.stdout.write(event["v"])
                sys.stdout.flush()
            elif event["t"] == "error":
                out(f"error: {event['v']}", err=True)
                return 1
            else:
                out(
                    f"\n\n[{event['alias']}] first word {event['first_word_ms']} ms, "
                    f"{event['tokens']} tokens in {event['total_ms']} ms "
                    f"({event['tok_per_s']} tok/s)"
                )
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
