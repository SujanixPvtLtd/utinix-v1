"""Custom masking patterns (AD-SF-06), the India PII pack listing (AD-SF-04) and test masking
(AD-SF-05).

Admins add patterns for identifiers the built-in rules do not know (a voter ID, a staff
number). A pattern goes live only if it compiles, has no nested quantifier (slow on crafted
input), matches none of the empty string or its negative examples, and matches all of its
positive examples. Custom patterns run after the Tier-0 rules, on already masked text, so they
can only mask more. Publishing is meant to sit behind a four-eyes ChangeRequest (I-9).

Like a built-in identifier, each pattern says what happens in prompts, answers and logs, with the
same limits as the built-in policy: prompts mask or allow (I-6 masks what the model reads, and
a user is never refused for their own data), answers mask, allow or block (refuse the answer),
and logs always mask (I-1). There is no tokenise: a reversible token is an unmask path (I-6).
Removing a pattern is publishing a newer set without it; from then on it masks and blocks
nothing.

The approved set is stored as the policy value ``shield.custom_patterns`` (``set_to_value`` and
``set_from_value``), which only ``governance.apply_change_request()`` writes, after four-eyes
approval in the database (I-9).

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import cast

from utinix.contracts.text import MaskedText
from utinix.shield.internal.pii_policy import DEFAULT_POLICY, LOG, Audience, PiiAction, PiiRule
from utinix.shield.internal.tier0 import mask_text
from utinix.shield.ports import IdentifierKind

MAX_PATTERNS = 50
MAX_REGEX = 200
MAX_NAME = 60
KEEP_VERSIONS = 5
_LABEL = re.compile(r"[A-Z][A-Z0-9_]{1,19}")
# Ids go into rail reasons (``custom:<id>``) and so into the decision log: a slug only, so an
# id can never carry a number or a name (I-1).
_ID = re.compile(r"[a-z][a-z0-9_-]{1,39}")
_NESTED = re.compile(r"\((?:[^()\\]|\\.)*[+*}]\)[+*{]")
_BACKREFERENCE = re.compile(r"\\[1-9]|\(\?P=")


@dataclass(frozen=True, slots=True)
class CustomPattern:
    id: str
    label: str  # shown in the mask, upper case, e.g. "VOTER_ID"
    regex: str
    keep_last: int = 0  # characters kept at the end, 0 to 4
    should_match: tuple[str, ...] = ()
    should_not_match: tuple[str, ...] = ()
    prompt: PiiAction = PiiAction.MASK  # in the question the model reads: mask or allow
    answer: PiiAction = PiiAction.MASK  # in the answer the user reads: mask, allow or block
    log: PiiAction = PiiAction.MASK  # in a log: always mask (I-1)
    name: str = ""  # shown in the console, e.g. "Employee number"; the label when empty

    @property
    def display_name(self) -> str:
        return self.name or self.label

    def action(self, audience: Audience) -> PiiAction:
        return {"prompt": self.prompt, "answer": self.answer, "log": self.log}[audience]


_ALLOWED: Mapping[Audience, frozenset[PiiAction]] = MappingProxyType(
    {
        "prompt": frozenset({PiiAction.MASK, PiiAction.ALLOW}),
        "answer": frozenset({PiiAction.MASK, PiiAction.ALLOW, PiiAction.BLOCK}),
        "log": frozenset({PiiAction.MASK}),
    }
)


@dataclass(frozen=True, slots=True)
class CustomPatternSet:
    version: int
    patterns: tuple[CustomPattern, ...] = ()


def _pattern_errors(p: CustomPattern) -> list[str]:
    if len(p.regex) > MAX_REGEX:
        return ["too_long"]
    if _NESTED.search(p.regex) or _BACKREFERENCE.search(p.regex):
        return ["slow_pattern"]
    try:
        compiled = re.compile(p.regex)
    except re.error:
        return ["bad_regex"]
    errors: list[str] = []
    if not _LABEL.fullmatch(p.label):
        errors.append("bad_label")
    if len(p.name) > MAX_NAME or not p.name.isprintable():
        errors.append("bad_name")
    if not 0 <= p.keep_last <= 4:  # the built-in masks keep at most 4 too
        errors.append("keep_last_out_of_range")
    if compiled.fullmatch(""):
        errors.append("matches_empty")
    if not p.should_match:
        errors.append("no_examples")
    if any(not compiled.search(e) for e in p.should_match):
        errors.append("example_not_matched")
    if any(compiled.search(e) for e in p.should_not_match):
        errors.append("negative_example_matched")
    errors += [f"{a}_action_not_allowed" for a, ok in _ALLOWED.items() if p.action(a) not in ok]
    return errors


def validate(patterns: CustomPatternSet) -> list[str]:
    """Errors as ``"<pattern id>:<code>"``; empty means the set can go live. A pattern whose
    id is not a slug is named by its position instead (``#2:bad_id``), so the id itself is
    never echoed (I-1)."""
    errors: list[str] = []
    for n, p in enumerate(patterns.patterns, start=1):
        if not _ID.fullmatch(p.id):
            errors.append(f"#{n}:bad_id")
            continue
        errors += [f"{p.id}:{e}" for e in _pattern_errors(p)]
    if len(patterns.patterns) > MAX_PATTERNS:
        errors.append("set:too_many")
    if len({p.id for p in patterns.patterns}) != len(patterns.patterns):
        errors.append("set:duplicate_id")
    return errors


@dataclass(frozen=True, slots=True)
class CompiledPatterns:
    version: int
    rules: tuple[tuple[CustomPattern, re.Pattern[str]], ...]

    def apply(self, text: str, audience: Audience = "prompt") -> tuple[str, Counter[str]]:
        """Mask every match unless the pattern allows it for ``audience``. A pattern set to
        block is masked too, as the built-in kinds are, so a quote never shows it."""
        counts: Counter[str] = Counter()
        for pattern, compiled in self.rules:
            if pattern.action(audience) is PiiAction.ALLOW:
                continue

            def sub(m: re.Match[str], p: CustomPattern = pattern) -> str:
                counts[p.id] += 1
                tail = m[0][-p.keep_last :] if p.keep_last else ""
                return f"[{p.label} ending {tail}]" if tail else f"[{p.label}]"

            text = compiled.sub(sub, text)
        return text, counts

    def blocked(self, text: str, audience: Audience) -> tuple[str, ...]:
        """Ids of the patterns whose action for ``audience`` is block and that match ``text``."""
        return tuple(
            p.id for p, c in self.rules if p.action(audience) is PiiAction.BLOCK and c.search(text)
        )

    @property
    def patterns(self) -> CustomPatternSet:
        return CustomPatternSet(self.version, tuple(p for p, _ in self.rules))


def compile_set(patterns: CustomPatternSet) -> CompiledPatterns:
    return CompiledPatterns(
        patterns.version, tuple((p, re.compile(p.regex)) for p in patterns.patterns)
    )


@dataclass(frozen=True, slots=True)
class ApprovedPatternChange:
    """An approved four-eyes ChangeRequest (I-9) for the live custom patterns: ``after`` is the
    whole new set (a removal is the set without that pattern). Built by the ChangeRequest
    applier once a second admin approved; the hmacs are codes, never names (I-1). It is
    self-asserted, so only Shield and ``utinix.weave.approvals`` may name it or
    ``apply_pattern_change``; ``tests/unit/shield/test_custom_pattern_guard.py`` fails otherwise."""

    request_id: str
    requester_hmac: str
    approver_hmac: str
    after: CustomPatternSet

    def errors(self) -> list[str]:
        """Empty when the change has two different, non-empty people behind it."""
        people = (self.requester_hmac, self.approver_hmac)
        if not all(people) or self.requester_hmac == self.approver_hmac:
            return ["change:not_four_eyes"]
        return []


@dataclass
class CustomPatternRegistry:
    """The live custom pattern set, plus recent versions for rollback."""

    live: CompiledPatterns | None = None
    _history: list[CompiledPatterns] = field(default_factory=list[CompiledPatterns])

    def publish(self, patterns: CustomPatternSet) -> list[str]:
        if self.live and patterns.version <= self.live.version:
            return ["set:version_not_newer"]
        if errors := validate(patterns):
            return errors
        self.live = compile_set(patterns)
        self._history.append(self.live)
        del self._history[:-KEEP_VERSIONS]
        return []

    def remove(self, pattern_id: str) -> list[str]:
        """Publish the next version without ``pattern_id``: from then on it does nothing. An id
        that is not live is never echoed back, as with ``bad_id`` (I-1)."""
        if self.live is None or pattern_id not in {p.id for p, _ in self.live.rules}:
            return ["pattern:not_live"]
        current = self.live.patterns
        kept = tuple(p for p in current.patterns if p.id != pattern_id)
        return self.publish(CustomPatternSet(current.version + 1, kept))

    def apply(self, text: str, audience: Audience) -> tuple[str, Counter[str]]:
        """Mask ``text`` with the live patterns; with none live, nothing changes."""
        return self.live.apply(text, audience) if self.live else (text, Counter())

    def mask(self, text: str, audience: Audience) -> str:
        return self.apply(text, audience)[0]

    def blocked(self, text: str, audience: Audience) -> tuple[str, ...]:
        return self.live.blocked(text, audience) if self.live else ()

    def rollback(self, version: int) -> bool:
        match = [c for c in self._history if c.version == version]
        if match:
            self.live = match[0]
        return bool(match)


class PatternValueError(ValueError):
    """A stored ``shield.custom_patterns`` value Shield cannot use. Carries codes only, never an
    expression, example or name (I-1)."""

    def __init__(self, codes: list[str]) -> None:
        super().__init__(", ".join(codes))
        self.codes = tuple(codes)


_PATTERN_KEYS = frozenset(
    {"id", "name", "label", "regex", "keepLast", "shouldMatch", "shouldNotMatch"}
    | {"inPrompts", "inAnswers", "inLogs"}
)


def set_to_value(patterns: CustomPatternSet) -> dict[str, object]:
    """The policy value for ``patterns``: what a ChangeRequest's ``after`` holds."""
    return {
        "version": patterns.version,
        "patterns": [
            {
                "id": p.id,
                "name": p.name,
                "label": p.label,
                "regex": p.regex,
                "keepLast": p.keep_last,
                "shouldMatch": list(p.should_match),
                "shouldNotMatch": list(p.should_not_match),
                "inPrompts": str(p.prompt),
                "inAnswers": str(p.answer),
                "inLogs": str(p.log),
            }
            for p in patterns.patterns
        ],
    }


def _strings(value: object, where: str) -> tuple[str, ...]:
    if not isinstance(value, list) or not all(
        isinstance(v, str) for v in cast("list[object]", value)
    ):
        raise PatternValueError([f"{where}:not_a_list_of_strings"])
    return tuple(cast("list[str]", value))


def _pattern_from_value(raw: object, n: int) -> CustomPattern:
    if not isinstance(raw, dict):
        raise PatternValueError([f"#{n}:not_an_object"])
    item = cast("dict[str, object]", raw)
    if set(item) - _PATTERN_KEYS or not {"id", "label", "regex"} <= set(item):
        raise PatternValueError([f"#{n}:bad_keys"])
    text = {k: item.get(k, "") for k in ("id", "name", "label", "regex")}
    keep = item.get("keepLast", 0)
    if not all(isinstance(v, str) for v in text.values()) or type(keep) is not int:
        raise PatternValueError([f"#{n}:bad_type"])
    try:
        actions = [
            PiiAction(cast("str", item.get(k, "mask")))
            for k in ("inPrompts", "inAnswers", "inLogs")
        ]
    except ValueError:
        raise PatternValueError([f"#{n}:bad_action"]) from None
    return CustomPattern(
        id=cast("str", text["id"]),
        label=cast("str", text["label"]),
        regex=cast("str", text["regex"]),
        keep_last=keep,
        should_match=_strings(item.get("shouldMatch", []), f"#{n}"),
        should_not_match=_strings(item.get("shouldNotMatch", []), f"#{n}"),
        prompt=actions[0],
        answer=actions[1],
        log=actions[2],
        name=cast("str", text["name"]),
    )


def set_from_value(value: object) -> CustomPatternSet:
    """Read a stored ``shield.custom_patterns`` value, refusing anything ``validate`` would.

    Raises ``PatternValueError`` (codes only) on an unknown key, a wrong type or an invalid
    pattern, so a bad row can never go live."""
    if not isinstance(value, dict):
        raise PatternValueError(["set:not_an_object"])
    raw = cast("dict[str, object]", value)
    version, items = raw.get("version"), raw.get("patterns")
    if set(raw) != {"version", "patterns"} or type(version) is not int or version < 1:
        raise PatternValueError(["set:bad_shape"])
    if not isinstance(items, list):
        raise PatternValueError(["set:bad_shape"])
    rows = cast("list[object]", items)
    parsed = CustomPatternSet(
        version, tuple(_pattern_from_value(r, n) for n, r in enumerate(rows, 1))
    )
    if errors := validate(parsed):
        raise PatternValueError(errors)
    return parsed


@dataclass(frozen=True, slots=True)
class MaskPreview:
    """Test masking (AD-SF-05): the masked text and counts per built-in kind or pattern id."""

    text: MaskedText
    counts: Mapping[str, int]
    errors: tuple[str, ...] = ()


def mask_all(text: str, custom: CompiledPatterns | None) -> MaskPreview:
    report = mask_text(text)
    counts = Counter({str(k): v for k, v in report.counts.items()})
    masked = report.text.value
    if custom:
        masked, extra = custom.apply(masked)
        counts += extra
    return MaskPreview(MaskedText(masked), MappingProxyType(dict(counts)))


@dataclass(frozen=True, slots=True)
class DetectorInfo:
    """One row of the console's Personal data page: the built-in detector and its actions."""

    id: str
    label: str
    check: str
    prompt: PiiAction
    answer: PiiAction
    log: PiiAction
    example: str

    @property
    def example_masked(self) -> str:
        """The example as a log shows it (logs mask every kind)."""
        return mask_text(self.example, LOG).text.value


def pii_pack(policy: Mapping[IdentifierKind, PiiRule] = DEFAULT_POLICY) -> tuple[DetectorInfo, ...]:
    return tuple(
        DetectorInfo(str(r.kind), r.label, r.detection, r.prompt, r.answer, r.log, r.example)
        for r in policy.values()
    )


INDIA_PII_PACK = pii_pack()
