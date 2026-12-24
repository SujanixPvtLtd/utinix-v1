"""General chat as blocks, and no masked-detail placeholder on screen (Spark A, 23 Dec):
"what can you do" came back with raw '*' bullets, and "hi I am Raju" as "Hello [NAME]."."""

from __future__ import annotations

import dataclasses

import pytest

from tests.unit._asserts import make_ports, make_request
from utinix.weave.api import Lane, LaneDecision
from utinix.weave.fakes import FakeGeneralResponder, FakeLaneClassifier
from utinix.weave.internal.blocks import plain_text, text_blocks, without_placeholders
from utinix.weave.internal.events import BlockEvent, TextDelta
from utinix.weave.internal.fsm import run_chat_answer

_REPLY = (
    "I help utility staff with the utility's own documents.\n\n"
    "For example, you can ask:\n"
    '*   "What is the *current* tariff?"\n'
    "*   See [the guide](http://x) <b>now</b>\n\n"
    "## Steps\n1. Open the app\n2) Ask **clearly**\n\n"
    "| A | B |\n|---|---|\n| 1 | 2 |"
)


def test_markdown_becomes_blocks_with_only_the_allowed_marks() -> None:
    assert text_blocks(_REPLY) == [
        {"type": "paragraph", "text": "I help utility staff with the utility's own documents."},
        {"type": "paragraph", "text": "For example, you can ask:"},
        {
            "type": "list",
            "ordered": False,
            "items": ['"What is the current tariff?"', "See the guide now"],
        },
        {"type": "heading", "text": "Steps", "level": 2},
        {"type": "list", "ordered": True, "items": ["Open the app", "Ask **clearly**"]},
        {"type": "table", "head": ["A", "B"], "rows": [["1", "2"]]},
    ]


def test_the_stored_text_has_no_marks() -> None:
    text = plain_text(text_blocks(_REPLY))
    assert "*" not in text
    assert "<b>" not in text
    assert "- See the guide now" in text


@pytest.mark.parametrize(
    ("said", "shown"),
    [
        ("Hello [NAME]. How can I help?", "Hello. How can I help?"),
        ("Hi, [NAME]! Welcome.", "Hi! Welcome."),
        (
            "No, Mr [NAME] cannot take earned leave [1].",
            "No, the person cannot take earned leave [1].",
        ),
        ("Shri [NAME]'s leave is approved.", "the person's leave is approved."),
        (
            "We will write to [EMAIL] and [ADDRESS].",
            "We will write to the email address given and the address given.",
        ),
        ("Bill for XXXXXX3210 is due.", "Bill for XXXXXX3210 is due."),
        ("Hello [NAME_1]. Ask [NAME_2]'s manager.", "Hello. Ask the person's manager."),
    ],
)
def test_no_placeholder_reaches_the_reader(said: str, shown: str) -> None:
    assert without_placeholders(said) == shown


async def _general(reply: tuple[str, ...], *, rich: bool) -> list[object]:
    ports = dataclasses.replace(
        make_ports(classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT))),
        general=FakeGeneralResponder(parts=reply),
        rich_answers=rich,
    )
    return [e async for e in run_chat_answer(request=make_request(), ports=ports)]


@pytest.mark.asyncio
async def test_general_chat_goes_out_as_blocks_when_rich_answers_are_on() -> None:
    events = await _general(
        ("Hello [NAME].\n\n", "* Ask about leave\n* Ask about tariffs"), rich=True
    )

    blocks = [e.block for e in events if isinstance(e, BlockEvent)]
    assert blocks == [
        {"type": "paragraph", "text": "Hello."},
        {"type": "list", "ordered": False, "items": ["Ask about leave", "Ask about tariffs"]},
    ]
    text = "".join(e.text for e in events if isinstance(e, TextDelta))
    assert text == "Hello.\n\n- Ask about leave\n- Ask about tariffs"


@pytest.mark.asyncio
async def test_plain_general_chat_never_shows_a_placeholder() -> None:
    """With the switch off the reply stays text, but the placeholder still goes."""
    events = await _general(("Hello [NAME]. ", "How can I help?"), rich=False)

    assert not [e for e in events if isinstance(e, BlockEvent)]
    assert "".join(e.text for e in events if isinstance(e, TextDelta)) == "Hello. How can I help?"
