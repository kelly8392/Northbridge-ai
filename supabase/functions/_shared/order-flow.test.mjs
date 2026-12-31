import test from "node:test";
import assert from "node:assert/strict";
import { buildOrderFlowSummary } from "./order-flow.ts";

test("classifies buyer-maker false as aggressive buy and true as aggressive sell", () => {
  const result = buildOrderFlowSummary([
    { price: 100, quantity: 2, buyer_is_maker: false, event_time: "2026-01-01T00:00:02Z" },
    { price: 101, quantity: 3, buyer_is_maker: true, event_time: "2026-01-01T00:00:01Z" },
  ], null, 1);
  assert.equal(result.buy_volume, 2);
  assert.equal(result.sell_volume, 3);
  assert.equal(result.delta, -1);
});

test("aggregates footprint levels and calculates book spread and depth imbalance", () => {
  const result = buildOrderFlowSummary([
    { price: 1001, quantity: 2, buyer_is_maker: false },
    { price: 1004, quantity: 1, buyer_is_maker: true },
  ], { bids: [["1000", "10"]], asks: [["1002", "5"]], event_time: "2026-01-01T00:00:03Z", sequence_id: 12 }, 10);
  assert.equal(result.price_footprint.length, 1);
  assert.equal(result.price_footprint[0].buy_volume, 2);
  assert.equal(result.price_footprint[0].sell_volume, 1);
  assert.equal(result.spread, 2);
  assert.equal(result.depth_imbalance, 1 / 3);
  assert.equal(result.book_sequence_id, 12);
});

test("ignores malformed trades and safely handles missing book depth", () => {
  const result = buildOrderFlowSummary([
    { price: 0, quantity: 2, buyer_is_maker: false },
    { price: 10, quantity: -1, buyer_is_maker: true },
  ], null);
  assert.equal(result.trade_count, 0);
  assert.equal(result.delta, 0);
  assert.equal(result.best_bid, null);
  assert.equal(result.depth_imbalance, null);
});
