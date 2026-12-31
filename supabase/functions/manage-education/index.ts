import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const TYPES=["video","pdf","article","audio","image","course","quiz","assignment","announcement"];
const reply=(body:unknown,status=200)=>Response.json(body,{status});
Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const actor=ctx.userClaims?.id;if(!actor)return reply({error:"Authentication required."},401);
 const {data:admin,error:authError}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actor).maybeSingle();
 if(authError)return reply({error:"Admin verification failed."},500);if(!admin)return reply({error:"Owner-console access is not authorised."},403);
 try{
  const body=await req.json();
  if(body.action==="list"){
   const {data,error}=await ctx.supabaseAdmin.from("education_content").select("id,title,description,content_type,storage_path,external_url,department,is_published,published_at,course_id,lesson_order,duration_minutes,learning_objectives,created_at,updated_at").order("created_at",{ascending:false}).limit(300);
   if(error)throw error;return reply({content:data??[]});
  }
  if(body.action==="save"){
   if(typeof body.title!=="string"||!body.title.trim()||body.title.length>180||!TYPES.includes(body.content_type))return reply({error:"A title and valid content type are required."},400);
   const courseId=body.content_type==="course"?null:(typeof body.course_id==="string"&&body.course_id.trim()?body.course_id.trim():null);
   if(courseId){
    const {data:course,error}=await ctx.supabaseAdmin.from("education_content").select("id,content_type,department").eq("id",courseId).maybeSingle();
    if(error)throw error;if(!course||course.content_type!=="course"||course.department!=="education")return reply({error:"Lesson course reference is invalid."},400);
   }
   const lessonOrder=Number.isInteger(body.lesson_order)?body.lesson_order:0;
   const duration=body.duration_minutes===null||body.duration_minutes===undefined||body.duration_minutes===""?null:Number(body.duration_minutes);
   const objectives=Array.isArray(body.learning_objectives)?body.learning_objectives.filter((x:unknown)=>typeof x==="string"&&x.trim()).slice(0,20):[];
   if(lessonOrder<0||lessonOrder>10000||duration!==null&&(!Number.isInteger(duration)||duration<0||duration>10000))return reply({error:"Lesson order or duration is outside the allowed range."},400);
   const payload={title:body.title.trim(),description:typeof body.description==="string"?body.description.slice(0,4000):null,
    content_type:body.content_type,storage_path:typeof body.storage_path==="string"?body.storage_path:null,
    external_url:typeof body.external_url==="string"?body.external_url:null,department:"education",course_id:courseId,
    lesson_order:lessonOrder,duration_minutes:duration,learning_objectives:objectives,
    is_published:body.is_published===true,published_at:body.is_published===true?new Date().toISOString():null,
    updated_at:new Date().toISOString(),created_by:actor};
   if(body.id){
    const {data,error}=await ctx.supabaseAdmin.from("education_content").update(payload).eq("id",body.id).select("*").single();
    if(error)throw error;
    await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"education_content_updated",details:{content_id:data.id,is_published:data.is_published,course_id:data.course_id}});
    return reply({item:data});
   }
   const {data,error}=await ctx.supabaseAdmin.from("education_content").insert(payload).select("*").single();
   if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"education_content_created",details:{content_id:data.id,is_published:data.is_published,course_id:data.course_id}});
   return reply({item:data});
  }
  if(body.action==="delete"){
   if(typeof body.id!=="string")return reply({error:"Content ID is required."},400);
   const {error}=await ctx.supabaseAdmin.from("education_content").delete().eq("id",body.id);if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"education_content_deleted",details:{content_id:body.id}});
   return reply({deleted:true});
  }
  return reply({error:"Unsupported action."},400);
 }catch(error){console.error("Education management error",error);return reply({error:"Education content operation failed."},500);}
}));
