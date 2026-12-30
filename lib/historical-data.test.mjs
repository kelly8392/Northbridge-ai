import test from "node:test";
import assert from "node:assert/strict";
import { parseHistoricalCsv } from "./historical-data.ts";

const sample = `timestamp,open,high,low,close,volume
2026-01-01T00:00:00Z,100,102,99,101,120
2026-01-01T01:00:00Z,101,104,100,103,150`;

test("imports chronological OHLCV candles", () => {
  const result = parseHistoricalCsv(sample);
  assert.equal(result.candles.length, 2);
  assert.equal(result.candles[0].open, 100);
  assert.equal(result.candles[1].volume, 150);
  assert.equal(result.warnings.length, 0);
});

test("supports common headers, Unix timestamps and missing optional volume", () => {
  const result = parseHistoricalCsv(`Date,Open,High,Low,Close,Volume
1767225600,100,102,99,101,
1767229200,101,104,100,103,`);
  assert.equal(result.candles.length, 2);
  assert.equal(result.candles[0].time, "2026-01-01T00:00:00.000Z");
  assert.equal(result.warnings.length, 2);
});

test("rejects missing columns and malformed prices", () => {
  assert.throws(() => parseHistoricalCsv("time,open,close\n2026-01-01,1,2\n2026-01-02,2,3"), /headers must include/);
  assert.throws(() => parseHistoricalCsv("time,open,high,low,close\n2026-01-01,1,2,0,1\n2026-01-02,1,2,1,2"), /positive number/);
});

test("rejects unordered and duplicate timestamps", () => {
  assert.throws(() => parseHistoricalCsv(`time,open,high,low,close
2026-01-02,1,2,1,2
2026-01-01,1,2,1,2`), /strictly ascending/);
});

test("rejects inconsistent OHLC and malformed quoted fields", () => {
  assert.throws(() => parseHistoricalCsv(`time,open,high,low,close
2026-01-01,1,2,1,1
2026-01-02,1,0.5,0.8,1`), /OHLC values are inconsistent/);
  assert.throws(() => parseHistoricalCsv('time,open,high,low,close\n"2026-01-01,1,2,1,1\n2026-01-02,1,2,1,2'), /unclosed quoted field/);
});

test("enforces the candle import limit", () => {
  const threeCandles = `${sample}\n2026-01-01T02:00:00Z,103,105,102,104,170`;
  assert.throws(() => parseHistoricalCsv(threeCandles, 2), /exceeds the 2 candle import limit/);
});
