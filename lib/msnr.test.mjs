import test from "node:test";
import assert from "node:assert/strict";
import { createMsnrEvaluator, validateMsnrSetup } from "./msnr.ts";

const base = {
  signalTime: "2026-01-01T00:00:00.000Z",
  side: "long",
  entryZone: { low: 100, high: 101 },
  stopLoss: 98,
  takeProfit1: 107,
  level: { kind: "ocl", timeframe: "4H", freshness: "fresh", price: 100 },
  context: {
    higherTimeframeStoryline: "4H bullish storyline",
    marketStructure: "Bullish structure confirmed",
    confirmation: "Lower-timeframe rejection at the level",
  },
};

test("accepts a fully annotated long MSNR setup with conservative 1:3 RR", () => {
  const result = validateMsnrSetup(base);
  assert.equal(result.valid, true);
  assert.equal(result.conservativeRewardRisk, 2);
});

test("rejects a setup below the minimum 1:2 RR", () => {
  const result = validateMsnrSetup({ ...base, takeProfit1: 104 });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("at least 1:2")));
});

test("rejects missing higher-timeframe and structure context", () => {
  const result = validateMsnrSetup({ ...base, context: { higherTimeframeStoryline: "", marketStructure: "", confirmation: "" } });
  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 3);
});

test("supports short setups and conservative entry-zone edge", () => {
  const result = validateMsnrSetup({
    ...base,
    side: "short",
    entryZone: { low: 99, high: 100 },
    stopLoss: 102,
    takeProfit1: 93,
    level: { kind: "a_resistance", timeframe: "1H", freshness: "unfresh" },
  });
  assert.equal(result.valid, true);
  assert.equal(result.conservativeRewardRisk, 3);
});

test("maps only the matching completed signal candle to an MSNR signal", () => {
  const evaluate = createMsnrEvaluator([base]);
  const candles = [
    { time: base.signalTime, open: 100, high: 102, low: 99, close: 101, volume: 10 },
    { time: "2026-01-01T01:00:00.000Z", open: 101, high: 103, low: 100, close: 102, volume: 12 },
  ];
  const signal = evaluate(candles, 0);
  assert.equal(signal?.side, "long");
  assert.equal(signal?.stopLoss, 98);
  assert.match(signal?.rationale ?? "", /MSNR OCL/);
  assert.equal(evaluate(candles, 1), null);
});

test("rejects duplicate setups for the same signal candle", () => {
  assert.throws(() => createMsnrEvaluator([base, base]), /Only one MSNR setup/);
});

test("rejects malformed annotated setups before a backtest begins", () => {
  assert.throws(() => createMsnrEvaluator([{ ...base, stopLoss: 102 }]), /Invalid MSNR setup/);
});
