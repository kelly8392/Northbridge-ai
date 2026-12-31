import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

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
      .select("id,symbol,asset_class,base_asset,quote_asset")
      .eq("is_active", true)
      .order("symbol");
    if (instrumentsError) throw instrumentsError;

    const { data: sources, error: sourcesError } = await ctx.supabaseAdmin
      .from("market_data_sources")
      .select("id,source_key,display_name,is_enabled")
      .order("display_name");
    if (sourcesError) throw sourcesError;

    const { data: candles, error: candlesError } = await ctx.supabaseAdmin
      .from("market_candles")
      .select("instrument_id,source_id,timeframe,candle_open,open,high,low,close,volume,is_final")
      .eq("timeframe", "1h")
      .order("candle_open", { ascending: false })
      .limit(200);
    if (candlesError) throw candlesError;

    const latest = new Map<string, Record<string, unknown>>();
    for (const candle of candles ?? []) {
      if (!latest.has(candle.instrument_id)) latest.set(candle.instrument_id, candle);
    }

    const watchlist = (instruments ?? []).map((instrument: any) => ({
      ...instrument,
      latest_1h: latest.get(instrument.id) ?? null,
    }));
    const enabledSources = (sources ?? []).filter((source: any) => source.is_enabled);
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

    let orderFlow: any = null;
    const { data: flowTrades, error: flowTradesError } = await ctx.supabaseAdmin.from("order_flow_trades")
      .select("price,quantity,buyer_is_maker,event_time").eq("venue","binance").eq("market_type","spot").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1000);
    if(flowTradesError)throw flowTradesError;
    const { data: bookRows, error: bookError } = await ctx.supabaseAdmin.from("order_book_snapshots")
      .select("bids,asks,event_time,sequence_id").eq("venue","binance").eq("market_type","spot").eq("symbol","BTCUSDT")
      .order("event_time",{ascending:false}).limit(1);
    if(bookError)throw bookError;
    if((flowTrades??[]).length){
      let buyVolume=0,sellVolume=0;
      const footprint=new Map<number,{price:number;buy_volume:number;sell_volume:number;delta:number}>();
      for(const trade of flowTrades){
        const price=Number(trade.price),qty=Number(trade.quantity);
        if(!Number.isFinite(price)||!Number.isFinite(qty)||price<=0||qty<=0)continue;
        const buy=!trade.buyer_is_maker;
        if(buy)buyVolume+=qty;else sellVolume+=qty;
        const bucket=Math.round(price/10)*10;
        const item=footprint.get(bucket)??{price:bucket,buy_volume:0,sell_volume:0,delta:0};
        if(buy)item.buy_volume+=qty;else item.sell_volume+=qty;
        item.delta=item.buy_volume-item.sell_volume;footprint.set(bucket,item);
      }
      const book=bookRows?.[0]??null,bids=(book?.bids??[]).slice(0,20),asks=(book?.asks??[]).slice(0,20);
      const bidDepth=bids.reduce((sum:any,row:any)=>sum+Number(row[1]||0),0),askDepth=asks.reduce((sum:any,row:any)=>sum+Number(row[1]||0),0);
      const bestBid=bids.length?Number(bids[0][0]):null,bestAsk=asks.length?Number(asks[0][0]):null;
      orderFlow={venue:"Binance",market_type:"spot",symbol:"BTCUSDT",observed_at:book?.event_time??flowTrades[0]?.event_time??null,
        trade_count:flowTrades.length,buy_volume:buyVolume,sell_volume:sellVolume,delta:buyVolume-sellVolume,cumulative_delta:buyVolume-sellVolume,
        best_bid:bestBid,best_ask:bestAsk,spread:bestBid!==null&&bestAsk!==null?bestAsk-bestBid:null,
        depth_imbalance:bidDepth+askDepth>0?(bidDepth-askDepth)/(bidDepth+askDepth):null,
        price_footprint:Array.from(footprint.values()).sort((x,y)=>y.price-x.price).slice(0,30),
        aggressor_side_method:"buyer_is_maker flag proxy",sample_window:"latest 1000 aggregated trades",book_sequence_id:book?.sequence_id??null};
    }

    return Response.json({
      generated_at: new Date().toISOString(),
      data_status: hasPrices ? "available" : enabledSources.length ? "awaiting_market_data" : "provider_not_configured",
      instruments: watchlist,
      sources: sources ?? [],
      research: research ?? [],
      order_flow: orderFlow,
    });
  } catch (error) {
    console.error("market overview error", error);
    return Response.json({ error: "Market overview could not be loaded." }, { status: 500 });
  }
}));