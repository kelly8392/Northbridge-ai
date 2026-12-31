import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const actor=ctx.userClaims?.id;if(!actor)return reply({error:"Authentication required."},401);
 let runId:string|null=null;
 try{
  const {data:owner,error:ownerError}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actor).maybeSingle();
  if(ownerError)throw ownerError;if(!owner)return reply({error:"Owner-console access is not authorised."},403);
  const body=await req.json().catch(()=>({})),symbol=typeof body.symbol==="string"?body.symbol.trim().toUpperCase():"BTCUSDT";
  if(body.market_type!==undefined&&!["spot","perpetual"].includes(body.market_type))return reply({error:"market_type must be spot or perpetual."},400);
  const marketType=body.market_type==="perpetual"?"perpetual":"spot";
  if(symbol!=="BTCUSDT")return reply({error:"The initial venue adapter supports BTCUSDT only. Additional symbol adapters are not enabled yet."},400);
  const apiBase=marketType==="perpetual"?"https://fapi.binance.com/fapi/v1":"https://data-api.binance.vision/api/v3";
  const {data:run,error:runError}=await ctx.supabaseAdmin.from("order_flow_sync_runs").insert({venue:"binance",market_type:marketType,symbol,status:"offline"}).select("id").single();
  if(runError)throw runError;runId=run.id;
  const [tradesResponse,depthResponse]=await Promise.all([
   fetch(apiBase+"/aggTrades"+"?symbol="+symbol+"&limit=1000",{headers:{Accept:"application/json"}}),
   fetch(apiBase+"/depth?symbol="+symbol+"&limit=100",{headers:{Accept:"application/json"}})
  ]);
  if(!tradesResponse.ok)throw new Error("Binance aggregated trades HTTP "+tradesResponse.status);
  if(!depthResponse.ok)throw new Error("Binance depth HTTP "+depthResponse.status);
  const [trades,depth]=await Promise.all([tradesResponse.json(),depthResponse.json()]);
  if(!Array.isArray(trades)||!Array.isArray(depth?.bids)||!Array.isArray(depth?.asks))throw new Error("Invalid Binance trade/depth response.");
  const rows=trades.map((t:any)=>({venue:"binance",market_type:marketType,symbol,venue_trade_id:String(t.a),price:String(t.p),quantity:String(t.q),quote_quantity:String(Number(t.p)*Number(t.q)),buyer_is_maker:Boolean(t.m),event_time:new Date(Number(t.T)).toISOString(),raw:t}));
  let inserted=0;
  for(let i=0;i<rows.length;i+=250){
   const {data,error}=await ctx.supabaseAdmin.from("order_flow_trades").upsert(rows.slice(i,i+250),{onConflict:"venue,market_type,symbol,venue_trade_id",ignoreDuplicates:true}).select("id");
   if(error)throw error;inserted+=(data??[]).length;
  }
  const {data:snapshot,error:snapshotError}=await ctx.supabaseAdmin.from("order_book_snapshots").insert({venue:"binance",market_type:marketType,symbol,sequence_id:depth.lastUpdateId??null,event_time:new Date().toISOString(),bids:depth.bids,asks:depth.asks}).select("id").single();
  if(snapshotError)throw snapshotError;
  const completed=new Date().toISOString();
  await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"healthy",trades_received:rows.length,trades_inserted:inserted,snapshot_id:snapshot.id,completed_at:completed}).eq("id",runId);
  await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"order_flow_sync",details:{venue:"binance",market_type:marketType,symbol,trades_received:rows.length,trades_inserted:inserted,bid_levels:depth.bids.length,ask_levels:depth.asks.length,completed_at:completed}});
  return reply({venue:"Binance",market_type:marketType,symbol,trades_received:rows.length,trades_inserted:inserted,status:"healthy",note:"Buyer-maker flag is an aggressor-side proxy. One REST book snapshot is not a historical depth stream. Perpetual data is Binance USD-M Futures only, not a consolidated crypto market."});
 }catch(error){
  const message=error instanceof Error?error.message:"Order-flow sync failed.";
  if(runId)await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"offline",error_summary:message.slice(0,1000),completed_at:new Date().toISOString()}).eq("id",runId);
  console.error("Order-flow sync failed",error);return reply({error:"Order-flow ingestion failed.",detail:message},502);
 }
}));
