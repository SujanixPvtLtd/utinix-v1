"""The topic rail compares a question with each topic's words first (bge-m3) and asks the judge
only when no topic is close enough (ADR 0020 amendment)."""

from __future__ import annotations

from utinix.shield.api import Shield, ShieldPorts, mask
from utinix.shield.fakes import FakeClock, FakeDecisionSink, FakeTextEmbedder, FakeTopicJudge
from utinix.shield.internal.topic_rails import TopicRailSet, TopicSpec
from utinix.shield.ports import CheckContext, InputRequest, Outcome, RailMode, TopicJudgement

HR = TopicRailSet(
    "hr_policy",
    1,
    allowed=(TopicSpec("leave", "Leave", "leave balance", ("छुट्टी कितनी है?",)),),
    blocked=(TopicSpec("named_records", "Named colleagues' salary"),),
    refusal={"en": "I can help with HR rules."},
)
WORDS = ("leave", "balance", "छुट्टी", "salary", "colleagues", "named")
ON = {"topic": RailMode.ENFORCE}


def shield(embedder: FakeTextEmbedder, judge: FakeTopicJudge | None = None) -> Shield:
    ports = ShieldPorts(FakeDecisionSink(), FakeClock(), topic_judge=judge, topic_embedder=embedder)
    s = Shield(ports, ON)
    s.topic_rails.publish(HR)
    return s


async def ask(s: Shield, text: str) -> tuple[Outcome, str]:
    verdict = await s.check_input(InputRequest(CheckContext("r", "hr_policy"), mask(text)))
    return verdict.outcome, next(r.reason for r in verdict.results if r.rail == "topic")


async def test_a_question_near_an_allowed_topic_passes_without_the_judge() -> None:
    judge = FakeTopicJudge({"leave": TopicJudgement("blocked", "named_records")})
    s = shield(FakeTextEmbedder(WORDS), judge)
    assert await ask(s, "what is my leave balance") == (Outcome.PASS, "allowed:leave")
    assert await ask(s, "मेरी छुट्टी कितनी है") == (Outcome.PASS, "allowed:leave")
    assert judge.last_instructions == ""  # never asked


async def test_a_question_near_a_blocked_topic_is_refused() -> None:
    s = shield(FakeTextEmbedder(WORDS))
    assert await ask(s, "named colleagues salary list") == (Outcome.BLOCK, "blocked:named_records")


async def test_a_far_question_goes_to_the_judge_or_is_unclear_without_one() -> None:
    judge = FakeTopicJudge({"cricket": TopicJudgement("off_topic")})
    assert await ask(shield(FakeTextEmbedder(WORDS), judge), "cricket score") == (
        Outcome.BLOCK,
        "off_topic:None",
    )
    assert await ask(shield(FakeTextEmbedder(WORDS)), "cricket score") == (
        Outcome.PASS,
        "unclear:None",
    )


async def test_topic_vectors_are_embedded_once_per_rails_version() -> None:
    embedder = FakeTextEmbedder(WORDS)
    s = shield(embedder)
    await ask(s, "leave balance")
    await ask(s, "leave balance")
    assert embedder.calls == 3 + 2  # three topic texts once, then one question per ask


async def test_a_down_embedder_is_recorded_and_fails_open() -> None:
    outcome, reason = await ask(shield(FakeTextEmbedder(WORDS, unavailable=True)), "leave")
    assert (outcome, reason) == (Outcome.PASS, "rail_unavailable")
