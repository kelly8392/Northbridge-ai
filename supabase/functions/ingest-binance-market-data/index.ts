import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"];
const CONCURRENCY = 4;
const CANDLE_LIMIT = 100;

Deno.serve(withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const actor = ctx.userClaims?.id;
  if (!actor) return reply({ error: "Authentication required." }, 401);

  try {
    const { data: owner, error: ownerError } = await ctx.supabaseAdmin
      .from("owner_admins").select("user_id").eq("user_id", actor).maybeSingle();
    if (ownerError) throw ownerError;
    if (!owner) return reply({ error: "Owner-console access is not authorised." }, 403);

    const { data: source, error: sourceError } = await ctx.supabaseAdmin
      .from("market_data_sources").select("id,is_enabled").eq("source_key", "binance-spot-public").maybeSingle();
    if (sourceError) throw sourceError;
    if (!source?.is_enabled) return reply({ error: "Binance Spot feed is not enabled." }, 409);
    const sourceId = source.id;

    const infoResponse = await fetch("https://data-api.binance.vision/api/v3/exchangeInfo", {
      headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000),
    });
    if (!infoResponse.ok) throw new Error("Binance exchangeInfo HTTP " + infoResponse.status);
    const info = await infoResponse.json();
    if (!Array.isArray(info?.symbols)) throw new Error("Binance exchangeInfo response was invalid.");
    const supported = new Set(info.symbols
      .filter((row: any) => row.status === "TRADING" && row.quoteAsset === "USDT" && row.isSpotTradingAllowed !== false)
      .map((row: any) => String(row.symbol)));

    const { data: instruments, error: instrumentError } = await ctx.supabaseAdmin
      .from("market_instruments").select("id,symbol").eq("asset_class", "crypto").eq("is_active", true).order("symbol");
    if (instrumentError) throw instrumentError;
    const targets = (instruments ?? []).filter((row: any) => supported.has(row.symbol));
    if (!targets.length) return reply({ error: "No registered crypto instruments are currently supported by Binance Spot." }, 409);

    const mappings = targets.map((row: any) => ({
      instrument_id: row.id, source_id: sourceId, provider_symbol: row.symbol,
    }));
    const { error: mappingError } = await ctx.supabaseAdmin.from("market_provider_symbols")
      .upsert(mappings, { onConflict: "instrument_id,source_id" });
    if (mappingError) throw mappingError;

    const results: any[] = [];
    const failures: string[] = [];
    const { data: previousInstrumentHealth, error: previousInstrumentHealthError } = await ctx.supabaseAdmin.from("market_instrument_feed_health").select("instrument_id,last_success_at").eq("source_id", sourceId);
    if (previousInstrumentHealthError) throw previousInstrumentHealthError;
    const previousByInstrument = new Map((previousInstrumentHealth ?? []).map((row: any) => [row.instrument_id, row.last_success_at]));
    let totalCandles = 0;
    let next = 0;
    async function worker() {
      while (true) {
        const index = next++;
        if (index >= targets.length) return;
        const instrument: any = targets[index];
        let symbolCandles = 0;
        let latestOneMinuteOpen: string | null = null;
        const symbolFailures: string[] = [];
        await Promise.all(INTERVALS.map(async (interval) => {
          try {
            const url = "https://data-api.binance.vision/api/v3/klines?symbol=" +
              encodeURIComponent(instrument.symbol) + "&interval=" + interval + "&limit=" + CANDLE_LIMIT;
            const response = await fetch(url, {
              headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000),
            });
            if (!response.ok) throw new Error("Binance HTTP " + response.status);
            const payload = await response.json();
            if (!Array.isArray(payload)) throw new Error("Unexpected candle payload.");
            const rows: any[] = payload.map((k: any) => {
              if (!Array.isArray(k) || k.length < 7) return null;
              const openTime = Number(k[0]), closeTime = Number(k[6]);
              const open = Number(k[1]), high = Number(k[2]), low = Number(k[3]);
              const close = Number(k[4]), volume = Number(k[5]);
              if (!Number.isFinite(openTime) || openTime <= 0 || openTime > Date.now() + 60000 ||
                  ![open, high, low, close, volume].every(Number.isFinite) ||
                  open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 ||
                  high < Math.max(open, close, low) || low > Math.min(open, close)) return null;
              return {
                instrument_id: instrument.id, source_id: sourceId, timeframe: interval,
                candle_open: new Date(openTime).toISOString(),
                open: String(k[1]), high: String(k[2]), low: String(k[3]), close: String(k[4]),
                volume: String(k[5]), is_final: Number.isFinite(closeTime) && closeTime < Date.now(),
                ingested_at: new Date().toISOString(),
              };
            }).filter((row: any) => row !== null);
            if (interval === "1m") {
              const latest = rows.filter((row: any) => row.is_final).sort((a: any, b: any) => Date.parse(b.candle_open) - Date.parse(a.candle_open))[0];
              latestOneMinuteOpen = latest?.candle_open ?? null;
            }
            if (!rows.length) throw new Error("No valid candle rows returned.");
            for (let offset = 0; offset < rows.length; offset += 250) {
              const { error } = await ctx.supabaseAdmin.from("market_candles")
                .upsert(rows.slice(offset, offset + 250), { onConflict: "instrument_id,source_id,timeframe,candle_open" });
              if (error) throw error;
            }
            symbolCandles += rows.length;
          } catch (error) {
            symbolFailures.push(interval + ": " + (error instanceof Error ? error.message : "ingestion failed"));
          }
        }));
        totalCandles += symbolCandles;
        const candleAgeMs = latestOneMinuteOpen ? Date.now() - Date.parse(latestOneMinuteOpen) : Number.POSITIVE_INFINITY;
        const instrumentStatus = symbolCandles === 0 ? "offline" : candleAgeMs > 20 * 60 * 1000 ? "delayed" : symbolFailures.length ? "degraded" : "healthy";
        if (symbolFailures.length) failures.push(instrument.symbol + ": " + symbolFailures.join("; "));
        if (instrumentStatus === "delayed") failures.push(instrument.symbol + ": latest 1m candle stale or missing");
        const instrumentNow = new Date().toISOString();
        const { error: instrumentHealthError } = await ctx.supabaseAdmin.from("market_instrument_feed_health").upsert({
          instrument_id: instrument.id, source_id: sourceId, status: instrumentStatus, last_quote_at: null,
          quote_age_seconds: null, market_state: "open", last_success_at: symbolCandles > 0 ? instrumentNow : previousByInstrument.get(instrument.id) ?? null,
          last_error: instrumentStatus === "delayed" ? "latest 1m candle stale or missing" : symbolFailures.length ? symbolFailures.join("; ").slice(0, 1000) : null,
          updated_at: instrumentNow,
        }, { onConflict: "instrument_id,source_id" });
        if (instrumentHealthError) throw instrumentHealthError;
        results.push({ symbol: instrument.symbol, candles_ingested: symbolCandles, status: instrumentStatus, latest_1m_candle: latestOneMinuteOpen, failures: symbolFailures });
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker()));

    const now = new Date().toISOString();
    const status = failures.length === 0 ? "healthy" : totalCandles > 0 ? "degraded" : "offline";
    const { data: previousHealth, error: previousHealthError } = await ctx.supabaseAdmin
      .from("market_feed_health").select("last_success_at").eq("source_id", source.id).maybeSingle();
    if (previousHealthError) throw previousHealthError;
    const { error: healthError } = await ctx.supabaseAdmin.from("market_feed_health").upsert({
      source_id: sourceId, status, last_success_at: totalCandles > 0 ? now : previousHealth?.last_success_at ?? null,
      last_error: failures.length ? failures.join(" | ").slice(0, 2000) : null, updated_at: now,
    }, { onConflict: "source_id" });
    if (healthError) throw healthError;

    const { error: auditError } = await ctx.supabaseAdmin.from("audit_events").insert({
      actor_user_id: actor, event_type: "market_data_ingestion",
      details: {
        provider: "binance-spot-public", market_group: "crypto",
        registered_instruments: (instruments ?? []).length, supported_instruments: targets.length,
        supported_symbols: targets.map((row: any) => row.symbol), candles: totalCandles,
        intervals: INTERVALS, results, failures,
      },
    });
    if (auditError) throw auditError;
    return reply({
      provider: "Binance Spot", market_group: "crypto",
      registered_instruments: (instruments ?? []).length, supported_instruments: targets.length,
      candles_ingested: totalCandles, intervals: INTERVALS, feed_status: status, results, failures,
    }, status === "offline" ? 502 : 200);
  } catch (error) {
    console.error("Binance ingestion error", error);
    return reply({ error: "Market-data ingestion could not be completed." }, 500);
  }
}));
