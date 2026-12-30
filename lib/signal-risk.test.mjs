import test from "node:test";
import assert from "node:assert/strict";
import { validateSignalDraft } from "./signal-risk.ts";

test("accepts a BUY signal with at least 1:2 conservative TP1 reward", () => {
  const result = validateSignalDraft({
    direction: "buy", entryMin: 100, entryMax: 101, stopLoss: 99, takeProfit1: 105, takeProfit2: 108,
  }, true);
  assert.equal(result.valid, true);
  assert.equal(result.calculatedRiskReward, 2);
});

test("accepts a SELL signal with a valid 1:2 reward", () => {
  const result = validateSignalDraft({
    direction: "sell", entryMin: 99, entryMax: 100, stopLoss: 102, takeProfit1: 93,
  }, true);
  assert.equal(result.valid, true);
  assert.equal(result.calculatedRiskReward, 2);
});

test("rejects an active signal below 1:2", () => {
  const result = validateSignalDraft({
    direction: "buy", entryMin: 100, entryMax: 101, stopLoss: 99, takeProfit1: 103,
  }, true);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /require at least 1:2/);
});

test("rejects stop-loss or target inside the entry zone", () => {
  const result = validateSignalDraft({
    direction: "buy", entryMin: 100, entryMax: 101, stopLoss: 100.5, takeProfit1: 103,
  }, true);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /below the entire entry zone/);
});

test("allows incomplete drafts but rejects malformed supplied prices", () => {
  assert.equal(validateSignalDraft({ direction: "buy", entryMin: null, entryMax: null, stopLoss: null, takeProfit1: null }).valid, true);
  assert.equal(validateSignalDraft({ direction: "buy", entryMin: "bad", entryMax: null, stopLoss: null, takeProfit1: null }).valid, false);
});
