import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function sha256(value:string){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
function parseSeenDate(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
 if(!m)return null;
 const iso=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
 return Number.isFinite(Date.parse(iso))?new Date(iso).toISOString():null;
}
const combinedNewsQuery='(inflation OR "interest rate" OR "central bank" OR "Federal Reserve" OR ECB OR "Bank of England" OR GDP OR employment OR gold OR XAUUSD OR forex OR currency OR "US dollar" OR "exchange rate" OR bitcoin OR cryptocurrency OR BTC OR Ethereum OR "crypto exchange")';
function inferNewsTags(article:any):string[]{
 const text=(String(article?.title??"")+" "+String(article?.domain??"")).toLowerCase();
 const tags:string[]=[];
 if(/inflation|interest rate|central bank|federal reserve|\bfed\b|\becb\b|bank of england|gdp|employment|cpi|jobs report/.test(text))tags.push("macro","central_banks","economic_data");
 if(/gold|xauusd|bullion/.test(text))tags.push("gold");
 if(/forex|currency|currencies|us dollar|exchange rate|\busd\b/.test(text))tags.push("forex","currencies");
 if(/bitcoin|\bbtc\b|ethereum|\beth\b|crypto|cryptocurrency|blockchain/.test(text))tags.push("crypto");
 return Array.from(new Set(tags.length?tags:["global"]));
}
Deno.serve(withSupabase({auth:"user"},async(req,ctx)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const actor=ctx.userClaims?.id;if(!actor)return reply({error:"Authentication required."},401);
 let runId:string|null=null;
 try{
  const {data:owner,error:ownerError}=await ctx.supabaseAdmin.from("owner_admins").select("user_id").eq("user_id",actor).maybeSingle();
  if(ownerError)throw ownerError;if(!owner)return reply({error:"Owner-console access is not authorised."},403);
  const {data:run,error:runError}=await ctx.supabaseAdmin.from("market_news_ingestion_runs").insert({provider_key:"gdelt-doc-2",status:"offline"}).select("id").single();
  if(runError)throw runError;runId=run.id;
  const failed:{reason:string}[]=[];
  const all:{article:any;tags:string[]}[]=[];
  try{
   const url=new URL("https://api.gdeltproject.org/api/v2/doc/doc");
   url.searchParams.set("query",combinedNewsQuery);url.searchParams.set("mode","ArtList");url.searchParams.set("format","json");
   url.searchParams.set("maxrecords","250");url.searchParams.set("timespan","1day");url.searchParams.set("sort","DateDesc");
   const response=await fetch(url.toString(),{headers:{Accept:"application/json","User-Agent":"NorthbridgeResearch/1.0"}});
   if(!response.ok)throw new Error("GDELT HTTP "+response.status);
   const raw=await response.text();let payload:any;
   try{payload=JSON.parse(raw);}catch{
    const repaired=raw.replace(/\\(?!["\\/bfnrtu])/g,"\\\\").replace(/\\u(?![0-9a-fA-F]{4})/g,"\\\\u");
    payload=JSON.parse(repaired);
   }
   if(!Array.isArray(payload?.articles))throw new Error("GDELT returned an unexpected article list.");
   for(const article of payload.articles)all.push({article,tags:inferNewsTags(article)});
  }catch(error){failed.push({reason:error instanceof Error?error.message:String(error)});}
  const unique=new Map<string,any>();
  for(const item of all){
   const a=item.article;
   if(typeof a?.url!=="string"||!/^https?:\/\//i.test(a.url)||typeof a?.title!=="string"||!a.title.trim())continue;
   const externalId=await sha256(a.url);
   if(!unique.has(externalId))unique.set(externalId,{provider_key:"gdelt-doc-2",external_id:externalId,headline:a.title.trim().slice(0,300),
    summary:null,source_name:typeof a.domain==="string"?a.domain.slice(0,120):"Publisher not identified",source_url:a.url.slice(0,2000),
    region:typeof (a.sourceCountry??a.sourcecountry)==="string"?(a.sourceCountry??a.sourcecountry).slice(0,80):"Global",asset_tags:item.tags,
    impact:null,published_at:parseSeenDate(a.seendate),source_language:typeof (a.language??a.sourcelang)==="string"?(a.language??a.sourcelang).slice(0,20):null,
    source_country:typeof (a.sourceCountry??a.sourcecountry)==="string"?(a.sourceCountry??a.sourcecountry).slice(0,10):null,
    provider_tone:Number.isFinite(Number(a.tone))?Number(a.tone):null,ingested_at:new Date().toISOString()});
  }
  const rows=Array.from(unique.values());let inserted=0;
  for(let i=0;i<rows.length;i+=100){
   const {data,error}=await ctx.supabaseAdmin.from("market_news").upsert(rows.slice(i,i+100),{onConflict:"provider_key,external_id",ignoreDuplicates:true}).select("id");
   if(error)throw error;inserted+=(data??[]).length;
  }
  const completed=new Date().toISOString(),status=failed.length===0?"healthy":rows.length?"degraded":"offline";
  await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({status,articles_received:all.length,articles_inserted:inserted,error_summary:failed.length?failed.map(x=>x.reason).join("; ").slice(0,1000):null,completed_at:completed}).eq("id",runId);
  await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:actor,event_type:"market_news_ingestion",details:{provider:"gdelt-doc-2",received:all.length,unique:rows.length,inserted,failed_topics:failed.length,status}});
  return reply({provider:"GDELT DOC 2.0",status,articles_received:all.length,unique_articles:rows.length,articles_inserted:inserted,failed_topics:failed.length,
   attribution:"GDELT Project · https://www.gdeltproject.org/",note:"Only headline, publisher domain, URL, language, country, publication date and provider tone are stored. Article text and market impact are not inferred."},status==="offline"?502:200);
 }catch(error){
  const message=error instanceof Error?error.message:"News ingestion failed.";
  if(runId)await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({status:"offline",error_summary:message.slice(0,1000),completed_at:new Date().toISOString()}).eq("id",runId);
  console.error("GDELT ingestion failed",error);return reply({error:"GDELT news ingestion failed.",detail:message},502);
 }
}));
