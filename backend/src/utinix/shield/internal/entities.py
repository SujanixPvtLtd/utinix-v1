"""Apply an entity detector's spans on top of the Tier-0 rules (names with no cue, CH-33).

Spans are checked, not trusted: only names, addresses and emails, inside the text, above the
score threshold, not overlapping each other or an existing mask. If the detector is down, the
rule-masked text is used and the report says it is incomplete.

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Sequence
from types import MappingProxyType

from utinix.contracts.text import MaskedText
from utinix.shield.internal.personal import name_token
from utinix.shield.internal.public_names import normalise_name
from utinix.shield.ports import EntitySpan, IdentifierKind, MaskReport

_MASKS = {
    IdentifierKind.NAME: "[NAME]",
    IdentifierKind.ADDRESS: "[ADDRESS]",
    IdentifierKind.EMAIL: "[EMAIL]",
}
_NAME_NUMBER = re.compile(r"\[NAME_(\d+)\]")
_EXISTING = re.compile(r"\[[A-Z_ ]+[^\]]*\]|X{4,}[ X]*[0-9A-Z]{0,4}")


def apply_spans(report: MaskReport, spans: Sequence[EntitySpan], threshold: float) -> MaskReport:
    text = report.text.value
    taken = [m.span() for m in _EXISTING.finditer(text)]
    chosen: list[EntitySpan] = []
    for span in sorted(spans, key=lambda s: (s.start, -(s.end - s.start))):
        bad = span.kind not in _MASKS or span.score < threshold
        bad = (
            bad
            or not 0 <= span.start < span.end <= len(text)
            or not text[span.start : span.end].strip()
        )
        if bad or any(span.start < end and start < span.end for start, end in taken):
            continue
        chosen.append(span)
        taken.append((span.start, span.end))
    counts = Counter(report.counts)
    masks = _numbered_names(text, chosen)
    for span in sorted(chosen, key=lambda s: s.start, reverse=True):
        text = text[: span.start] + masks.get(span, _MASKS[span.kind]) + text[span.end :]
        counts[span.kind] += 1
    return MaskReport(MaskedText(text), MappingProxyType(dict(counts)), report.complete)


def _numbered_names(text: str, spans: Sequence[EntitySpan]) -> dict[EntitySpan, str]:
    """Name tokens for the detector's spans, carrying on after the rules' highest ``[NAME_n]``;
    the same name twice gets the same number. Local to this call, like the rules' (#260)."""
    used = [int(n) for n in _NAME_NUMBER.findall(text)]
    numbers: dict[str, int] = {}
    masks: dict[EntitySpan, str] = {}
    for span in sorted((s for s in spans if s.kind is IdentifierKind.NAME), key=lambda s: s.start):
        key = normalise_name(text[span.start : span.end])
        number = numbers.setdefault(key, max(used, default=0) + len(numbers) + 1)
        masks[span] = name_token(number)
    return masks
