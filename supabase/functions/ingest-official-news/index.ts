import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
import { syncOfficialNews } from "../_shared/official-news.ts";
import { syncBlsEconomicCalendar } from "../_shared/economic-calendar.ts";

const corsHeaders={
 "Access-Control-Allow-Origin":"*",
 "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS"
};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});

Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const actorUserId=ctx.userClaims?.id;
 if(!actorUserId)return reply({error:"Authentication required."},401);
 const {data:owner,error:ownerError}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actorUserId).maybeSingle();
 if(ownerError)throw ownerError;
 if(!owner)return reply({error:"Owner access required."},403);
 try{
  const [newsResult,calendarResult]=await Promise.all([syncOfficialNews(ctx,actorUserId),syncBlsEconomicCalendar(ctx)]);
  const status=newsResult.status==="healthy"&&calendarResult.status==="healthy"?"healthy":newsResult.status==="offline"&&calendarResult.status==="offline"?"offline":"degraded";
  return reply({...newsResult,status,economic_calendar:calendarResult},status==="offline"?502:200);
 }catch(error){
  console.error("official news sync failed",error);
  return reply({error:error instanceof Error?error.message:"Official news ingestion failed."},500);
 }
}));
