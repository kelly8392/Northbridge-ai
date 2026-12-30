import test from "node:test";
import assert from "node:assert/strict";
import { createSmaCrossoverEvaluator } from "./strategies.ts";

const bars = (closes) => closes.map((close, index) => ({
  time: new Date(Date.UTC(2026, 0, 1, index)).toISOString(),
  open: close, high: close + 1, low: close - 1, close,
}));

test("validates SMA strategy parameters", () => {
  assert.throws(() => createSmaCrossoverEvaluator({ fastPeriod: 5, slowPeriod: 5, stopPercent: 1, rewardRisk: 2 }), /greater than/);
  assert.throws(() => createSmaCrossoverEvaluator({ fastPeriod: 2, slowPeriod: 5, stopPercent: 0, rewardRisk: 2 }), /Stop distance/);
});

test("detects a bullish crossover and calculates stop and target", () => {
  const evaluator = createSmaCrossoverEvaluator({ fastPeriod: 2, slowPeriod: 3, stopPercent: 1, rewardRisk: 2 });
  const data = bars([10, 9, 8, 9, 11, 13]);
  const signal = evaluator(data, 4);
  assert.equal(signal?.side, "long");
  assert.ok(signal.stopLoss < data[4].close);
  assert.ok(signal.takeProfit > data[4].close);
});

test("detects a bearish crossover", () => {
  const evaluator = createSmaCrossoverEvaluator({ fastPeriod: 2, slowPeriod: 3, stopPercent: 1, rewardRisk: 2 });
  const data = bars([8, 9, 10, 9, 7, 6]);
  const signal = evaluator(data, 4);
  assert.equal(signal?.side, "short");
});

test("waits until sufficient history exists", () => {
  const evaluator = createSmaCrossoverEvaluator({ fastPeriod: 2, slowPeriod: 4, stopPercent: 1, rewardRisk: 2 });
  assert.equal(evaluator(bars([10, 11, 12, 13]), 2), null);
});
