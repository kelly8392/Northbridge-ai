import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function hash(value:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function authDevice(ctx:any,req:Request){
 const token=req.headers.get("x-northbridge-session")??"",device=req.headers.get("x-northbridge-device")??"";
 if(token.length<32||device.length<16||device.length>200)return null;
 const [th,dh]=await Promise.all([hash(token),hash(device)]);
 const {data:s,error}=await ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(scope,status,expires_at))").eq("token_hash",th).maybeSingle();
 if(error)throw error;
 const d=Array.isArray(s?.device)?s.device[0]:s?.device,l=Array.isArray(d?.license)?d.license[0]:d?.license;
 if(!s||s.revoked_at||Date.parse(s.expires_at)<=Date.now()||!d||d.revoked_at||d.device_hash!==dh||!l||l.status!=="active"||(l.expires_at&&Date.parse(l.expires_at)<=Date.now()))return null;
 if(!["full_ecosystem","signals"].includes(l.scope))return {forbidden:true};
 await ctx.supabaseAdmin.from("license_devices").update({last_seen_at:new Date().toISOString()}).eq("id",d.id);
 return {deviceId:d.id};
}
async function priceFor(ctx:any,symbol:string){
 const {data:i,error:ie}=await ctx.supabaseAdmin.from("market_instruments").select("id").eq("symbol",symbol).eq("is_active",true).maybeSingle();
 if(ie)throw ie;if(!i)throw new Error("Instrument is not registered.");
 const {data:s,error:se}=await ctx.supabaseAdmin.from("market_data_sources").select("id,source_key,is_enabled").eq("source_key","binance-spot-public").maybeSingle();
 if(se)throw se;if(!s?.is_enabled)throw new Error("Binance Spot feed is not enabled.");
 const {data:c,error:ce}=await ctx.supabaseAdmin.from("market_candles").select("close,candle_open").eq("instrument_id",i.id).eq("source_id",s.id).eq("timeframe","1h").eq("is_final",true).order("candle_open",{ascending:false}).limit(1).maybeSingle();
 if(ce)throw ce;if(!c||Date.now()-Date.parse(c.candle_open)>3*3600000)throw new Error("Latest BTCUSDT 1H candle is missing or stale.");
 return {price:Number(c.close),observed_at:c.candle_open,source_key:s.source_key,venue:"binance",market_type:"spot"};
}
async function processStops(ctx:any,accountId:string,positions:any[]){
 const closed:any[]=[];
 for(const p of positions.filter(x=>x.status==="open")){
  const {data:i}=await ctx.supabaseAdmin.from("market_instruments").select("id").eq("symbol",p.symbol).maybeSingle();
  const {data:s}=await ctx.supabaseAdmin.from("market_data_sources").select("id").eq("source_key","binance-spot-public").maybeSingle();
  if(!i||!s)continue;
  const {data:bars}=await ctx.supabaseAdmin.from("market_candles").select("high,low").eq("instrument_id",i.id).eq("source_id",s.id).eq("timeframe","1h").eq("is_final",true).gt("candle_open",p.entry_observed_at).order("candle_open",{ascending:true}).limit(500);
  let exit:number|null=null,reason="";
  for(const bar of bars??[]){
   if(p.direction==="buy"){if(Number(bar.low)<=Number(p.stop_loss)){exit=Number(p.stop_loss);reason="stop_loss";break;}if(Number(bar.high)>=Number(p.take_profit_1)){exit=Number(p.take_profit_1);reason="take_profit_1";break;}}
   else{if(Number(bar.high)>=Number(p.stop_loss)){exit=Number(p.stop_loss);reason="stop_loss";break;}if(Number(bar.low)<=Number(p.take_profit_1)){exit=Number(p.take_profit_1);reason="take_profit_1";break;}}
  }
  if(exit!==null){const {data,error}=await ctx.supabaseAdmin.rpc("close_paper_position",{p_account_id:accountId,p_position_id:p.id,p_exit_price:exit,p_reason:reason});if(!error){closed.push(data);await ctx.supabaseAdmin.from("audit_events").insert({event_type:"paper_position_auto_closed",details:{position_id:p.id,reason,exit_price:exit}});}}
 }
 return closed;
}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(!["GET","POST"].includes(req.method))return reply({error:"Method not allowed."},405);
 try{
  const access=await authDevice(ctx,req);if(!access)return reply({error:"A valid Northbridge device activation is required."},401);if(access.forbidden)return reply({error:"Your licence does not include paper trading."},403);
  let {data:account,error:ae}=await ctx.supabaseAdmin.from("paper_accounts").select("*").eq("device_id",access.deviceId).maybeSingle();if(ae)throw ae;
  if(!account){const {data:created,error}=await ctx.supabaseAdmin.from("paper_accounts").insert({device_id:access.deviceId}).select("*").single();if(error)throw error;account=created;}
  if(req.method==="POST"){
   const b=await req.json();
   if(b.action==="open"){
    if(typeof b.signal_id!=="string")return reply({error:"Signal ID is required."},400);
    const {data:signal,error}=await ctx.supabaseAdmin.from("market_signals").select("id,symbol").eq("id",b.signal_id).maybeSingle();if(error)throw error;if(!signal)return reply({error:"Signal not found."},404);
    if(signal.symbol!=="BTCUSDT")return reply({error:"Paper mode currently supports Binance BTCUSDT Spot only."},409);
    const market=await priceFor(ctx,signal.symbol),risk=Number(b.risk_percent??1);if(!Number.isFinite(risk))return reply({error:"Risk percent is invalid."},400);
    const {data:position,error:openError}=await ctx.supabaseAdmin.rpc("open_paper_position",{p_account_id:account.id,p_signal_id:signal.id,p_entry_price:market.price,p_risk_percent:risk,p_venue:market.venue,p_market_type:market.market_type,p_observed_at:market.observed_at});
    if(openError)return reply({error:openError.message},409);
    await ctx.supabaseAdmin.from("audit_events").insert({event_type:"paper_position_opened",details:{device_id:access.deviceId,position_id:position?.id,signal_id:signal.id,source:market.source_key,price:market.price}});
    return reply({position,market,mode:"paper_only"},201);
   }
   if(b.action==="close"){
    if(typeof b.position_id!=="string")return reply({error:"Position ID is required."},400);
    const {data:p,error:pe}=await ctx.supabaseAdmin.from("paper_positions").select("id,symbol,status").eq("id",b.position_id).eq("account_id",account.id).maybeSingle();if(pe)throw pe;if(!p||p.status!=="open")return reply({error:"Open paper position not found."},404);
    const market=await priceFor(ctx,p.symbol),{data:closed,error:ce}=await ctx.supabaseAdmin.rpc("close_paper_position",{p_account_id:account.id,p_position_id:p.id,p_exit_price:market.price,p_reason:"manual_close"});if(ce)throw ce;
    await ctx.supabaseAdmin.from("audit_events").insert({event_type:"paper_position_closed",details:{device_id:access.deviceId,position_id:p.id,source:market.source_key,price:market.price}});
    return reply({result:closed,market,mode:"paper_only"});
   }
   return reply({error:"Unsupported paper action."},400);
  }
  const {data:positions,error:pe}=await ctx.supabaseAdmin.from("paper_positions").select("*").eq("account_id",account.id).order("opened_at",{ascending:false}).limit(100);if(pe)throw pe;
  const autoClosed=await processStops(ctx,account.id,positions??[]);
  const {data:updatedAccount,error:ue}=await ctx.supabaseAdmin.from("paper_accounts").select("*").eq("id",account.id).single();if(ue)throw ue;
  const {data:updatedPositions,error:upe}=await ctx.supabaseAdmin.from("paper_positions").select("*").eq("account_id",account.id).order("opened_at",{ascending:false}).limit(100);if(upe)throw upe;
  let latestMarket:any=null;try{latestMarket=await priceFor(ctx,"BTCUSDT");}catch{}
  const openRisk=(updatedPositions??[]).filter(x=>x.status==="open").reduce((sum,x)=>sum+Number(x.risk_amount),0);
  return reply({account:updatedAccount,positions:updatedPositions??[],open_risk:openRisk,latest_market:latestMarket,auto_closed:autoClosed.length,mode:"paper_only",notice:"Paper only. Last closed 1H Binance Spot candles; gross P/L excludes fees and slippage. Stop-first handling applies if SL and TP1 touch in the same candle; TP1 closes the full position."});
 }catch(e){console.error("Paper trading error",e);return reply({error:e instanceof Error?e.message:"Paper trading service failed."},500);}
}));
