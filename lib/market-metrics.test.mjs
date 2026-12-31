import test from "node:test";
import assert from "node:assert/strict";
import { buildTimeframeMetrics } from "../supabase/functions/_shared/market-metrics.ts";

const candle=(open,high,low,close,volume=1,is_final=true)=>({instrument_id:"btc",timeframe:"1h",candle_open:"2026-01-01T"+String(open).padStart(2,"0")+":00:00Z",open,high,low,close,volume,is_final});

test("computes a closed-candle timeframe window without indicators",()=>{
 const rows=[candle(3,115,95,110,2),candle(2,110,90,100,3),candle(1,105,95,100,4)];
 const metrics=buildTimeframeMetrics(rows,3).get("btc|1h");
 assert.equal(metrics?.bars,3);
 assert.equal(metrics?.latest_close,110);
 assert.equal(metrics?.change_pct,10);
 assert.equal(metrics?.window_high,115);
 assert.equal(metrics?.window_low,90);
 assert.equal(metrics?.total_volume,9);
});

test("ignores forming candles and returns no metric without closed candles",()=>{
 const metrics=buildTimeframeMetrics([candle(1,101,99,100,1,false)]);
 assert.equal(metrics.size,0);
});

test("limits metrics to the requested recent window",()=>{
 const metrics=buildTimeframeMetrics([candle(3,110,90,105),candle(2,105,95,100),candle(1,100,90,95)],2).get("btc|1h");
 assert.equal(metrics?.bars,2);
 assert.equal(metrics?.change_pct,5);
});
