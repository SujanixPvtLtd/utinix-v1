"""`policy.get(key, scope)`: read a policy value through Vault and validate it, fail closed.

Only policy objects listed in `VALIDATORS` can be read; each has a validator that rejects any
value it does not fully understand. Today that is `shield.custom_patterns` (AD-SF-06, the admin's
masking patterns, validated by Shield's own rules) and `gateway.limits` (AD-GW-11), the token and
question limits Conduit applies per department scope (`department:<name>`; Conduit itself falls
back to `department:unassigned`). The numbers are set by ChangeRequests (I-9), never here: there
are no defaults, so a missing or bad value surfaces as an error and Conduit denies with 503.

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Final, cast

from utinix.policy.ports import PolicyPort, PolicyValueReader
from utinix.shield.api import PatternValueError, set_from_value, set_to_value

GATEWAY_LIMITS: Final = "gateway.limits"
SHIELD_CUSTOM_PATTERNS: Final = "shield.custom_patterns"
GATEWAY_LIMITS_KEYS: Final = frozenset(
    {
        "user_tokens_per_minute",
        "user_burst_tokens",
        "department_tokens_per_minute",
        "department_burst_tokens",
        "user_requests_per_minute",  # POL-GW-01: questions per user (#621)
    }
)
# The same ceiling Conduit enforces (`MAX_LIMIT`); far above any real budget.
MAX_LIMIT: Final = 10**12


class PolicyValueMissing(LookupError):
    """The key is not a readable policy object, or no ChangeRequest has set it for the scope."""


class PolicyValueInvalid(ValueError):
    """The stored value does not match its policy object's shape. Names the key, not the value."""


def validate_gateway_limits(value: object) -> Mapping[str, object]:
    """Exactly the five limits Conduit's `parse_limits` requires (four token limits and questions
    per user per minute), each a whole number from 1 to `MAX_LIMIT`.

    An unknown key is rejected too: a misspelt limit must not leave the real one unset.
    """
    if not isinstance(value, dict):
        raise PolicyValueInvalid(f"{GATEWAY_LIMITS} must be an object")
    raw = cast("dict[str, object]", value)  # a JSON object: its keys are strings
    keys = frozenset(raw)
    if keys != GATEWAY_LIMITS_KEYS:
        missing = sorted(GATEWAY_LIMITS_KEYS - keys)
        unknown = sorted(keys - GATEWAY_LIMITS_KEYS)
        raise PolicyValueInvalid(f"{GATEWAY_LIMITS}: missing {missing}, unknown {unknown}")
    limits: dict[str, object] = {}
    for key in sorted(GATEWAY_LIMITS_KEYS):
        number = raw[key]
        if isinstance(number, bool) or not isinstance(number, int):
            raise PolicyValueInvalid(f"{GATEWAY_LIMITS}.{key} must be a whole number")
        if not 1 <= number <= MAX_LIMIT:
            raise PolicyValueInvalid(f"{GATEWAY_LIMITS}.{key} must be from 1 to {MAX_LIMIT}")
        limits[key] = number
    return limits


def validate_custom_patterns(value: object) -> Mapping[str, object]:
    """The admin's custom masking patterns, checked by Shield's own rules (slug ids, upper-case
    labels, bounded and non-backtracking expressions, examples that match). The error names
    Shield's codes, never an expression, example or name (I-1)."""
    try:
        return set_to_value(set_from_value(value))
    except PatternValueError as exc:
        raise PolicyValueInvalid(f"{SHIELD_CUSTOM_PATTERNS}: {', '.join(exc.codes)}") from None


VALIDATORS: Final[Mapping[str, Callable[[object], Mapping[str, object]]]] = {
    GATEWAY_LIMITS: validate_gateway_limits,
    SHIELD_CUSTOM_PATTERNS: validate_custom_patterns,
}


class PolicyReader:
    """Implements `PolicyPort` over Vault's `PolicyValueReader`. Holds no cache and no state:
    Conduit caches `gateway.limits` for 30 s and never serves an expired value."""

    def __init__(self, values: PolicyValueReader) -> None:
        self._values = values

    async def get(self, key: str, scope: str) -> Mapping[str, object]:
        validate = VALIDATORS.get(key)
        if validate is None:
            raise PolicyValueMissing(f"{key!r} is not a readable policy object")
        value = await self._values.read(key, scope)
        if value is None:
            raise PolicyValueMissing(f"{key} is not set for this scope")
        return validate(value)


class PolicyPatternSource:
    """Implements Shield's `PatternSource` over `policy.get`: the org's `shield.custom_patterns`,
    or `None` while no ChangeRequest has set it. Invalid values and outages pass through."""

    def __init__(self, policy: PolicyPort, scope: str = "org") -> None:
        self._policy = policy
        self._scope = scope

    async def read(self) -> object | None:
        try:
            return await self._policy.get(SHIELD_CUSTOM_PATTERNS, self._scope)
        except PolicyValueMissing:
            return None
