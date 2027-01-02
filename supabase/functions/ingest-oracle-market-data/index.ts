import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD"];
const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"];
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
};

async function authorizeCron(req: Request, ctx: any) {
  const token = req.headers.get("x-northbridge-cron-secret") ?? "";
  if (token.length < 40 || token.length > 200) return false;
  const hash = await sha256(token);
  const { data, error } = await ctx.supabaseAdmin.from("cron_job_secrets")
    .select("secret_hash").eq("job_name", "scheduled-ingestion").maybeSingle();
  if (error) throw error;
  return !!data && data.secret_hash === hash;
}

Deno.serve(withSupabase({ auth: "none" }, async (req, ctx) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  try {
    if (!await authorizeCron(req, ctx)) return reply({ error: "Scheduled ingestion authentication failed." }, 401);
    const { data: source, error: sourceError } = await ctx.supabaseAdmin
      .from("market_data_sources").select("id,is_enabled").eq("source_key", "biquote-public-mt5").maybeSingle();
    if (sourceError) throw sourceError;
    if (!source?.is_enabled) return reply({ error: "Biquote source is not enabled." }, 409);

    const { data: instruments, error: instrumentError } = await ctx.supabaseAdmin
      .from("market_instruments").select("id,symbol").in("symbol", SYMBOLS).eq("is_active", true);
    if (instrumentError) throw instrumentError;
    const instrumentBySymbol = new Map((instruments ?? []).map((row: any) => [row.symbol, row]));
    const missing = SYMBOLS.filter(symbol => !instrumentBySymbol.has(symbol));
    if (missing.length) return reply({ error: "Instrument registration missing.", missing }, 409);

    const { data: mappings, error: mappingError } = await ctx.supabaseAdmin
      .from("market_provider_symbols").select("instrument_id,provider_symbol").eq("source_id", source.id);
    if (mappingError) throw mappingError;
    const providerByInstrument = new Map((mappings ?? []).map((row: any) => [row.instrument_id, row.provider_symbol]));

    const quoteResponse = await fetch("https://biquote.io/api/latest?" + SYMBOLS.map(s => "symbols=" + encodeURIComponent(s)).join("&"), {
      headers: { "Accept": "application/json" }, signal: AbortSignal.timeout(12000)
    });
    if (!quoteResponse.ok) throw new Error("Biquote quote endpoint HTTP " + quoteResponse.status);
    const quotes = await quoteResponse.json();
    const results: any[] = [];
    const failures: string[] = [];
    let totalCandles = 0;

    for (const symbol of SYMBOLS) {
      const instrument: any = instrumentBySymbol.get(symbol);
      if (providerByInstrument.get(instrument.id) !== symbol) {
        failures.push(symbol + ": provider mapping missing");
        results.push({ symbol, status: "offline", error: "Provider mapping missing" });
        continue;
      }
      const quote: any = quotes?.[symbol];
      const quoteAt = quote?.timestamp ? Date.parse(quote.timestamp) : NaN;
      const quoteAgeMs = Number.isFinite(quoteAt) ? Date.now() - quoteAt : NaN;
      const quoteFresh = Number.isFinite(quoteAgeMs) && quoteAgeMs >= -60_000 && quoteAgeMs <= 5 * 60 * 1000 && quote?.stale !== true;
      const marketState = String(quote?.marketState ?? "unknown").trim().toLowerCase();
      const marketClosed = ["closed", "market_closed", "market-closed"].includes(marketState);
      let symbolCandles = 0;
      const symbolFailures: string[] = [];
      for (const interval of INTERVALS) {
        try {
          const url = "https://biquote.io/api/" + encodeURIComponent(symbol) + "/ohlc?interval=" + interval + "&limit=500";
          const response = await fetch(url, { headers: { "Accept": "application/json" }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error("OHLC HTTP " + response.status);
          const payload = await response.json();
          if (payload?.symbol !== symbol || payload?.interval !== interval || !Array.isArray(payload?.bars)) {
            throw new Error("Unexpected OHLC response schema");
          }
          const rows = payload.bars.filter((bar: any) => bar && bar.isOpen !== true).map((bar: any) => {
            const time = Date.parse(bar.openTime);
            const o = Number(bar.open), h = Number(bar.high), l = Number(bar.low), c = Number(bar.close);
            if (!Number.isFinite(time) || time > Date.now() + 60_000 || ![o,h,l,c].every(Number.isFinite) || l <= 0 || h < l || h < Math.max(o,c) || l > Math.min(o,c)) return null;
            return { instrument_id: instrument.id, source_id: source.id, timeframe: interval,
              candle_open: new Date(time).toISOString(), open: o, high: h, low: l, close: c,
              volume: 0, is_final: true, ingested_at: new Date().toISOString() };
          }).filter((row: any) => row !== null);
          if (!rows.length) throw new Error("No valid closed candles returned");
          for (let i = 0; i < rows.length; i += 250) {
            const { error } = await ctx.supabaseAdmin.from("market_candles")
              .upsert(rows.slice(i, i + 250), { onConflict: "instrument_id,source_id,timeframe,candle_open" });
            if (error) throw error;
          }
          symbolCandles += rows.length;
        } catch (error) {
          symbolFailures.push(interval + ": " + (error instanceof Error ? error.message : "ingestion failed"));
        }
      }
      totalCandles += symbolCandles;
      const status = marketClosed ? "market_closed"
        : symbolFailures.length === 0 && quoteFresh ? "healthy"
        : !quoteFresh && symbolCandles > 0 && marketState === "open" ? "delayed"
        : symbolCandles > 0 ? "degraded" : "offline";
      if (!marketClosed && status !== "healthy") failures.push(symbol + ": " + (symbolFailures.join("; ") || (status === "delayed" ? "quote delayed while market is open" : quoteFresh ? "partial feed" : "quote stale or unavailable")));
      results.push({ symbol, status, candles_ingested: symbolCandles, quote_timestamp: quote?.timestamp ?? null,
        quote_age_seconds: Number.isFinite(quoteAt) ? Math.max(0, Math.round((Date.now() - quoteAt) / 1000)) : null,
        market_state: quote?.marketState ?? "unknown", quote_source: quote?.source ?? null, failures: symbolFailures });
    }

    const now = new Date().toISOString();
    const overall = results.length > 0 && results.every(row => row.status === "market_closed") ? "market_closed"
      : results.every(row => row.status === "healthy" || row.status === "market_closed") ? "healthy"
      : results.some(row => row.status === "healthy" || row.status === "delayed" || row.status === "market_closed") ? "degraded"
      : totalCandles > 0 ? "degraded" : "offline";
    const { error: healthError } = await ctx.supabaseAdmin.from("market_feed_health").upsert({ source_id: source.id, status: overall,
      last_success_at: totalCandles > 0 ? now : null, last_error: failures.length ? failures.join(" | ").slice(0, 2000) : null,
      updated_at: now }, { onConflict: "source_id" });
    if (healthError) throw healthError;
    const { error: auditError } = await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: null, event_type: "oracle_market_data_ingestion",
      details: { provider: "biquote-public-mt5", symbols: SYMBOLS, intervals: INTERVALS, candles_ingested: totalCandles,
        results, limitations: ["Indicative broker/MT5 CFD quotes, not exchange-traded volume", "FX/CFD volume stored as zero because no centralised volume exists"] } });
    if (auditError) throw auditError;
    return reply({ provider: "Biquote public MT5 feed", status: overall, candles_ingested: totalCandles, results,
      limitations: ["Indicative OTC/CFD pricing; not execution quotes", "No centralised FX/CFD traded volume"] }, overall === "offline" ? 502 : 200);
  } catch (error) {
    console.error("Oracle market-data ingestion failed", error);
    try {
      const { data: knownSource } = await ctx.supabaseAdmin.from("market_data_sources")
        .select("id").eq("source_key", "biquote-public-mt5").maybeSingle();
      if (knownSource?.id) {
        await ctx.supabaseAdmin.from("market_feed_health").upsert({
          source_id: knownSource.id, status: "degraded", last_error: "Ingestion execution failed; inspect Edge Function logs.",
          updated_at: new Date().toISOString()
        }, { onConflict: "source_id" });
      }
    } catch (healthFailure) {
      console.error("Oracle feed-health failure update failed", healthFailure);
    }
    return reply({ error: "Oracle market-data ingestion could not be completed." }, 500);
  }
}));