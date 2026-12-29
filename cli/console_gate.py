"""Sign-in gate for the console on the office LAN (dev only).

The console itself has no login and stays bound to 127.0.0.1. `cli/lan_proxy.py` serves it on
the LAN through Caddy, which asks GATE_PATH here (`forward_auth`) before every request and
passes it on only on a 2xx. The proxy also sends that origin's `/auth/*` to the API, so the
Keystone session cookie (`__Host-`, SameSite=Strict) belongs to the console's LAN origin.

Who gets in: a console sign-in (`app=console`: second factor, 30-minute idle sign-out) whose
held roles include `platform_admin`, the same bar as admin work in the API (AD-US-17). The check
is the API's own `/api/v1/me`, so this file decides nothing about who someone is (I-2). Nothing
about the caller is logged or echoed back (I-1).
"""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Any, cast

GATE_PATH = "/lan-gate"
API_ME = "http://127.0.0.1:8000/api/v1/me"
SESSION_COOKIE = "__Host-utinix_session"
APP = "console"
ROLE = "platform_admin"
LOGIN = "/auth/login?app=console"


@dataclass(frozen=True)
class Verdict:
    status: int
    body: str
    content_type: str = "text/plain; charset=utf-8"
    headers: dict[str, str] = field(default_factory=dict[str, str])


def session_cookie(header: str) -> str | None:
    """The Keystone session cookie's value from a Cookie header, if there is one."""
    for part in header.split(";"):
        name, sep, value = part.strip().partition("=")
        if sep and name == SESSION_COOKIE and value:
            return value
    return None


def fetch_me(session: str | None) -> dict[str, Any] | None:
    """The API's view of this session; None when it is not a signed-in session.

    Raises OSError when the API cannot be asked (the gate then fails closed)."""
    if session is None:
        return None
    request = urllib.request.Request(API_ME, headers={"Cookie": f"{SESSION_COOKIE}={session}"})
    try:
        with urllib.request.urlopen(request, timeout=5) as response:  # noqa: S310 - fixed loopback URL
            body = json.load(response)
    except urllib.error.HTTPError as refused:
        if refused.code in (401, 403):
            return None
        raise OSError(f"the API answered {refused.code}") from None
    except ValueError:
        raise OSError("the API did not answer JSON") from None
    return cast(dict[str, Any], body) if isinstance(body, dict) else None


def decide(me: dict[str, Any] | None, method: str, uri: str) -> Verdict:
    """Let the request through (200), send the browser to sign in, or refuse."""
    raw = me.get("flags") if me else None
    flags = cast(dict[str, Any], raw) if isinstance(raw, dict) else {}
    if flags.get("app") != APP:
        if method == "GET" and not uri.startswith("/api/"):
            target = f"{LOGIN}&return_to={urllib.parse.quote(uri or '/', safe='/')}"
            return Verdict(302, "Sign in first.", headers={"Location": target})
        return Verdict(
            401,
            json.dumps({"error": f"sign in to the console first: {LOGIN}"}),
            "application/json",
        )
    roles = flags.get("roles")
    if not isinstance(roles, list) or ROLE not in cast(list[Any], roles):
        return Verdict(
            403,
            "You are signed in, but the Utinix console needs the platform_admin role.\n",
        )
    return Verdict(200, "ok")


def check(cookie_header: str, method: str, uri: str) -> Verdict:
    """The whole gate: ask the API about the session, then decide. Fails closed."""
    try:
        me = fetch_me(session_cookie(cookie_header))
    except OSError:
        return Verdict(503, "The console's sign-in check cannot reach the Utinix API right now.\n")
    return decide(me, method.upper(), uri)
