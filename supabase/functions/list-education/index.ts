import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-northbridge-session, x-northbridge-device","Access-Control-Allow-Methods":"GET, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function sha256(value:string){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function validateDevice(ctx:any,req:Request){
 const token=req.headers.get("x-northbridge-session")??"",deviceId=req.headers.get("x-northbridge-device")??"";
 if(token.length<32||deviceId.length<16||deviceId.length>200)return null;
 const [tokenHash,deviceHash]=await Promise.all([sha256(token),sha256(deviceId)]);
 const {data:session,error}=await ctx.supabaseAdmin.from("device_sessions").select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(id,scope,status,expires_at))").eq("token_hash",tokenHash).maybeSingle();
 if(error)throw error;
 const device=Array.isArray(session?.device)?session.device[0]:session?.device,license=Array.isArray(device?.license)?device.license[0]:device?.license;
 const valid=!!session&&!session.revoked_at&&new Date(session.expires_at).getTime()>Date.now()&&!!device&&!device.revoked_at&&device.device_hash===deviceHash&&!!license&&license.status==="active"&&(!license.expires_at||new Date(license.expires_at).getTime()>Date.now());
 if(!valid)return null;
 await ctx.supabaseAdmin.from("license_devices").update({last_seen_at:new Date().toISOString()}).eq("id",device.id);
 return {scope:license.scope as string,deviceId:device.id};
}
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return reply({error:"Method not allowed."},405);
 try{
  const access=await validateDevice(ctx,req);
  if(!access)return reply({error:"A valid Northbridge device activation is required."},401);
  if(access.scope!=="full_ecosystem"&&access.scope!=="education")return reply({error:"Your licence does not include the Education Centre."},403);
  const url=new URL(req.url),type=url.searchParams.get("type");
  const {data:courses,error:courseError}=await ctx.supabaseAdmin.from("education_content").select("id,title,description,learning_objectives,published_at")
   .eq("is_published",true).eq("department","education").eq("content_type","course").is("course_id",null).order("published_at",{ascending:false}).limit(100);
  if(courseError)throw courseError;
  const courseIds=(courses??[]).map((x:any)=>x.id);
  let lessons:any[]=[];
  if(courseIds.length){
   let query=ctx.supabaseAdmin.from("education_content").select("id,course_id,title,description,content_type,external_url,storage_path,lesson_order,duration_minutes,learning_objectives,published_at")
    .eq("is_published",true).in("course_id",courseIds).order("lesson_order",{ascending:true});
   if(type)query=query.eq("content_type",type);
   const {data,error}=await query;if(error)throw error;lessons=data??[];
  }
  let contentQuery=ctx.supabaseAdmin.from("education_content").select("id,title,description,content_type,external_url,storage_path,department,published_at,duration_minutes,learning_objectives")
   .eq("is_published",true).eq("department","education").is("course_id",null).neq("content_type","course").order("published_at",{ascending:false}).limit(100);
  if(type)contentQuery=contentQuery.eq("content_type",type);
  const {data:content,error:contentError}=await contentQuery;if(contentError)throw contentError;
  const lessonIds=lessons.map((x:any)=>x.id);let progressRows:any[]=[];
  if(lessonIds.length){
   const {data,error}=await ctx.supabaseAdmin.from("education_progress").select("lesson_id,status,progress_seconds,completed_at").eq("device_id",access.deviceId).in("lesson_id",lessonIds);
   if(error)throw error;progressRows=data??[];
  }
  const progress=new Map(progressRows.map((x:any)=>[x.lesson_id,x]));
  const grouped=(courses??[]).map((course:any)=>({...course,lessons:lessons.filter((lesson:any)=>lesson.course_id===course.id).map((lesson:any)=>({...lesson,progress:progress.get(lesson.id)??{status:"not_started",progress_seconds:0,completed_at:null}}))}));
  return reply({generated_at:new Date().toISOString(),courses:grouped,content:content??[]});
 }catch(error){console.error("Education library error",error);return reply({error:"Education library could not be loaded."},500);}
}));
