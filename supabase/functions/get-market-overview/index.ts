import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
import { buildOrderFlowSummary } from "../_shared/order-flow.ts";
import { buildTimeframeMetrics } from "../_shared/market-metrics.ts";
import { classifyInstrumentMarketStatus } from "../_shared/market-freshness.ts";

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function validateDevice(ctx: any, req: Request) {
  const token = req.headers.get("x-northbridge-session") ?? "";
  const deviceId = req.headers.get("x-northbridge-device") ?? "";
  if (token.length < 32 || deviceId.length < 16 || deviceId.length > 200) return null;
  const tokenHash = await sha256(token);
  const deviceHash = await sha256(deviceId);
  const { data: session, error } = await ctx.supabaseAdmin.from("device_sessions")
    .select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(id,scope,status,expires_at))")
    .eq("token_hash", tokenHash).maybeSingle();
  if (error) throw error;
  const device = Array.isArray(session?.device) ? session.device[0] : session?.device;
  const license = Array.isArray(device?.license) ? device.license[0] : device?.license;
  const valid = !!session && !session.revoked_at && new Date(session.expires_at).getTime() > Date.now()
    && !!device && !device.revoked_at && device.device_hash === deviceHash
    && !!license && license.status === "active"
    && (!license.expires_at || new Date(license.expires_at).getTime() > Date.now());
  if (!valid) return null;
  await ctx.supabaseAdmin.from("license_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);
  return { scope: license.scope as string };
}

