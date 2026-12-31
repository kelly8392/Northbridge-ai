import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function sha256(value:string){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const token=req.headers.get("x-northbridge-session")??"",deviceId=req.headers.get("x-northbridge-device")??"";
  if(token.length<32||deviceId.length<16||deviceId.length>200)return reply({error:"A valid Northbridge device activation is required."},401);
  const [tokenHash,deviceHash]=await Promise.all([sha256(token),sha256(deviceId)]);
  const {data:session,error}=await ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(scope,status,expires_at))").eq("token_hash",tokenHash).maybeSingle();
  if(error)throw error;
  const device=Array.isArray(session?.device)?session.device[0]:session?.device,license=Array.isArray(device?.license)?device.license[0]:device?.license;
  if(!session||session.revoked_at||Date.parse(session.expires_at)<=Date.now()||!device||device.revoked_at||device.device_hash!==deviceHash||!license||license.status!=="active"||(license.expires_at&&Date.parse(license.expires_at)<=Date.now()))return reply({error:"Your device session or licence is no longer active."},401);
  if(license.scope!=="full_ecosystem"&&license.scope!=="education")return reply({error:"Your licence does not include Education progress."},403);
  const body=await req.json(),lessonId=body.lesson_id,status=body.status,seconds=body.progress_seconds===undefined?0:Number(body.progress_seconds);
  if(typeof lessonId!=="string"||!["in_progress","completed"].includes(status)||!Number.isInteger(seconds)||seconds<0||seconds>864000)return reply({error:"A lesson ID, valid status and progress duration are required."},400);
  const {data:lesson,error:lessonError}=await ctx.supabaseAdmin.from("education_content").select("id,course_id,is_published,content_type").eq("id",lessonId).maybeSingle();
  if(lessonError)throw lessonError;if(!lesson||!lesson.is_published||lesson.content_type==="course")return reply({error:"Only published lessons can receive progress updates."},404);
  if(lesson.course_id){
   const {data:course,error:courseError}=await ctx.supabaseAdmin.from("education_content").select("id,is_published").eq("id",lesson.course_id).maybeSingle();
   if(courseError)throw courseError;if(!course?.is_published)return reply({error:"This lesson's course is not published."},404);
  }
  const now=new Date().toISOString();
  const {data:progress,error:progressError}=await ctx.supabaseAdmin.from("education_progress").upsert({lesson_id:lessonId,device_id:device.id,status,progress_seconds:seconds,completed_at:status==="completed"?now:null,updated_at:now},{onConflict:"lesson_id,device_id"}).select("lesson_id,status,progress_seconds,completed_at").single();
  if(progressError)throw progressError;
  await ctx.supabaseAdmin.from("audit_events").insert({event_type:"education_progress_updated",details:{device_id:device.id,lesson_id:lessonId,status,progress_seconds:seconds}});
  return reply({progress});
 }catch(error){console.error("Education progress error",error);return reply({error:"Education progress could not be saved."},500);}
}));
