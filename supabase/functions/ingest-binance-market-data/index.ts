import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(req.method!=="POST") return reply({error:"Method not allowed."},405);
  const actor=ctx.userClaims?.id;
  if(!actor) return reply({error:"Authentication required."},401);
  try{
    const {data:owner,error:ownerError}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actor).maybeSingle();
    if(ownerError) throw ownerError;
    if(!owner) return reply({error:"Owner-console access is not authorised."},403);
    const {data:source,error:sourceError}=await ctx.supabaseAdmin.from("market_data_sources").select("id,is_enabled").eq("source_key","binance-spot-public").maybeSingle();
    if(sourceError) throw sourceError;
    if(!source||!source.is_enabled) return reply({error:"Binance Spot feed is not enabled."},409);
    const {data:instrument,error:instrumentError}=await ctx.supabaseAdmin.from("market_instruments").select("id,symbol").eq("symbol","BTCUSDT").eq("is_active",true).maybeSingle();
    if(instrumentError) throw instrumentError;
    if(!instrument) return reply({error:"BTCUSDT is not registered."},404);
    const {data:mapping,error:mappingError}=await ctx.supabaseAdmin.from("market_provider_symbols").select("provider_symbol").eq("instrument_id",instrument.id).eq("source_id",source.id).maybeSingle();
    if(mappingError) throw mappingError;
    if(!mapping) return reply({error:"BTCUSDT provider mapping is missing."},409);
    const intervals=["1m","5m","15m","1h","4h","1d"];
    let total=0;
    const failures:string[]=[];
    for(const interval of intervals){
      try{
        const url="https://data-api.binance.vision/api/v3/klines?symbol="+encodeURIComponent(mapping.provider_symbol)+"&interval="+interval+"&limit=500";
        const response=await fetch(url,{headers:{"Accept":"application/json"}});
        if(!response.ok) throw new Error("Binance returned HTTP "+response.status);
        const payload=await response.json();
        if(!Array.isArray(payload)) throw new Error("Binance returned an unexpected candle payload.");
        const rows=payload.map((k:any)=>({
          instrument_id:instrument.id,source_id:source.id,timeframe:interval,
          candle_open:new Date(Number(k[0])).toISOString(),
          open:String(k[1]),high:String(k[2]),low:String(k[3]),close:String(k[4]),volume:String(k[5]),
          is_final:Number(k[6])<Date.now(),ingested_at:new Date().toISOString()
        }));
        for(let i=0;i<rows.length;i+=250){
          const {error}=await ctx.supabaseAdmin.from("market_candles").upsert(rows.slice(i,i+250),{onConflict:"instrument_id,source_id,timeframe,candle_open"});
          if(error) throw error;
        }
        total+=rows.length;
      }catch(error){failures.push(interval+": "+(error instanceof Error?error.message:"ingestion failed"));}
    }
    const now=new Date().toISOString();
    const status=failures.length===0?"healthy":total>0?"degraded":"offline";
    await ctx.supabaseAdmin.from("market_feed_health").upsert({source_id:source.id,status,last_success_at:total>0?now:null,last_error:failures.length?failures.join("; ").slice(0,2000):null,updated_at:now},{onConflict:"source_id"});
    await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"market_data_ingestion",details:{provider:"binance-spot-public",instrument:instrument.symbol,candles:total,intervals,failures}});
    return reply({provider:"Binance Spot",instrument:instrument.symbol,market_type:"spot",candles_ingested:total,intervals,feed_status:status,failures});
  }catch(error){
    console.error("Binance ingestion error",error);
    return reply({error:"Market-data ingestion could not be completed."},500);
  }
}));