Deno.serve(withSupabase({ auth: "none" }, async (req, ctx) => {
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const access = await validateDevice(ctx, req);
    if (!access) return Response.json({ error: "A valid Northbridge device activation is required." }, { status: 401 });
    if (!["full_ecosystem", "market_intelligence"].includes(access.scope)) {
      return Response.json({ error: "Your licence does not include Market Intelligence." }, { status: 403 });
    }

    const { data: instruments, error: instrumentsError } = await ctx.supabaseAdmin
      .from("market_instruments")
      .select("id,symbol,asset_class,base_asset,quote_asset,market_group")
      .eq("is_active", true)
      .order("symbol");
    if (instrumentsError) throw instrumentsError;

    const { data: providerSymbols, error: providerSymbolsError } = await ctx.supabaseAdmin
      .from("market_provider_symbols")
      .select("instrument_id,source_id,provider_symbol");
    if (providerSymbolsError) throw providerSymbolsError;

    const { data: sources, error: sourcesError } = await ctx.supabaseAdmin
      .from("market_data_sources")
      .select("id,source_key,display_name,is_enabled")
      .order("display_name");
    if (sourcesError) throw sourcesError;

    const [{data:healthRows,error:healthError},{data:instrumentHealthRows,error:instrumentHealthError}]=await Promise.all([
      ctx.supabaseAdmin.from("market_feed_health").select("source_id,status,last_success_at,last_error,updated_at"),
      ctx.supabaseAdmin.from("market_instrument_feed_health").select("instrument_id,source_id,status,last_quote_at,quote_age_seconds,market_state,last_success_at,last_error,updated_at"),
    ]);
    if(healthError)throw healthError;if(instrumentHealthError)throw instrumentHealthError;
    const healthBySource=new Map((healthRows??[]).map((row:any)=>[row.source_id,row]));
    const instrumentHealthByKey=new Map((instrumentHealthRows??[]).map((row:any)=>[row.instrument_id+"|"+row.source_id,row]));
    const enrichedSources=(sources??[]).map((source:any)=>({...source,health:healthBySource.get(source.id)??null}));
    const enabledSourceIds=enrichedSources.filter((source:any)=>source.is_enabled).map((source:any)=>source.id);
    const timeframes=["1m","5m","15m","1h","4h","1d"];
    let candles:any[]=[];
    if(enabledSourceIds.length){
      const {data,error}=await ctx.supabaseAdmin.rpc("get_market_candle_window",{
        p_source_ids:enabledSourceIds,p_timeframes:timeframes,p_limit_per_series:48
      });
      if(error)throw error;
      candles=data??[];
    }
    const sourceById=new Map(enrichedSources.map((source:any)=>[source.id,source]));
    const mappedSourceIdsByInstrument = new Map<string, Set<string>>();
    for (const mapping of providerSymbols ?? []) {
      const source:any = sourceById.get(mapping.source_id);
      if (!source?.is_enabled) continue;
      const ids = mappedSourceIdsByInstrument.get(mapping.instrument_id) ?? new Set<string>();
      ids.add(mapping.source_id);
      mappedSourceIdsByInstrument.set(mapping.instrument_id, ids);
    }
    // Ignore candles from providers no longer mapped to the instrument.
    const mappedCandles = candles.filter((candle:any) => mappedSourceIdsByInstrument.get(candle.instrument_id)?.has(candle.source_id));
    const timeframeMetrics=buildTimeframeMetrics(mappedCandles,20);
    const latestByInstrumentTimeframe=new Map<string,Record<string,unknown>>();
    for(const candle of mappedCandles){
      const key=candle.instrument_id+"|"+candle.timeframe;
      if(candle.is_final && !latestByInstrumentTimeframe.has(key)){
        const source:any=sourceById.get(candle.source_id);
        latestByInstrumentTimeframe.set(key,{...candle,source_key:source?.source_key??null,source_name:source?.display_name??null});
      }
    }
    const candlesByInstrumentTimeframe = new Map<string,Record<string,unknown>[]>();
    for (const candle of mappedCandles) {
      if (!candle.is_final) continue;
      const key = candle.instrument_id + "|" + candle.timeframe;
      const rows = candlesByInstrumentTimeframe.get(key) ?? [];
      if (rows.length < 48) rows.push(candle);
      candlesByInstrumentTimeframe.set(key, rows);
    }
    const mappedSourcesFor = (instrument:any) => (providerSymbols ?? [])
      .filter((row:any) => row.instrument_id === instrument.id)
      .map((mapping:any) => enrichedSources.find((source:any) => source.id === mapping.source_id))
      .filter((source:any) => !!source && source.is_enabled);
    const feedHealthFor = (instrument:any,mappedSources:any[]) => mappedSources.map((source:any)=>instrumentHealthByKey.get(instrument.id+"|"+source.id)??source.health??{status:"awaiting_data"});
    const marketStatusFor = (instrument:any) => {
      const mappedSources = mappedSourcesFor(instrument);
      const feedHealth = feedHealthFor(instrument,mappedSources);
      const latestCandles = timeframes
        .map((timeframe:string) => latestByInstrumentTimeframe.get(instrument.id + "|" + timeframe))
        .filter((candle:any) => !!candle)
        .map((candle:any) => ({ timeframe: String(candle.timeframe), candle_open: String(candle.candle_open) }));
      return classifyInstrumentMarketStatus({
        hasEnabledMapping: mappedSources.length > 0,
        feedHealth,
        latestCandles,
      });
    };
    const watchlist=(instruments??[]).map((instrument:any)=>{
      const latestTimeframes:Record<string,unknown>={};
      const mappedSources = mappedSourcesFor(instrument);
      const feedHealth = feedHealthFor(instrument,mappedSources);
      const timeframeStatus:Record<string,string>={};
      for(const timeframe of timeframes) {
        const candle:any = latestByInstrumentTimeframe.get(instrument.id+"|"+timeframe)??null;
        latestTimeframes[timeframe]=candle;
        timeframeStatus[timeframe]=classifyInstrumentMarketStatus({
          hasEnabledMapping: mappedSources.length > 0,
          feedHealth,
          latestCandles: candle ? [{ timeframe, candle_open: String(candle.candle_open) }] : [],
        });
      }
      const metricRows:Record<string,unknown>={};
      const chartCandles:Record<string,unknown[]>={};
      for(const timeframe of timeframes){
        metricRows[timeframe]=timeframeMetrics.get(instrument.id+"|"+timeframe)??null;
        chartCandles[timeframe]=candlesByInstrumentTimeframe.get(instrument.id+"|"+timeframe)??[];
      }
      return {...instrument,market_status:marketStatusFor(instrument),timeframe_status:timeframeStatus,latest_1h:latestTimeframes["1h"],latest_timeframes:latestTimeframes,timeframe_metrics:metricRows,chart_candles:chartCandles};
    });
    const enabledSources=enrichedSources.filter((source:any)=>source.is_enabled);
    const hasPrices = watchlist.some((instrument: any) => instrument.latest_1h !== null);
    const researchDomains = access.scope === "full_ecosystem"
      ? ["technical", "fundamental", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"]
      : ["technical", "market_intelligence", "risk", "order_flow"];
    const { data: research, error: researchError } = await ctx.supabaseAdmin
      .from("research_records")
      .select("id,domain,subject_type,subject_name,symbol,timeframe,methodology_id,methodology_version,observed_at,expires_at,thesis,evidence,counter_evidence,uncertainty,limitations,invalidation_conditions,quality_label,quality_rationale,published_at,sources:research_sources(source_key,publisher,url,published_at,retrieved_at,dataset_version)")
      .eq("status", "published")
      .in("domain", researchDomains)
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(50);
    if (researchError) throw researchError;

    const { data: flowTrades, error: flowTradesError } = await ctx.supabaseAdmin.from("order_flow_trades")
      .select("price,quantity,buyer_is_maker,event_time").eq("venue","binance").eq("market_type","spot").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1000);
    if(flowTradesError)throw flowTradesError;
    const { data: bookRows, error: bookError } = await ctx.supabaseAdmin.from("order_book_snapshots")
      .select("bids,asks,event_time,sequence_id").eq("venue","binance").eq("market_type","spot").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1);
    if(bookError)throw bookError;
    const flowSummary = (flowTrades??[]).length
      ? {venue:"Binance",market_type:"spot",symbol:"BTCUSDT",...buildOrderFlowSummary(flowTrades,bookRows?.[0]??null,10)}
      : null;
    const { data: perpetualTrades, error: perpetualTradesError } = await ctx.supabaseAdmin.from("order_flow_trades")
      .select("price,quantity,buyer_is_maker,event_time").eq("venue","binance").eq("market_type","perpetual").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1000);
    if(perpetualTradesError)throw perpetualTradesError;
    const { data: perpetualBooks, error: perpetualBookError } = await ctx.supabaseAdmin.from("order_book_snapshots")
      .select("bids,asks,event_time,sequence_id").eq("venue","binance").eq("market_type","perpetual").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1);
    if(perpetualBookError)throw perpetualBookError;
    const flowSummaryPerpetual = (perpetualTrades??[]).length
      ? {venue:"Binance",market_type:"perpetual",symbol:"BTCUSDT",...buildOrderFlowSummary(perpetualTrades,perpetualBooks?.[0]??null,10)}
      : null;

    return Response.json({
      generated_at: new Date().toISOString(),
      data_status: hasPrices ? "available" : enabledSources.length ? "awaiting_market_data" : "provider_not_configured",
      instruments: watchlist,
      sources: enrichedSources,
      research: research ?? [],
      order_flow: flowSummary,
      order_flow_perpetual: flowSummaryPerpetual,
    });
  } catch (error) {
    console.error("market overview error", error);
    return Response.json({ error: "Market overview could not be loaded." }, { status: 500 });
  }
}));