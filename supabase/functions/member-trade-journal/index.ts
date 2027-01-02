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
const finite=(v:unknown)=>typeof v==="number"&&Number.isFinite(v);
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(!["GET","POST"].includes(req.method))return reply({error:"Method not allowed."},405);
 try{
  const access=await authDevice(ctx,req);
  if(!access)return reply({error:"A valid Northbridge device activation is required."},401);
  if(access.forbidden)return reply({error:"Your licence does not include the trading journal."},403);
  if(req.method==="GET"){
   const {data:trades,error}=await ctx.supabaseAdmin.from("member_trade_journal").select("id,symbol,direction,timeframe,strategy,entry_price,exit_price,stop_loss,take_profit,quantity,fees,pnl,risk_amount,r_multiple,opened_at,closed_at,setup_notes,execution_notes,lesson_learned,created_at,updated_at").eq("device_id",access.deviceId).order("opened_at",{ascending:false}).limit(300);
   if(error)throw error;
   const rows=trades??[],closed=rows.filter((x:any)=>x.exit_price!==null);
   const pnl=closed.reduce((n:number,x:any)=>n+Number(x.pnl??0),0),wins=closed.filter((x:any)=>Number(x.pnl)>0).length;
   return reply({trades:rows,summary:{total:rows.length,closed:closed.length,open:rows.length-closed.length,net_pnl:pnl,win_rate:closed.length?wins/closed.length*100:null,average_r:closed.length?closed.reduce((n:number,x:any)=>n+Number(x.r_multiple??0),0)/closed.length:null}});
  }
  const body=await req.json(),action=body.action;
  if(action==="create"){
   const symbol=String(body.symbol??"").trim().toUpperCase(),direction=String(body.direction??"").toLowerCase();
   const entry=Number(body.entry_price),quantity=Number(body.quantity),fees=body.fees===undefined?0:Number(body.fees);
   if(!/^[A-Z0-9._/-]{2,24}$/.test(symbol)||!["buy","sell"].includes(direction)||!finite(entry)||entry<=0||!finite(quantity)||quantity<=0||!finite(fees)||fees<0)return reply({error:"Enter a valid instrument, direction, entry price, quantity and non-negative fees."},400);
   const optional=(v:any)=>v===""||v===null||v===undefined?null:Number(v);
   const exit=optional(body.exit_price),sl=optional(body.stop_loss),tp=optional(body.take_profit);
   if([exit,sl,tp].some(v=>v!==null&&(!Number.isFinite(v)||v<=0)))return reply({error:"Exit, stop loss and target prices must be positive numbers."},400);
   const closedAt=body.closed_at||null;
   if((exit===null)!==(closedAt===null))return reply({error:"Add a closing time when an exit price is supplied."},400);
   const payload={device_id:access.deviceId,symbol,direction,entry_price:entry,quantity,fees,exit_price:exit,stop_loss:sl,take_profit:tp,closed_at:closedAt,opened_at:body.opened_at||new Date().toISOString(),timeframe:String(body.timeframe??"").slice(0,12),strategy:String(body.strategy??"").slice(0,100),setup_notes:String(body.setup_notes??"").slice(0,4000),execution_notes:String(body.execution_notes??"").slice(0,4000),lesson_learned:String(body.lesson_learned??"").slice(0,4000)};
   const {data:trade,error}=await ctx.supabaseAdmin.from("member_trade_journal").insert(payload).select("*").single();
   if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({event_type:"member_trade_journal_created",details:{device_id:access.deviceId,trade_id:trade.id,symbol,direction}});
   return reply({trade},201);
  }
  if(action==="close"){
   if(typeof body.trade_id!=="string")return reply({error:"Trade ID is required."},400);
   const exit=Number(body.exit_price);
   if(!Number.isFinite(exit)||exit<=0)return reply({error:"Enter a valid positive exit price."},400);
   const {data:trade,error}=await ctx.supabaseAdmin.from("member_trade_journal").update({exit_price:exit,closed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",body.trade_id).eq("device_id",access.deviceId).is("exit_price",null).select("*").maybeSingle();
   if(error)throw error;if(!trade)return reply({error:"Open trade not found. It may already be closed."},404);
   await ctx.supabaseAdmin.from("audit_events").insert({event_type:"member_trade_journal_closed",details:{device_id:access.deviceId,trade_id:trade.id,exit_price:exit}});
   return reply({trade});
  }
  if(action==="delete"){
   if(typeof body.trade_id!=="string")return reply({error:"Trade ID is required."},400);
   const {data:trade,error}=await ctx.supabaseAdmin.from("member_trade_journal").delete().eq("id",body.trade_id).eq("device_id",access.deviceId).select("id").maybeSingle();
   if(error)throw error;if(!trade)return reply({error:"Trade not found."},404);
   await ctx.supabaseAdmin.from("audit_events").insert({event_type:"member_trade_journal_deleted",details:{device_id:access.deviceId,trade_id:trade.id}});
   return reply({deleted:true});
  }
  return reply({error:"Unsupported journal action."},400);
 }catch(e){console.error("Member trade journal error",e);return reply({error:"The journal request could not be completed. Please retry."},500);}
}));