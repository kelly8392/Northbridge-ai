import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
import { syncOfficialNews } from "../_shared/official-news.ts";

const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const sha256=async(value:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("");};

async function authorizeCron(req:Request,ctx:any){
 const token=req.headers.get("x-northbridge-cron-secret")??"";
 const ip=req.headers.get("cf-connecting-ip")??req.headers.get("x-real-ip")??req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()??"unknown";
 const bucket=await sha256("scheduled-ingestion:"+ip);
 const {data:limit,error:limitError}=await ctx.supabaseAdmin.rpc("consume_activation_attempt",{p_bucket_hash:bucket,p_max_attempts:20,p_window_seconds:900});
 if(limitError)throw limitError;
 const limitRow=Array.isArray(limit)?limit[0]:limit;
 if(!limitRow?.allowed||token.length<40||token.length>200)return false;
 const hash=await sha256(token);
 const {data,error}=await ctx.supabaseAdmin.from("cron_job_secrets").select("secret_hash").eq("job_name","scheduled-ingestion").maybeSingle();
 if(error)throw error;
 return !!data&&data.secret_hash===hash;
}

async function syncMarketData(ctx:any){
 const {data:source,error:sourceError}=await ctx.supabaseAdmin.from("market_data_sources").select("id,is_enabled").eq("source_key","binance-spot-public").maybeSingle();
 if(sourceError)throw sourceError;if(!source?.is_enabled)throw new Error("Binance Spot source is disabled or missing.");
 const infoResponse=await fetch("https://data-api.binance.vision/api/v3/exchangeInfo",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});
 if(!infoResponse.ok)throw new Error("Binance exchangeInfo HTTP "+infoResponse.status);
 const info=await infoResponse.json();
 if(!Array.isArray(info?.symbols))throw new Error("Binance exchangeInfo response was invalid.");
 const supported=new Set(info.symbols.filter((x:any)=>x.status==="TRADING"&&x.quoteAsset==="USDT"&&x.isSpotTradingAllowed!==false).map((x:any)=>String(x.symbol)));
 const {data:instruments,error:instrumentError}=await ctx.supabaseAdmin.from("market_instruments").select("id,symbol").eq("asset_class","crypto").eq("is_active",true).order("symbol");
 if(instrumentError)throw instrumentError;
 const targets=(instruments??[]).filter((x:any)=>supported.has(x.symbol));
 if(!targets.length)throw new Error("No registered crypto instruments are currently supported by Binance Spot.");
 const mappings=targets.map((x:any)=>({instrument_id:x.id,source_id:source.id,provider_symbol:x.symbol}));
 const {error:mappingError}=await ctx.supabaseAdmin.from("market_provider_symbols").upsert(mappings,{onConflict:"instrument_id,source_id"});
 if(mappingError)throw mappingError;
 const intervals=["1m","5m","15m","1h","4h","1d"],failures:string[]=[];
 let total=0,next=0;
 const results:any[]=[];
 async function worker(){
  while(true){
   const index=next++;if(index>=targets.length)return;
   const instrument:any=targets[index];let symbolCandles=0;const symbolFailures:string[]=[];
   await Promise.all(intervals.map(async interval=>{
    try{
     const url="https://data-api.binance.vision/api/v3/klines?symbol="+encodeURIComponent(instrument.symbol)+"&interval="+interval+"&limit=500";
     const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
     if(!response.ok)throw new Error("Binance HTTP "+response.status);
     const payload=await response.json();if(!Array.isArray(payload))throw new Error("Unexpected candle payload.");
     const rows=payload.map((k:any)=>({instrument_id:instrument.id,source_id:source.id,timeframe:interval,candle_open:new Date(Number(k[0])).toISOString(),open:String(k[1]),high:String(k[2]),low:String(k[3]),close:String(k[4]),volume:String(k[5]),is_final:Number(k[6])<Date.now(),ingested_at:new Date().toISOString()}));
     for(let i=0;i<rows.length;i+=250){const {error}=await ctx.supabaseAdmin.from("market_candles").upsert(rows.slice(i,i+250),{onConflict:"instrument_id,source_id,timeframe,candle_open"});if(error)throw error;}
     symbolCandles+=rows.length;
    }catch(error){symbolFailures.push(interval+": "+(error instanceof Error?error.message:"ingestion failed"));}
   }));
   total+=symbolCandles;
   if(symbolFailures.length)failures.push(instrument.symbol+": "+symbolFailures.join("; "));
   results.push({symbol:instrument.symbol,candles_ingested:symbolCandles,status:symbolFailures.length?"degraded":"healthy",failures:symbolFailures});
  }
 }
 await Promise.all(Array.from({length:Math.min(4,targets.length)},()=>worker()));
 const now=new Date().toISOString(),status=failures.length===0?"healthy":total>0?"degraded":"offline";
 const {error:healthError}=await ctx.supabaseAdmin.from("market_feed_health").upsert({source_id:source.id,status,last_success_at:total>0?now:null,last_error:failures.length?failures.join(" | ").slice(0,2000):null,updated_at:now},{onConflict:"source_id"});
 if(healthError)throw healthError;
 const {error:auditError}=await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_market_data_ingestion",details:{provider:"binance-spot-public",market_group:"crypto",registered_instruments:(instruments??[]).length,supported_instruments:targets.length,supported_symbols:targets.map((x:any)=>x.symbol),candles:total,intervals,results,failures}});
 if(auditError)throw auditError;
 return {provider:"Binance Spot",market_group:"crypto",registered_instruments:(instruments??[]).length,supported_instruments:targets.length,candles_ingested:total,status,results,failures};
}

