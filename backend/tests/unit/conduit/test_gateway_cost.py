"""Provider, cost and LiteLLM call id on the request-log row (ADR 0033, #579)."""

from __future__ import annotations

import pytest

from tests.unit.conduit.conftest import MakeGateway, ScriptedModel
from tests.unit.conduit.test_gateway import drain
from utinix.conduit.errors import AliasNotAllowed
from utinix.conduit.fakes import FakeRequestSink
from utinix.conduit.ports import AliasPricing, PricingLookup, Route
from utinix.cortex.ports import ChatAlias

# 40 prompt and 2 completion tokens (ScriptedModel's usage) at ₹50 / ₹250 per million.
PRICED = AliasPricing("local", input_per_mtok=50.0, output_per_mtok=250.0)
EXPECTED_COST = round((40 * 50.0 + 2 * 250.0) / 1_000_000, 4)


def table(**by_alias: AliasPricing) -> PricingLookup:
    def lookup(alias: str) -> AliasPricing | None:
        return by_alias.get(alias)

    return lookup


async def test_a_row_through_litellm_has_provider_cost_and_call_id(
    make_gateway: MakeGateway, model: ScriptedModel, sink: FakeRequestSink
) -> None:
    model.call_id = "chatcmpl-7f3a9c"
    claude = AliasPricing("anthropic", input_per_mtok=80.0, output_per_mtok=400.0)

    await drain(make_gateway(pricing=table(reason=claude)))

    (rec,) = sink.records
    assert rec.provider == "anthropic"
    assert rec.cost_inr == round((40 * 80.0 + 2 * 400.0) / 1_000_000, 4)
    assert rec.litellm_call_id == "chatcmpl-7f3a9c"


async def test_the_direct_engine_writes_no_call_id(
    make_gateway: MakeGateway, sink: FakeRequestSink
) -> None:
    await drain(make_gateway(pricing=table(reason=PRICED)))

    (rec,) = sink.records
    assert (rec.provider, rec.cost_inr, rec.litellm_call_id) == ("local", EXPECTED_COST, None)


async def test_no_price_in_the_catalogue_leaves_the_cost_empty(
    make_gateway: MakeGateway, sink: FakeRequestSink
) -> None:
    await drain(make_gateway(pricing=table(reason=AliasPricing("local"))))

    assert (sink.records[0].provider, sink.records[0].cost_inr) == ("local", None)


async def test_without_a_pricing_lookup_the_columns_stay_empty(
    make_gateway: MakeGateway, sink: FakeRequestSink
) -> None:
    await drain(make_gateway())

    rec = sink.records[0]
    assert (rec.provider, rec.cost_inr, rec.litellm_call_id) == (None, None, None)


async def test_a_refused_request_has_no_provider_or_cost(
    make_gateway: MakeGateway, sink: FakeRequestSink
) -> None:
    gw = make_gateway(
        route=Route("general", frozenset({ChatAlias.REASON})), pricing=table(draft=PRICED)
    )

    with pytest.raises(AliasNotAllowed):
        await drain(gw, alias=ChatAlias.DRAFT)

    rec = sink.records[0]
    assert rec.outcome == "forbidden"
    assert (rec.provider, rec.cost_inr) == (None, None)


async def test_a_failing_lookup_never_fails_the_answer(
    make_gateway: MakeGateway, sink: FakeRequestSink
) -> None:
    def broken(alias: str) -> AliasPricing | None:
        raise RuntimeError(alias)

    events = await drain(make_gateway(pricing=broken))

    assert events
    assert sink.records[0].outcome == "ok"
    assert sink.records[0].provider is None
