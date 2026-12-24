"""Plain model text to answer blocks (ADR 0026), for replies the model writes as free text.

The general lane (ADR 0021) streams prose that often carries markdown: ``*`` bullets, ``1.``
steps, ``#`` headings, a pipe table. The chat renders blocks, not markdown, so this turns that
small subset into the same paragraph, list, heading and table blocks the grounded lane sends.
Only ``**bold**`` and `` `code` `` survive inside text, as the block contract allows; links keep
their text, single-star emphasis and HTML tags are dropped (MR-37: no model HTML reaches the UI).
"""

from __future__ import annotations

import re

_HEADING = re.compile(r"^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$")
_BULLET = re.compile(r"^\s*[*\-+•]\s+(.+)$")
_NUMBERED = re.compile(r"^\s*\d{1,3}[.)]\s+(.+)$")
_TABLE_ROW = re.compile(r"^\s*\|.*\|\s*$")
_TABLE_RULE = re.compile(r"^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$")
_LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")
_TAG = re.compile(r"</?[A-Za-z][^>]*>")
_EMPHASIS = re.compile(r"(?<![*\w])\*(?!\*)([^*\n]+?)(?<!\*)\*(?![*\w])")
_UNDERSCORE = re.compile(r"(?<!\w)__?([^_\n]+?)__?(?!\w)")


def clean_inline(text: str) -> str:
    """``text`` with only the inline marks the block contract allows."""
    text = _LINK.sub(r"\1", text)
    text = _TAG.sub("", text)
    text = _EMPHASIS.sub(r"\1", text)
    text = _UNDERSCORE.sub(r"\1", text)
    return " ".join(text.split())


def _cells(row: str) -> list[str]:
    return [clean_inline(cell) for cell in row.strip().strip("|").split("|")]


def text_blocks(text: str) -> list[dict[str, object]]:  # noqa: PLR0915 - one small line parser
    """``text`` as paragraph, list, heading and table blocks, in reading order."""
    blocks: list[dict[str, object]] = []
    paragraph: list[str] = []
    items: list[str] = []
    ordered = False
    table: list[list[str]] = []

    def flush() -> None:
        nonlocal ordered
        if paragraph:
            joined = clean_inline(" ".join(paragraph))
            if joined:
                blocks.append({"type": "paragraph", "text": joined})
            paragraph.clear()
        if items:
            blocks.append({"type": "list", "ordered": ordered, "items": list(items)})
            items.clear()
        if table:
            head, *rows = table
            if rows:
                blocks.append({"type": "table", "head": head, "rows": rows})
            else:
                blocks.append({"type": "paragraph", "text": " | ".join(head)})
            table.clear()

    for line in text.splitlines():
        if not line.strip():
            flush()
            continue
        if _TABLE_ROW.match(line):
            if paragraph or items:
                flush()
            if not _TABLE_RULE.match(line):
                table.append(_cells(line))
            continue
        if table:
            flush()
        if heading := _HEADING.match(line):
            flush()
            level = 2 if len(heading.group(1)) <= 2 else 3
            blocks.append(
                {"type": "heading", "text": clean_inline(heading.group(2)), "level": level}
            )
            continue
        bullet = _BULLET.match(line)
        numbered = None if bullet else _NUMBERED.match(line)
        if bullet or numbered:
            is_ordered = numbered is not None
            if paragraph or (items and is_ordered != ordered):
                flush()
            ordered = is_ordered
            item = clean_inline((bullet or numbered).group(1))  # type: ignore[union-attr] - one matched
            if item:
                items.append(item)
            continue
        if items:  # a continuation line of the last item
            items[-1] = clean_inline(f"{items[-1]} {line}")
            continue
        paragraph.append(line.strip())
    flush()
    return blocks


def plain_text(blocks: list[dict[str, object]]) -> str:
    """The blocks as plain text without marks: what the chat store keeps for a reopened chat."""
    parts: list[str] = []
    for block in blocks:
        if block["type"] == "list":
            items = [str(i) for i in block["items"]]  # type: ignore[union-attr] - a list block
            ordered = bool(block.get("ordered"))
            parts.append(
                "\n".join(f"{n}. {i}" if ordered else f"- {i}" for n, i in enumerate(items, 1))
            )
        elif block["type"] == "table":
            rows = [block["head"], *block["rows"]]  # type: ignore[list-item] - a table block
            parts.append("\n".join(" | ".join(map(str, row)) for row in rows))  # type: ignore[call-overload]
        else:
            parts.append(str(block["text"]))
    return "\n\n".join(parts).replace("**", "")


# Shield masks personal details at ingress ("I am Raju" -> "I am [NAME]") and there is no
# unmask path (I-6). The model then echoes the placeholder ("Hello [NAME]."), which reads as a
# bug. Weave never shows one: a greeting drops it, anything else names "the person" instead.
_TITLE = r"(?:\b(?:mr|mrs|ms|miss|dr|shri|sri|smt|kumari)\.?\s+)?"
_GREETED_PLACEHOLDER = re.compile(
    rf"(?i)\b(hello|hi|hey|dear|namaste|namaskar|welcome|thanks|thank you)\s*,?\s*{_TITLE}"
    r"\[NAME(?:_\d+)?\]"
)
_TITLED_PLACEHOLDER = re.compile(rf"(?i){_TITLE}\[NAME(?:_\d+)?\]('s)?")
_OTHER_PLACEHOLDER = (
    (re.compile(r"\[ADDRESS(?:_\d+)?\]"), "the address given"),
    (re.compile(r"\[EMAIL(?:_\d+)?\]"), "the email address given"),
)


def without_placeholders(text: str) -> str:
    """``text`` with no masked-detail placeholder left in it for the reader to see."""
    text = _GREETED_PLACEHOLDER.sub(r"\1", text)
    text = _TITLED_PLACEHOLDER.sub(lambda m: "the person's" if m.group(1) else "the person", text)
    for token, words in _OTHER_PLACEHOLDER:
        text = token.sub(words, text)
    return re.sub(r"[ \t]+([,.!?])", r"\1", text)
