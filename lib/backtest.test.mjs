import test from "node:test";
import assert from "node:assert/strict";
import { runBacktest } from "./backtest.ts";

const config = {
  initialCapital: 1000,
  riskPercent: 1,
  spread: 0,
  slippage: 0,
  commissionPerUnit: 0,
};

const candles = [
  { time: "2026-01-01T00:00:00Z", open: 100, high: 101, low: 99, close: 100 },
  { time: "2026-01-01T01:00:00Z", open: 100, high: 102, low: 99, close: 101 },
  { time: "2026-01-01T02:00:00Z", open: 101, high: 104, low: 100, close: 103 },
  { time: "2026-01-01T03:00:00Z", open: 103, high: 104, low: 101, close: 102 },
];

test("enters on the next candle and closes at take profit", () => {
  const result = runBacktest(candles, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103 }
    : null, config);
  assert.equal(result.metrics.totalTrades, 1);
  assert.equal(result.trades[0].entryTime, candles[1].time);
  assert.equal(result.trades[0].exitReason, "take_profit");
  assert.equal(result.trades[0].netPnl, 6);
});

test("uses conservative stop-first handling when both levels touch", () => {
  const bothTouched = [
    candles[0],
    candles[1],
    { time: "2026-01-01T02:00:00Z", open: 101, high: 104, low: 94, close: 100 },
  ];
  const result = runBacktest(bothTouched, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103 }
    : null, config);
  assert.equal(result.trades[0].exitReason, "stop_loss");
  assert.equal(result.trades[0].netPnl, -10);
});

test("applies spread, slippage and round-trip commission", () => {
  const result = runBacktest(candles, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103 }
    : null, { ...config, spread: 0.2, slippage: 0.1, commissionPerUnit: 0.01 });
  assert.equal(result.metrics.totalTrades, 1);
  assert.ok(result.trades[0].fees > 0);
  assert.ok(result.trades[0].netPnl < 6);
});

test("rejects unordered or malformed market data", () => {
  assert.throws(() => runBacktest([candles[1], candles[0]], () => null, config), /ascending timestamps/);
  assert.throws(() => runBacktest([{ ...candles[0], high: 90 }, candles[1]], () => null, config), /inconsistent OHLC/);
});

test("counts invalid signals rather than manufacturing trades", () => {
  const result = runBacktest(candles, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 105, takeProfit: 103 }
    : null, config);
  assert.equal(result.metrics.totalTrades, 0);
  assert.equal(result.skippedSignals, 1);
});

test("checks stop-loss on the entry candle after the next-open fill", () => {
  const entryBarTouchesStop = [
    candles[0],
    { time: "2026-01-01T01:00:00Z", open: 100, high: 102, low: 94, close: 99 },
    candles[2],
  ];
  const result = runBacktest(entryBarTouchesStop, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103 }
    : null, config);
  assert.equal(result.trades[0].exitReason, "stop_loss");
  assert.equal(result.trades[0].netPnl, -10);
});

test("skips an MSNR setup when the next candle opens outside its entry zone", () => {
  const result = runBacktest(candles, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103, entryZone: { low: 99, high: 99.9 } }
    : null, config);
  assert.equal(result.metrics.totalTrades, 0);
  assert.equal(result.skippedSignals, 1);
});

test("fills an MSNR setup only when the next candle opens inside its entry zone", () => {
  const result = runBacktest(candles, (_bars, index) => index === 0
    ? { side: "long", stopLoss: 95, takeProfit: 103, entryZone: { low: 99, high: 101 } }
    : null, config);
  assert.equal(result.metrics.totalTrades, 1);
  assert.equal(result.trades[0].entryPrice, 100);
});