async function syncOrderFlow(ctx:any){
 const results:any[]=[];
 for(const marketType of ["spot","perpetual"]){
  let runId:string|null=null;
  try{
   const {data:run,error:runError}=await ctx.supabaseAdmin.from("order_flow_sync_runs").insert({venue:"binance",market_type:marketType,symbol:"BTCUSDT",status:"offline"}).select("id").single();
   if(runError)throw runError;runId=run.id;
   const base=marketType==="perpetual"?"https://fapi.binance.com/fapi/v1":"https://data-api.binance.vision/api/v3";
   const [tradesResponse,depthResponse]=await Promise.all([
    fetch(base+"/aggTrades?symbol=BTCUSDT&limit=1000",{headers:{Accept:"application/json"}}),
    fetch(base+"/depth?symbol=BTCUSDT&limit=100",{headers:{Accept:"application/json"}})
   ]);
   if(!tradesResponse.ok)throw new Error("Binance trades HTTP "+tradesResponse.status);
   if(!depthResponse.ok)throw new Error("Binance depth HTTP "+depthResponse.status);
   const [trades,depth]=await Promise.all([tradesResponse.json(),depthResponse.json()]);
   if(!Array.isArray(trades)||!Array.isArray(depth?.bids)||!Array.isArray(depth?.asks))throw new Error("Invalid trade/depth response.");
   const rows=trades.map((t:any)=>({venue:"binance",market_type:marketType,symbol:"BTCUSDT",venue_trade_id:String(t.a),price:String(t.p),quantity:String(t.q),quote_quantity:String(Number(t.p)*Number(t.q)),buyer_is_maker:Boolean(t.m),event_time:new Date(Number(t.T)).toISOString(),raw:t}));
   let inserted=0;
   for(let i=0;i<rows.length;i+=250){const {data,error}=await ctx.supabaseAdmin.from("order_flow_trades").upsert(rows.slice(i,i+250),{onConflict:"venue,market_type,symbol,venue_trade_id",ignoreDuplicates:true}).select("id");if(error)throw error;inserted+=(data??[]).length;}
   const {data:snapshot,error:snapshotError}=await ctx.supabaseAdmin.from("order_book_snapshots").insert({venue:"binance",market_type:marketType,symbol:"BTCUSDT",sequence_id:depth.lastUpdateId??null,event_time:new Date().toISOString(),bids:depth.bids,asks:depth.asks}).select("id").single();
   if(snapshotError)throw snapshotError;
   const completed=new Date().toISOString();
   await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"healthy",trades_received:rows.length,trades_inserted:inserted,snapshot_id:snapshot.id,completed_at:completed}).eq("id",runId);
   results.push({market_type:marketType,trades_received:rows.length,trades_inserted:inserted,status:"healthy"});
  }catch(error){
   const message=error instanceof Error?error.message:"Order Flow sync failed.";
   if(runId)await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"offline",error_summary:message.slice(0,1000),completed_at:new Date().toISOString()}).eq("id",runId);
   results.push({market_type:marketType,status:"offline",error:message});
  }
 }
 const cutoff=new Date(Date.now()-7*24*60*60*1000).toISOString();
 await ctx.supabaseAdmin.from("order_flow_trades").delete().lt("event_time",cutoff);
 await ctx.supabaseAdmin.from("order_book_snapshots").delete().lt("event_time",cutoff);
 await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_order_flow_ingestion",details:{venue:"binance",symbol:"BTCUSDT",results,retention_days:7}});
 return results;
}

function parseSeenDate(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
 if(!m)return null;
 const iso=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
 return Number.isFinite(Date.parse(iso))?new Date(iso).toISOString():null;
}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  if(!await authorizeCron(req,ctx))return reply({error:"Scheduled ingestion authentication failed."},401);
  const [market,orderFlow,news]=await Promise.allSettled([syncMarketData(ctx),syncOrderFlow(ctx),syncOfficialNews(ctx,null)]);
  const results={market_data:market.status==="fulfilled"?market.value:{status:"offline",error:String(market.reason)},order_flow:orderFlow.status==="fulfilled"?orderFlow.value:{status:"offline",error:String(orderFlow.reason)},news:news.status==="fulfilled"?news.value:{status:"offline",error:String(news.reason)}};
  const failed=[market,orderFlow,news].filter(x=>x.status==="rejected").length;
  const componentsHealthy=market.status==="fulfilled"&&market.value.status==="healthy"
    &&orderFlow.status==="fulfilled"&&orderFlow.value.every((item:any)=>item.status==="healthy")
    &&news.status==="fulfilled"&&news.value.status==="healthy";
  return reply({status:componentsHealthy?"healthy":"degraded",completed_at:new Date().toISOString(),results},failed===3?502:200);
 }catch(error){console.error("scheduled ingestion error",error);return reply({error:"Scheduled ingestion failed."},500);}
}));
