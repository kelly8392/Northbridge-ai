import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const INTERVALS=["1m","5m","15m","1h","4h","1d"];
const CONCURRENCY=4;
const CANDLE_LIMIT=100;
const sha256=async(value:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("");};

async function authorizeCron(req:Request,ctx:any){
 const token=req.headers.get("x-northbridge-cron-secret")??"";
 if(token.length<40||token.length>200)return false;
 const hash=await sha256(token);
 const {data,error}=await ctx.supabaseAdmin.from("cron_job_secrets").select("secret_hash").eq("job_name","scheduled-ingestion").maybeSingle();
 if(error)throw error;
 return !!data&&data.secret_hash===hash;
}

Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  if(!await authorizeCron(req,ctx))return reply({error:"Scheduled ingestion authentication failed."},401);
  const {data:source,error:sourceError}=await ctx.supabaseAdmin.from("market_data_sources")
    .select("id,is_enabled").eq("source_key","biquote-public-mt5").maybeSingle();
  if(sourceError)throw sourceError;
  if(!source?.is_enabled)return reply({error:"Biquote source is not enabled."},409);
  const sourceId=source.id;

  const catalogueResponse=await fetch("https://biquote.io/api/symbols?source=MT5",{
    headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000),
  });
  if(!catalogueResponse.ok)throw new Error("Biquote symbols HTTP "+catalogueResponse.status);
  const catalogue=await catalogueResponse.json();
  let symbolRows=Array.isArray(catalogue)?catalogue:Array.isArray(catalogue?.symbols)?catalogue.symbols:Array.isArray(catalogue?.data)?catalogue.data:Array.isArray(catalogue?.items)?catalogue.items:[];
  if(!symbolRows.length){
   const fallbackResponse=await fetch("https://biquote.io/api/active?quotedWithinDays=7",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});
   if(!fallbackResponse.ok)throw new Error("Biquote symbols fallback HTTP "+fallbackResponse.status);
   const fallback=await fallbackResponse.json();
   const fallbackRows=Array.isArray(fallback)?fallback:Array.isArray(fallback?.symbols)?fallback.symbols:Array.isArray(fallback?.data)?fallback.data:Array.isArray(fallback?.items)?fallback.items:[];
   symbolRows=fallbackRows;
  }
  if(!symbolRows.length)throw new Error("Biquote returned no instruments from either its symbol catalogue or seven-day active-symbol fallback.");
  const supportedBySymbol=new Map<string,any>();
  for(const row of symbolRows){
    const symbol=String(row?.name??row?.symbol??"").trim();
    if(symbol)supportedBySymbol.set(symbol,row);
  }

  const {data:instruments,error:instrumentError}=await ctx.supabaseAdmin.from("market_instruments")
    .select("id,symbol,asset_class,market_group").eq("is_active",true).order("symbol");
  if(instrumentError)throw instrumentError;
  const targets=(instruments??[]).filter((row:any)=>supportedBySymbol.has(row.symbol));
  const unsupported=(instruments??[]).filter((row:any)=>!supportedBySymbol.has(row.symbol)).map((row:any)=>row.symbol);
  if(!targets.length)throw new Error("No registered Northbridge instruments match the recently quoted Biquote MT5 catalogue.");

  const mappings=targets.map((row:any)=>({instrument_id:row.id,source_id:sourceId,provider_symbol:row.symbol}));
  const {error:mappingError}=await ctx.supabaseAdmin.from("market_provider_symbols").upsert(mappings,{onConflict:"instrument_id,source_id"});
  if(mappingError)throw mappingError;

  const {data:previousHealth,error:previousHealthError}=await ctx.supabaseAdmin.from("market_instrument_feed_health")
    .select("instrument_id,last_success_at").eq("source_id",sourceId);
  if(previousHealthError)throw previousHealthError;
  const previousByInstrument=new Map((previousHealth??[]).map((row:any)=>[row.instrument_id,row.last_success_at]));
  const results:any[]=[];
  const failures:string[]=[];
  let totalCandles=0,next=0;

  async function worker(){
   while(true){
    const index=next++;if(index>=targets.length)return;
    const instrument:any=targets[index];
    let quote:any=null;let quoteError:string|null=null;
    try{
     const quoteResponse=await fetch("https://biquote.io/api/"+encodeURIComponent(instrument.symbol)+"?allowStale=true",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
     if(!quoteResponse.ok)throw new Error("Biquote quote HTTP "+quoteResponse.status);
     quote=await quoteResponse.json();
     if(quote?.symbol!==instrument.symbol)throw new Error("Biquote quote symbol mismatch");
    }catch(error){quoteError=error instanceof Error?error.message:"quote unavailable";}
    const quoteAt=quote?.timestamp?Date.parse(quote.timestamp):NaN;
    const quoteAgeMs=Number.isFinite(quoteAt)?Date.now()-quoteAt:NaN;
    const quoteFresh=Number.isFinite(quoteAgeMs)&&quoteAgeMs>=-60000&&quoteAgeMs<=5*60*1000&&quote?.stale!==true;
    const marketState=String(quote?.marketState??quote?.market_state??"unknown").trim().toLowerCase();
    const marketClosed=["closed","market_closed","market-closed"].includes(marketState);
    let symbolCandles=0;
    const symbolFailures:string[]=[];
    if(quote)await Promise.all(INTERVALS.map(async(interval)=>{
     try{
      const url="https://biquote.io/api/"+encodeURIComponent(instrument.symbol)+"/ohlc?interval="+interval+"&limit="+CANDLE_LIMIT;
      const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw new Error("Biquote OHLC HTTP "+response.status);
      const payload=await response.json();
      if(payload?.symbol!==instrument.symbol||payload?.interval!==interval||!Array.isArray(payload?.bars))throw new Error("Unexpected Biquote OHLC response schema");
      const rows:any[]=payload.bars.filter((bar:any)=>bar&&bar.isOpen!==true&&bar.backfilled!==true).map((bar:any)=>{
       const time=Date.parse(bar.openTime),o=Number(bar.open),h=Number(bar.high),l=Number(bar.low),cl=Number(bar.close);
       if(!Number.isFinite(time)||time>Date.now()+60000||![o,h,l,cl].every(Number.isFinite)||l<=0||h<l||h<Math.max(o,cl)||l>Math.min(o,cl))return null;
       return {instrument_id:instrument.id,source_id:sourceId,timeframe:interval,candle_open:new Date(time).toISOString(),
        open:o,high:h,low:l,close:cl,volume:0,is_final:true,ingested_at:new Date().toISOString()};
      }).filter((row:any)=>row!==null);
      if(!rows.length)throw new Error("No valid non-backfilled closed candles returned");
      for(let offset=0;offset<rows.length;offset+=250){
       const {error}=await ctx.supabaseAdmin.from("market_candles").upsert(rows.slice(offset,offset+250),{onConflict:"instrument_id,source_id,timeframe,candle_open"});
       if(error)throw error;
      }
      symbolCandles+=rows.length;
     }catch(error){
      symbolFailures.push(interval+": "+(error instanceof Error?error.message:"ingestion failed"));
     }
    }));
    totalCandles+=symbolCandles;
    const status=marketClosed?"market_closed":!quote?"offline":symbolFailures.length===0&&quoteFresh?"healthy":!quoteFresh&&symbolCandles>0?"delayed":symbolCandles>0?"degraded":"offline";
    const errorParts=[...symbolFailures];
    if(quoteError)errorParts.push(quoteError);
    if(!quoteFresh&&!marketClosed&&!quoteError)errorParts.push("quote stale or unavailable");
    if(errorParts.length)failures.push(instrument.symbol+": "+errorParts.join("; "));
    const now=new Date().toISOString();
    const {error:instrumentHealthError}=await ctx.supabaseAdmin.from("market_instrument_feed_health").upsert({
     instrument_id:instrument.id,source_id:sourceId,status,
     last_quote_at:Number.isFinite(quoteAt)?new Date(quoteAt).toISOString():null,
     quote_age_seconds:Number.isFinite(quoteAgeMs)?Math.max(0,Math.round(quoteAgeMs/1000)):null,
     market_state:marketState,last_success_at:symbolCandles>0?now:previousByInstrument.get(instrument.id)??null,
     last_error:errorParts.length?errorParts.join("; ").slice(0,1000):null,updated_at:now,
    },{onConflict:"instrument_id,source_id"});
    if(instrumentHealthError)throw instrumentHealthError;
    results.push({symbol:instrument.symbol,asset_class:instrument.asset_class,market_group:instrument.market_group,status,
     candles_ingested:symbolCandles,quote_timestamp:quote?.timestamp??null,
     quote_age_seconds:Number.isFinite(quoteAgeMs)?Math.max(0,Math.round(quoteAgeMs/1000)):null,
     market_state:marketState,provider_type:supportedBySymbol.get(instrument.symbol)?.type??null,failures:symbolFailures});
   }
  }
  await Promise.all(Array.from({length:Math.min(CONCURRENCY,targets.length)},()=>worker()));

  const now=new Date().toISOString();
  const overall=results.length>0&&results.every((row:any)=>row.status==="market_closed")?"market_closed":
   results.every((row:any)=>row.status==="healthy"||row.status==="market_closed")?"healthy":
   results.some((row:any)=>["healthy","delayed","market_closed"].includes(row.status))?"degraded":
   totalCandles>0?"degraded":"offline";
  const {data:previousSourceHealth,error:previousSourceHealthError}=await ctx.supabaseAdmin.from("market_feed_health")
   .select("last_success_at").eq("source_id",sourceId).maybeSingle();
  if(previousSourceHealthError)throw previousSourceHealthError;
  const {error:healthError}=await ctx.supabaseAdmin.from("market_feed_health").upsert({
   source_id:sourceId,status:overall,last_success_at:totalCandles>0?now:previousSourceHealth?.last_success_at??null,
   last_error:failures.length?failures.join(" | ").slice(0,2000):null,updated_at:now,
  },{onConflict:"source_id"});
  if(healthError)throw healthError;
  const {error:auditError}=await ctx.supabaseAdmin.from("audit_events").insert({
   actor_user_id:null,event_type:"oracle_market_data_ingestion",
   details:{provider:"biquote-public-mt5",registered_instruments:(instruments??[]).length,supported_instruments:targets.length,
    supported_symbols:targets.map((row:any)=>row.symbol),unsupported_registered_symbols:unsupported,
    intervals:INTERVALS,candles_ingested:totalCandles,results,failures,
    limitations:["Indicative MT5 broker-feed prices, not exchange-licensed benchmark or guaranteed execution prices.",
     "FX/CFD traded volume is not centralised; volume is stored as zero.",
     "Provider-backfilled bars are excluded from Northbridge candle storage."]},
  });
  if(auditError)throw auditError;
  return reply({provider:"Biquote public MT5 feed",status:overall,registered_instruments:(instruments??[]).length,
   supported_instruments:targets.length,unsupported_registered_symbols:unsupported,candles_ingested:totalCandles,results,failures,
   limitations:["Indicative MT5 broker-feed prices, not exchange-licensed benchmark or guaranteed execution prices.",
    "FX/CFD traded volume is not centralised; volume is stored as zero.",
    "Provider-backfilled bars are excluded from Northbridge candle storage."]},overall==="offline"?502:200);
 }catch(error){
  console.error("Oracle market-data ingestion failed",error);
  try{
   const {data:knownSource}=await ctx.supabaseAdmin.from("market_data_sources").select("id").eq("source_key","biquote-public-mt5").maybeSingle();
   if(knownSource?.id)await ctx.supabaseAdmin.from("market_feed_health").upsert({source_id:knownSource.id,status:"degraded",
    last_error:"Ingestion execution failed; inspect Edge Function logs.",updated_at:new Date().toISOString()},{onConflict:"source_id"});
  }catch(healthFailure){console.error("Oracle feed-health failure update failed",healthFailure);}
  return reply({error:"Oracle market-data ingestion could not be completed."},500);
 }
}));
