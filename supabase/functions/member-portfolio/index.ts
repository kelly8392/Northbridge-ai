import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("");}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
 const token=req.headers.get("x-northbridge-session")??"",device=req.headers.get("x-northbridge-device")??"";if(token.length<32||device.length<16||device.length>200)return reply({error:"A valid member activation is required."},401);
 const [th,dh]=await Promise.all([hash(token),hash(device)]);
 const {data:session,error}=await ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(id,status,expires_at))").eq("token_hash",th).maybeSingle();if(error)throw error;
 const d=Array.isArray(session?.device)?session.device[0]:session?.device,l=Array.isArray(d?.license)?d.license[0]:d?.license;
 if(!session||session.revoked_at||Date.parse(session.expires_at)<=Date.now()||!d||d.revoked_at||d.device_hash!==dh||!l||l.status!=="active"||(l.expires_at&&Date.parse(l.expires_at)<=Date.now()))return reply({error:"Your member activation is invalid or expired."},401);
 const b=await req.json().catch(()=>({}));
 if(b.action==="save"){
 const capital=Number(b.starting_capital),currency=String(b.currency??"USD"),allowed=["Gold","Forex","Crypto","Stocks","Cash"];
 if(!Number.isFinite(capital)||capital<=0||capital>1e16)return reply({error:"Starting capital must be a positive valid amount."},400);
 if(!["USD","NGN","EUR","GBP"].includes(currency))return reply({error:"Unsupported portfolio currency."},400);
 if(!Array.isArray(b.allocations)||b.allocations.length>5)return reply({error:"Invalid asset allocation list."},400);
 const seen=new Set<string>();let total=0;for(const x of b.allocations){if(!x||!allowed.includes(x.asset)||seen.has(x.asset))return reply({error:"Invalid or repeated asset."},400);const p=Number(x.percentage);if(!Number.isFinite(p)||p<=0||p>100)return reply({error:"Allocation must be between 0 and 100%."},400);seen.add(x.asset);total+=p;}
 if(total>100.000001)return reply({error:"Total allocation cannot exceed 100%."},400);
 const {data:portfolio,error:up}=await ctx.supabaseAdmin.from("member_portfolios").upsert({license_id:l.id,starting_capital:capital,currency,allocations:b.allocations,updated_at:new Date().toISOString()},{onConflict:"license_id"}).select("*").single();if(up)throw up;
 await ctx.supabaseAdmin.from("audit_events").insert({license_id:l.id,event_type:"member_portfolio_updated",details:{currency,allocation_total:total}});return reply({portfolio});
 }
 const {data:portfolio,error:pe}=await ctx.supabaseAdmin.from("member_portfolios").select("id,starting_capital,currency,allocations,created_at,updated_at").eq("license_id",l.id).maybeSingle();if(pe)throw pe;return reply({portfolio});
 }catch(e){console.error("member portfolio error",e);return reply({error:e instanceof Error?e.message:"Portfolio service failed."},500);}
}));