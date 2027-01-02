import test from "node:test";
import assert from "node:assert/strict";
import { classifyInstrumentMarketStatus } from "../supabase/functions/_shared/market-freshness.ts";

const now = Date.parse("2027-01-02T10:20:00.000Z");
const healthy = [{ status: "healthy", updated_at: "2027-01-02T10:15:00.000Z" }];

test("unmapped instruments are not configured", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: false, feedHealth: healthy, latestCandles: [], nowMs: now }), "provider_not_configured");
});

test("provider-confirmed closure is distinct from feed failure", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: [{ status: "market_closed" }], latestCandles: [], nowMs: now }), "market_closed");
});

test("healthy provider and fresh final candle are live", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: healthy, latestCandles: [{ timeframe: "1m", candle_open: "2027-01-02T10:14:00.000Z" }], nowMs: now }), "live");
});

test("healthy provider does not make stale instrument candles live", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: healthy, latestCandles: [{ timeframe: "1m", candle_open: "2027-01-02T09:00:00.000Z" }], nowMs: now }), "delayed");
});

test("healthy provider with no candle coverage awaits data", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: healthy, latestCandles: [], nowMs: now }), "awaiting_data");
});

test("stale provider health cannot label recent candles live", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: [{ status: "healthy", updated_at: "2027-01-02T08:00:00.000Z" }], latestCandles: [{ timeframe: "1h", candle_open: "2027-01-02T10:00:00.000Z" }], nowMs: now }), "delayed");
});

test("offline feed is reported as a provider error", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: [{ status: "offline" }], latestCandles: [], nowMs: now }), "feed_error");
});


test("last successful provider check takes precedence over a later metadata update", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: [{ status: "healthy", last_success_at: "2027-01-02T08:00:00.000Z", updated_at: "2027-01-02T10:19:00.000Z" }], latestCandles: [{ timeframe: "1m", candle_open: "2027-01-02T10:14:00.000Z" }], nowMs: now }), "delayed");
});

test("future-dated candle is not classified as live", () => {
  assert.equal(classifyInstrumentMarketStatus({ hasEnabledMapping: true, feedHealth: healthy, latestCandles: [{ timeframe: "1m", candle_open: "2027-01-02T10:22:00.000Z" }], nowMs: now }), "delayed");
});
