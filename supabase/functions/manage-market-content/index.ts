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
   if(typeof b.symbol!=="string"||!b.symbol.trim()||!allowed.includes(b.direction)||!states.includes(b.status)||typeof b.timeframe!=="string"||!b.timeframe.trim())
    return Response.json({error:"Symbol, direction, timeframe and valid status are required."},{status:400});
   const numeric=(value:any)=>value===null||value===undefined||value===""?null:Number(value);
   const entryMin=numeric(b.entry_min),entryMax=numeric(b.entry_max),stopLoss=numeric(b.stop_loss),tp1=numeric(b.take_profit_1),tp2=numeric(b.take_profit_2);
   if([entryMin,entryMax,stopLoss,tp1,tp2].some(v=>v!==null&&(!Number.isFinite(v)||v<=0)))
    return Response.json({error:"All supplied price levels must be positive finite numbers."},{status:400});
   if(entryMin!==null&&entryMax!==null&&entryMin>entryMax)return Response.json({error:"Entry minimum cannot exceed entry maximum."},{status:400});
   let calculatedRR:number|null=null;
   if(b.status==="active"){
    if(!["buy","sell"].includes(b.direction)||entryMin===null||entryMax===null||stopLoss===null||tp1===null)
     return Response.json({error:"An active signal requires BUY/SELL, a complete entry zone, stop-loss and TP1."},{status:400});
    let risk=0,reward=0;
    if(b.direction==="buy"){
     if(stopLoss>=entryMin||tp1<=entryMax||(tp2!==null&&tp2<=tp1))return Response.json({error:"BUY levels must have SL below the entry zone, TP1 above it and TP2 above TP1."},{status:400});
     risk=entryMax-stopLoss;reward=tp1-entryMax;
    }else{
     if(stopLoss<=entryMax||tp1>=entryMin||(tp2!==null&&tp2>=tp1))return Response.json({error:"SELL levels must have SL above the entry zone, TP1 below it and TP2 below TP1."},{status:400});
     risk=stopLoss-entryMin;reward=entryMin-tp1;
    }
    calculatedRR=reward/risk;
    if(!Number.isFinite(calculatedRR)||calculatedRR<2)return Response.json({error:"Conservative TP1 risk/reward must be at least 1:2."},{status:400});
    if(b.valid_until&&(!Number.isFinite(Date.parse(b.valid_until))||Date.parse(b.valid_until)<=Date.now()))return Response.json({error:"An active signal must have a future validity time."},{status:400});
   }
   let existing:any=null;
   if(b.id){
    const {data,error}=await ctx.supabaseAdmin.from("market_signals").select("id,status,published_at").eq("id",b.id).maybeSingle();
    if(error)throw error;if(!data)return Response.json({error:"Signal not found."},{status:404});existing=data;
    const transitions:Record<string,string[]>={draft:["active","cancelled"],active:["triggered","completed","invalidated","cancelled"],triggered:["completed","invalidated","cancelled"],completed:[],invalidated:[],cancelled:[]};
    if(existing.status!==b.status&&!(transitions[existing.status]??[]).includes(b.status))
      return Response.json({error:"Invalid signal lifecycle transition: "+existing.status+" → "+b.status+"."},{status:409});
   }
   let researchRecordId:string|null=null;
   if(b.research_record_id!==undefined&&b.research_record_id!==null&&b.research_record_id!==""){
    if(typeof b.research_record_id!=="string")return Response.json({error:"Research record reference must be a valid ID."},{status:400});
    const {data:research,error:researchError}=await ctx.supabaseAdmin.from("research_records")
     .select("id,domain,status,symbol,expires_at").eq("id",b.research_record_id).maybeSingle();
    if(researchError)throw researchError;
    if(!research||research.status!=="published"||(research.expires_at&&new Date(research.expires_at).getTime()<=Date.now()))return Response.json({error:"Only current, published Research records can be attached to a signal."},{status:400});
    if(!["technical","quantitative","strategy","risk","order_flow"].includes(research.domain))return Response.json({error:"This Research domain cannot be attached to a trade signal."},{status:400});
    if(research.symbol&&research.symbol!==b.symbol.trim().toUpperCase())return Response.json({error:"The Research record instrument does not match the signal instrument."},{status:400});
    researchRecordId=research.id;
   }
   const row={symbol:b.symbol.trim().toUpperCase().slice(0,30),research_record_id:researchRecordId,direction:b.direction,timeframe:b.timeframe.slice(0,12),
    entry_min:entryMin,entry_max:entryMax,stop_loss:stopLoss,take_profit_1:tp1,take_profit_2:tp2,
    risk_reward:calculatedRR,rationale:typeof b.rationale==="string"?b.rationale.slice(0,5000):null,
    methodology:typeof b.methodology==="string"?b.methodology.slice(0,120):"Northbridge",status:b.status,
    valid_until:b.valid_until??null,published_at:b.status==="active"?(existing?.published_at??new Date().toISOString()):(existing?.published_at??null)};
   const q=b.id?ctx.supabaseAdmin.from("market_signals").update(row).eq("id",b.id):ctx.supabaseAdmin.from("market_signals").insert(row);
   const {data,error}=await q.select("*").single();if(error)throw error;
   await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"market_signal_saved",details:{signal_id:data.id,previous_status:existing?.status??null,status:data.status,calculated_risk_reward:calculatedRR}});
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
 }catch(e){const code=typeof e==="object"&&e!==null&&"code" in e?String((e as any).code):"unknown";console.error("market content management error",code,e);return Response.json({error:"Could not save market content. Reference code: "+code+"."},{status:500})}
}));