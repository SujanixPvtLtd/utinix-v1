"""The six passages the model sees are not all from one document (Spark A, 24 Dec)."""

from __future__ import annotations

from uuid import UUID, uuid4

from utinix.api.wiring import EVIDENCE_N, EVIDENCE_PER_DOCUMENT, spread_evidence
from utinix.cortex.ports import RerankHit


def _ranked(n: int) -> list[RerankHit]:
    return [RerankHit(index=i, score=1.0 - i / 100) for i in range(n)]


def test_one_document_cannot_fill_every_slot_while_others_are_ranked() -> None:
    """Six outage-notice passages ranked first pushed out the complaint matrix."""
    notice, matrix = uuid4(), uuid4()
    documents: list[UUID] = [notice] * 6 + [matrix] * 2

    kept = spread_evidence(_ranked(8), documents)

    assert len(kept) == EVIDENCE_N
    assert {h.index for h in kept} >= {6, 7}  # both matrix passages are in
    # the cap held the first pass to three; one more notice passage fills the sixth slot
    assert sum(documents[h.index] == notice for h in kept) == EVIDENCE_PER_DOCUMENT + 1


def test_the_kept_passages_stay_in_the_rerankers_order() -> None:
    a, b = uuid4(), uuid4()
    kept = spread_evidence(_ranked(8), [a] * 6 + [b] * 2)

    assert [h.index for h in kept] == sorted(h.index for h in kept)
    assert kept[0].index == 0  # the best passage is still first, so the gate reads the same


def test_one_document_still_fills_the_slots_when_nothing_else_is_ranked() -> None:
    only = uuid4()
    kept = spread_evidence(_ranked(8), [only] * 8)

    assert [h.index for h in kept] == list(range(EVIDENCE_N))


def test_fewer_hits_than_slots_are_all_kept() -> None:
    kept = spread_evidence(_ranked(2), [uuid4(), uuid4()])

    assert [h.index for h in kept] == [0, 1]
