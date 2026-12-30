import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
 if(req.method!=="POST")return Response.json({error:"Method not allowed"},{status:405});
 const actor=ctx.userClaims?.id;if(!actor)return Response.json({error:"Authentication required."},{status:401});
 const {data:admin,error:ae}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actor).maybeSingle();
 if(ae)return Response.json({error:"Admin verification failed."},{status:500});
 if(!admin)return Response.json({error:"Owner-console access is not authorised."},{status:403});
 try{
  const b=await req.json();
  if(b.action==="signal"){
   const allowed=["buy","sell","neutral"],states=["draft","active","triggered","completed","invalidated","cancelled"];
   if(typeof b.symbol!=="string"||!b.symbol.trim()||!allowed.includes(b.direction)||!states.includes(b.status)||typeof b.timeframe!=="string")
    return Response.json({error:"Symbol, direction, timeframe and valid status are required."},{status:400});
   let researchRecordId:string|null=null;
   if(b.research_record_id!==undefined&&b.research_record_id!==null&&b.research_record_id!==""){
    if(typeof b.research_record_id!=="string")return Response.json({error:"Research record reference must be a valid ID."},{status:400});
    const {data:research,error:researchError}=await ctx.supabaseAdmin.from("research_records")
     .select("id,domain,status,symbol,expires_at").eq("id",b.research_record_id).maybeSingle();
    if(researchError)throw researchError;
    if(!research||research.status!=="published"||(research.expires_at&&new Date(research.expires_at).getTime()<=Date.now()))return Response.json({error:"Only current, published Research records can be attached to a signal."},{status:400});
    if(!["technical","quantitative","strategy","risk"].includes(research.domain))return Response.json({error:"This Research domain cannot be attached to a trade signal."},{status:400});
    if(research.symbol&&research.symbol!==b.symbol.trim().toUpperCase())return Response.json({error:"The Research record instrument does not match the signal instrument."},{status:400});
    researchRecordId=research.id;
   }
   const row={symbol:b.symbol.trim().toUpperCase().slice(0,30),research_record_id:researchRecordId,direction:b.direction,timeframe:b.timeframe.slice(0,12),
    entry_min:b.entry_min??null,entry_max:b.entry_max??null,stop_loss:b.stop_loss??null,take_profit_1:b.take_profit_1??null,take_profit_2:b.take_profit_2??null,
    risk_reward:b.risk_reward??null,rationale:typeof b.rationale==="string"?b.rationale.slice(0,5000):null,
    methodology:typeof b.methodology==="string"?b.methodology.slice(0,120):"Northbridge",status:b.status,
    valid_until:b.valid_until??null,published_at:b.status==="active"?new Date().toISOString():null};
   const q=b.id?ctx.supabaseAdmin.from("market_signals").update(row).eq("id",b.id):ctx.supabaseAdmin.from("market_signals").insert(row);
   const {data,error}=await q.select("*").single();if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"market_signal_saved",details:{signal_id:data.id,status:data.status}});
   return Response.json({item:data});
  }
  if(b.action==="news"){
   if(typeof b.headline!=="string"||!b.headline.trim())return Response.json({error:"A news headline is required."},{status:400});
   const row={headline:b.headline.trim().slice(0,300),summary:typeof b.summary==="string"?b.summary.slice(0,5000):null,
    source_name:typeof b.source_name==="string"?b.source_name.slice(0,120):null,source_url:typeof b.source_url==="string"?b.source_url.slice(0,2000):null,
    region:typeof b.region==="string"?b.region.slice(0,80):null,asset_tags:Array.isArray(b.asset_tags)?b.asset_tags.filter((x:unknown)=>typeof x==="string").slice(0,30):[],
    impact:["low","medium","high"].includes(b.impact)?b.impact:null,published_at:b.publish===true?new Date().toISOString():null};
   const q=b.id?ctx.supabaseAdmin.from("market_news").update(row).eq("id",b.id):ctx.supabaseAdmin.from("market_news").insert(row);
   const {data,error}=await q.select("*").single();if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"market_news_saved",details:{news_id:data.id,published:!!data.published_at}});
   return Response.json({item:data});
  }
  return Response.json({error:"Unsupported action."},{status:400});
 }catch(e){console.error("market content management error",e);return Response.json({error:"Could not save market content."},{status:500})}
}));