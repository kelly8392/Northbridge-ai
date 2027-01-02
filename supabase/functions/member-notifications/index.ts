import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device, x-northbridge-cron-secret","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const sha256=async(value:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("");};
async function validate(ctx:any,req:Request){
 const token=req.headers.get("x-northbridge-session")??"",deviceId=req.headers.get("x-northbridge-device")??"";
 if(token.length<32||deviceId.length<16||deviceId.length>200)return null;
 const [{data:session,error},{deviceHash}]=await Promise.all([
  ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,license_id,device_hash,revoked_at,license:licenses!inner(id,scope,status,expires_at))").eq("token_hash",await sha256(token)).maybeSingle(),
  Promise.resolve({deviceHash:await sha256(deviceId)})
 ]);
 if(error)throw error;
 const device=Array.isArray(session?.device)?session.device[0]:session?.device;
 const license=Array.isArray(device?.license)?device.license[0]:device?.license;
 if(!session||session.revoked_at||Date.parse(session.expires_at)<=Date.now()||!device||device.revoked_at||device.device_hash!==deviceHash||!license||license.status!=="active"||(license.expires_at&&Date.parse(license.expires_at)<=Date.now()))return null;
 return {licenseId:license.id,deviceId:device.id,scope:String(license.scope)};
}
async function dispatch(ctx:any,req:Request){
 const token=req.headers.get("x-northbridge-cron-secret")??"";
 if(token.length<40||token.length>200)return reply({error:"Dispatch authentication failed."},401);
 const {data:secret,error}=await ctx.supabaseAdmin.from("cron_job_secrets").select("secret_hash").eq("job_name","scheduled-ingestion").maybeSingle();
 if(error)throw error;
 if(!secret||secret.secret_hash!==await sha256(token))return reply({error:"Dispatch authentication failed."},401);
 const {data:pending,error:pendingError}=await ctx.supabaseAdmin.from("member_notifications").select("id,license_id,notification_type,title,body,data,push_attempts").is("push_sent_at",null).lt("push_attempts",8).order("created_at").limit(100);
 if(pendingError)throw pendingError;
 let sent=0,skipped=0,failed=0;
 for(const n of pending??[]){
  const {data:pref}=await ctx.supabaseAdmin.from("member_notification_preferences").select("push_enabled,news_enabled,signals_enabled,account_enabled").eq("license_id",n.license_id).maybeSingle();
  if(!pref?.push_enabled){skipped++;continue;}
  if(n.notification_type==="market_news"&&!pref.news_enabled||n.notification_type==="signal"&&!pref.signals_enabled||n.notification_type==="account"&&!pref.account_enabled){skipped++;continue;}
  const {data:devices,error:deviceError}=await ctx.supabaseAdmin.from("license_devices").select("id,member_push_tokens(expo_push_token,enabled)").eq("license_id",n.license_id).is("revoked_at",null);
  if(deviceError)throw deviceError;
  const tokens=(devices??[]).flatMap((d:any)=>d.member_push_tokens??[]).filter((x:any)=>x.enabled&&/^(Expo|Exponent)PushToken\[[^\]]+\]$/.test(x.expo_push_token)).map((x:any)=>x.expo_push_token);
  if(!tokens.length){await ctx.supabaseAdmin.from("member_notifications").update({push_attempts:n.push_attempts+1,push_error:"No registered push device."}).eq("id",n.id);skipped++;continue;}
  const messages=tokens.map((to:string)=>({to,sound:"default",title:n.title,body:n.body,data:{...n.data,notification_id:n.id},priority:"high",channelId:"northbridge-alerts"}));
  try{
   const response=await fetch("https://exp.host/--/api/v2/push/send",{method:"POST",headers:{"Accept":"application/json","Content-Type":"application/json","Accept-Encoding":"gzip, deflate"},body:JSON.stringify(messages),signal:AbortSignal.timeout(15000)});
   const payload=await response.json();
   if(!response.ok||payload?.data?.some((x:any)=>x.status==="error"))throw new Error("Expo push delivery was rejected.");
   await ctx.supabaseAdmin.from("member_notifications").update({push_sent_at:new Date().toISOString(),push_attempts:n.push_attempts+1,push_error:null}).eq("id",n.id);sent++;
  }catch(e){await ctx.supabaseAdmin.from("member_notifications").update({push_attempts:n.push_attempts+1,push_error:(e instanceof Error?e.message:"Push failed").slice(0,500)}).eq("id",n.id);failed++;}
 }
 return reply({status:failed?"degraded":"ok",checked:(pending??[]).length,sent,skipped,failed});
}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method==="POST"&&req.headers.has("x-northbridge-cron-secret"))return dispatch(ctx,req);
 try{
  const access=await validate(ctx,req);if(!access)return reply({error:"A valid Northbridge device activation is required."},401);
  if(req.method==="GET"){
   const [{data:items,error},{data:preferences,prefError}]=await Promise.all([
    ctx.supabaseAdmin.from("member_notifications").select("id,notification_type,title,body,data,created_at,read_at").eq("license_id",access.licenseId).order("created_at",{ascending:false}).limit(100),
    ctx.supabaseAdmin.from("member_notification_preferences").select("in_app_enabled,push_enabled,news_enabled,signals_enabled,account_enabled").eq("license_id",access.licenseId).maybeSingle()
   ]);
   if(error)throw error;
   const rows=items??[];
   return reply({notifications:rows,unread_count:rows.filter((x:any)=>!x.read_at).length,preferences:preferences??{in_app_enabled:true,push_enabled:false,news_enabled:true,signals_enabled:true,account_enabled:true}});
  }
  if(req.method!=="POST")return reply({error:"Method not allowed."},405);
  const body=await req.json(),action=String(body.action??"");
  if(action==="register_push"){
   const pushToken=typeof body.expo_push_token==="string"?body.expo_push_token:"";
   if(!/^(Expo|Exponent)PushToken\[[^\]]+\]$/.test(pushToken))return reply({error:"A valid Expo push token is required."},400);
   const {error}=await ctx.supabaseAdmin.from("member_push_tokens").upsert({license_device_id:access.deviceId,expo_push_token:pushToken,enabled:true,updated_at:new Date().toISOString()},{onConflict:"license_device_id"});
   if(error)throw error;
   return reply({registered:true});
  }
  if(action==="disable_push"){
   const {error}=await ctx.supabaseAdmin.from("member_push_tokens").update({enabled:false,updated_at:new Date().toISOString()}).eq("license_device_id",access.deviceId);
   if(error)throw error;return reply({push_enabled:false});
  }
  if(action==="preferences"){
   const allowed=["in_app_enabled","push_enabled","news_enabled","signals_enabled","account_enabled"];
   const patch:Record<string,boolean>={updated_at:new Date().toISOString()} as any;
   for(const key of allowed)if(typeof body[key]==="boolean")patch[key]=body[key];
   const {error}=await ctx.supabaseAdmin.from("member_notification_preferences").upsert({license_id:access.licenseId,...patch},{onConflict:"license_id"});
   if(error)throw error;return reply({saved:true});
  }
  if(action==="mark_read"){
   const id=typeof body.id==="string"?body.id:"";if(!id)return reply({error:"Notification ID is required."},400);
   const {error}=await ctx.supabaseAdmin.from("member_notifications").update({read_at:new Date().toISOString()}).eq("id",id).eq("license_id",access.licenseId);
   if(error)throw error;return reply({marked_read:true});
  }
  if(action==="mark_all_read"){
   const {error}=await ctx.supabaseAdmin.from("member_notifications").update({read_at:new Date().toISOString()}).eq("license_id",access.licenseId).is("read_at",null);
   if(error)throw error;return reply({marked_read:true});
  }
  return reply({error:"Unsupported notification action."},400);
 }catch(error){console.error("member notifications error",error);return reply({error:"Notifications could not be processed."},500);}
}));
