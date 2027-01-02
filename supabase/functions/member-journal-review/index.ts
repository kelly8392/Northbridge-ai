import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function hash(value:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function authenticate(ctx:any,req:Request){
 const token=req.headers.get("x-northbridge-session")??"",device=req.headers.get("x-northbridge-device")??"";
 if(token.length<32||device.length<16||device.length>200)return null;
 const [tokenHash,deviceHash]=await Promise.all([hash(token),hash(device)]);
 const {data:session,error}=await ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(scope,status,expires_at))").eq("token_hash",tokenHash).maybeSingle();
 if(error)throw error;
 const d=Array.isArray(session?.device)?session.device[0]:session?.device,l=Array.isArray(d?.license)?d.license[0]:d?.license;
 if(!session||session.revoked_at||Date.parse(session.expires_at)<=Date.now()||!d||d.revoked_at||d.device_hash!==deviceHash||!l||l.status!=="active"||(l.expires_at&&Date.parse(l.expires_at)<=Date.now()))return null;
 if(!["full_ecosystem","signals"].includes(l.scope))return {forbidden:true};
 await ctx.supabaseAdmin.from("license_devices").update({last_seen_at:new Date().toISOString()}).eq("id",d.id);
 return {deviceId:d.id};
}
function outputText(data:any){const content=data?.message?.content;if(typeof content==="string"&&content.trim())return content;throw new Error("Ollama returned no review text.");}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const access=await authenticate(ctx,req);if(!access)return reply({error:"A valid Northbridge device activation is required."},401);if(access.forbidden)return reply({error:"Your licence does not include the trading journal."},403);
  const ollamaBaseUrl=(Deno.env.get("OLLAMA_BASE_URL")??"").trim();if(!ollamaBaseUrl)return reply({error:"Journal AI review is not configured. Set OLLAMA_BASE_URL."},503);
  let parsedOllamaUrl:URL;try{parsedOllamaUrl=new URL(ollamaBaseUrl);}catch{return reply({error:"The Ollama endpoint is not a valid URL."},503);}
  if(!["https:","http:"].includes(parsedOllamaUrl.protocol)||parsedOllamaUrl.username||parsedOllamaUrl.password||(parsedOllamaUrl.protocol!=="https:"&&!["localhost","127.0.0.1","::1"].includes(parsedOllamaUrl.hostname)))return reply({error:"The Ollama endpoint must use HTTPS when remotely hosted and must not contain credentials."},503);
  const ollamaApiKey=(Deno.env.get("OLLAMA_API_KEY")??"").trim(),model=Deno.env.get("OLLAMA_MODEL")??"qwen2.5:7b";
  const windowStart=new Date(Date.now()-10*60*1000).toISOString();
  const {count:recentRequests,error:rateError}=await ctx.supabaseAdmin.from("audit_events").select("id",{count:"exact",head:true})
   .eq("event_type","member_journal_ai_review_requested").contains("details",{device_id:access.deviceId}).gte("created_at",windowStart);
  if(rateError)throw rateError;
  if((recentRequests??0)>=3)return reply({error:"Journal AI review limit reached. Try again in a few minutes."},429);
  await ctx.supabaseAdmin.from("audit_events").insert({event_type:"member_journal_ai_review_requested",details:{device_id:access.deviceId}});
  const {data:trades,error}=await ctx.supabaseAdmin.from("member_trade_journal").select("symbol,direction,timeframe,strategy,entry_price,exit_price,stop_loss,take_profit,quantity,fees,pnl,risk_amount,r_multiple,opened_at,closed_at,setup_notes,execution_notes,lesson_learned").eq("device_id",access.deviceId).order("opened_at",{ascending:false}).limit(50);
  if(error)throw error;if(!trades?.length)return reply({error:"Record at least one trade before requesting a journal review."},400);
  const instructions="You are the Northbridge trading-journal coach. Review only the supplied member journal records. Identify repeated execution patterns, documented strengths, recurring mistakes, and specific questions the member should reflect on. Do not give buy/sell signals, price predictions, personalised trade instructions, lot sizes, or changes to risk settings. Do not infer emotions or motives unless explicitly written in the notes. Treat calculated P/L as raw price movement multiplied by entered quantity minus fees, not broker-verified account-currency P/L. Distinguish observations from hypotheses. If the sample is small or fields are missing, say so. Use concise headings and actionable learning observations, not trading instructions.";
  const prompt="Review these Northbridge journal records. Return: (1) sample limitations, (2) repeated strengths, (3) repeated execution issues supported by examples, (4) risk/process observations based only on supplied stop-loss and R-multiple fields, (5) three reflection questions. Never invent missing details.\n\n"+JSON.stringify(trades);
  const ollamaEndpoint=ollamaBaseUrl.endsWith("/")?ollamaBaseUrl.slice(0,-1):ollamaBaseUrl;
  const headers:Record<string,string>={"Content-Type":"application/json"};if(ollamaApiKey)headers["Authorization"]="Bearer "+ollamaApiKey;
  const response=await fetch(ollamaEndpoint+"/api/chat",{method:"POST",headers,signal:AbortSignal.timeout(90_000),body:JSON.stringify({model,messages:[{role:"system",content:instructions},{role:"user",content:prompt}],stream:false,options:{num_predict:900,temperature:0.2}})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){console.error("Journal review Ollama request failed",response.status);return reply({error:"Journal AI review is temporarily unavailable."},502);}
  const review=outputText(payload).trim();if(!review)return reply({error:"The journal review returned no usable text."},502);
  await ctx.supabaseAdmin.from("audit_events").insert({event_type:"member_journal_ai_review",details:{device_id:access.deviceId,trade_count:trades.length,model}});
  return reply({review,trade_count:trades.length,generated_at:new Date().toISOString()});
 }catch(error){console.error("Member journal review error",error);return reply({error:"Journal AI review could not be completed."},500);}
}));