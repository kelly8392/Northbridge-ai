import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const sha256=async(value:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("");};

async function authorizeCron(req:Request,ctx:any){
 const token=req.headers.get("x-northbridge-cron-secret")??"";
 if(token.length<40||token.length>200)return false;
 const hash=await sha256(token);
 const {data,error}=await ctx.supabaseAdmin.from("cron_job_secrets").select("secret_hash").eq("job_name","scheduled-ingestion").maybeSingle();
 if(error)throw error;
 return !!data&&data.secret_hash===hash;
}

async function syncMarketData(ctx:any){
 const {data:source,error:sourceError}=await ctx.supabaseAdmin.from("market_data_sources").select("id,is_enabled").eq("source_key","binance-spot-public").maybeSingle();
 if(sourceError)throw sourceError;
 if(!source||!source.is_enabled)throw new Error("Binance Spot source is disabled or missing.");
 const {data:instrument,error:instrumentError}=await ctx.supabaseAdmin.from("market_instruments").select("id,symbol").eq("symbol","BTCUSDT").eq("is_active",true).maybeSingle();
 if(instrumentError)throw instrumentError;
 if(!instrument)throw new Error("BTCUSDT is not registered.");
 const {data:mapping,error:mappingError}=await ctx.supabaseAdmin.from("market_provider_symbols").select("provider_symbol").eq("instrument_id",instrument.id).eq("source_id",source.id).maybeSingle();
 if(mappingError)throw mappingError;
 if(!mapping)throw new Error("BTCUSDT provider mapping is missing.");
 const intervals=["1m","5m","15m","1h","4h","1d"];let total=0;const failures:string[]=[];
 for(const interval of intervals){
  try{
   const url="https://data-api.binance.vision/api/v3/klines?symbol="+encodeURIComponent(mapping.provider_symbol)+"&interval="+interval+"&limit=500";
   const response=await fetch(url,{headers:{Accept:"application/json"}});
   if(!response.ok)throw new Error("Binance HTTP "+response.status);
   const payload=await response.json();
   if(!Array.isArray(payload))throw new Error("Unexpected candle payload.");
   const rows=payload.map((k:any)=>({instrument_id:instrument.id,source_id:source.id,timeframe:interval,candle_open:new Date(Number(k[0])).toISOString(),open:String(k[1]),high:String(k[2]),low:String(k[3]),close:String(k[4]),volume:String(k[5]),is_final:Number(k[6])<Date.now(),ingested_at:new Date().toISOString()}));
   for(let i=0;i<rows.length;i+=250){const {error}=await ctx.supabaseAdmin.from("market_candles").upsert(rows.slice(i,i+250),{onConflict:"instrument_id,source_id,timeframe,candle_open"});if(error)throw error;}
   total+=rows.length;
  }catch(error){failures.push(interval+": "+(error instanceof Error?error.message:"failed"));}
 }
 const now=new Date().toISOString(),status=failures.length===0?"healthy":total>0?"degraded":"offline";
 await ctx.supabaseAdmin.from("market_feed_health").upsert({source_id:source.id,status,last_success_at:total>0?now:null,last_error:failures.length?failures.join("; ").slice(0,2000):null,updated_at:now},{onConflict:"source_id"});
 await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_market_data_ingestion",details:{provider:"binance-spot-public",instrument:instrument.symbol,candles:total,intervals,failures}});
 return {provider:"Binance Spot",symbol:instrument.symbol,candles_ingested:total,status,failures};
}

async function syncOrderFlow(ctx:any){
 const results:any[]=[];
 for(const marketType of ["spot","perpetual"]){
  let runId:string|null=null;
  try{
   const {data:run,error:runError}=await ctx.supabaseAdmin.from("order_flow_sync_runs").insert({venue:"binance",market_type:marketType,symbol:"BTCUSDT",status:"offline"}).select("id").single();
   if(runError)throw runError;runId=run.id;
   const base=marketType==="perpetual"?"https://fapi.binance.com/fapi/v1":"https://data-api.binance.vision/api/v3";
   const [tradesResponse,depthResponse]=await Promise.all([
    fetch(base+"/aggTrades?symbol=BTCUSDT&limit=1000",{headers:{Accept:"application/json"}}),
    fetch(base+"/depth?symbol=BTCUSDT&limit=100",{headers:{Accept:"application/json"}})
   ]);
   if(!tradesResponse.ok)throw new Error("Binance trades HTTP "+tradesResponse.status);
   if(!depthResponse.ok)throw new Error("Binance depth HTTP "+depthResponse.status);
   const [trades,depth]=await Promise.all([tradesResponse.json(),depthResponse.json()]);
   if(!Array.isArray(trades)||!Array.isArray(depth?.bids)||!Array.isArray(depth?.asks))throw new Error("Invalid trade/depth response.");
   const rows=trades.map((t:any)=>({venue:"binance",market_type:marketType,symbol:"BTCUSDT",venue_trade_id:String(t.a),price:String(t.p),quantity:String(t.q),quote_quantity:String(Number(t.p)*Number(t.q)),buyer_is_maker:Boolean(t.m),event_time:new Date(Number(t.T)).toISOString(),raw:t}));
   let inserted=0;
   for(let i=0;i<rows.length;i+=250){const {data,error}=await ctx.supabaseAdmin.from("order_flow_trades").upsert(rows.slice(i,i+250),{onConflict:"venue,market_type,symbol,venue_trade_id",ignoreDuplicates:true}).select("id");if(error)throw error;inserted+=(data??[]).length;}
   const {data:snapshot,error:snapshotError}=await ctx.supabaseAdmin.from("order_book_snapshots").insert({venue:"binance",market_type:marketType,symbol:"BTCUSDT",sequence_id:depth.lastUpdateId??null,event_time:new Date().toISOString(),bids:depth.bids,asks:depth.asks}).select("id").single();
   if(snapshotError)throw snapshotError;
   const completed=new Date().toISOString();
   await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"healthy",trades_received:rows.length,trades_inserted:inserted,snapshot_id:snapshot.id,completed_at:completed}).eq("id",runId);
   results.push({market_type:marketType,trades_received:rows.length,trades_inserted:inserted,status:"healthy"});
  }catch(error){
   const message=error instanceof Error?error.message:"Order Flow sync failed.";
   if(runId)await ctx.supabaseAdmin.from("order_flow_sync_runs").update({status:"offline",error_summary:message.slice(0,1000),completed_at:new Date().toISOString()}).eq("id",runId);
   results.push({market_type:marketType,status:"offline",error:message});
  }
 }
 const cutoff=new Date(Date.now()-7*24*60*60*1000).toISOString();
 await ctx.supabaseAdmin.from("order_flow_trades").delete().lt("event_time",cutoff);
 await ctx.supabaseAdmin.from("order_book_snapshots").delete().lt("event_time",cutoff);
 await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_order_flow_ingestion",details:{venue:"binance",symbol:"BTCUSDT",results,retention_days:7}});
 return results;
}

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
async function syncNews(ctx:any){
 const {data:run,error:runError}=await ctx.supabaseAdmin.from("market_news_ingestion_runs").insert({provider_key:"gdelt-doc-2",status:"offline"}).select("id").single();
 if(runError)throw runError;
 const runId=run.id;
 try{
  const failed:{reason:string}[]=[];
  const all:{article:any;tags:string[]}[]=[];
  try{
   const url=new URL("https://api.gdeltproject.org/api/v2/doc/doc");
   url.searchParams.set("query",combinedNewsQuery);url.searchParams.set("mode","ArtList");url.searchParams.set("format","json");url.searchParams.set("maxrecords","250");url.searchParams.set("timespan","1day");url.searchParams.set("sort","DateDesc");
   const response=await fetch(url.toString(),{headers:{Accept:"application/json","User-Agent":"NorthbridgeResearch/1.0"}});
   if(!response.ok)throw new Error("GDELT HTTP "+response.status);
   const raw=await response.text();let payload:any;
   try{payload=JSON.parse(raw);}catch{
    const repaired=raw.replace(/\\(?!["\\/bfnrtu])/g,"\\\\").replace(/\\u(?![0-9a-fA-F]{4})/g,"\\\\u");
    payload=JSON.parse(repaired);
   }
   if(!Array.isArray(payload?.articles))throw new Error("Unexpected GDELT article list.");
   for(const article of payload.articles)all.push({article,tags:inferNewsTags(article)});
  }catch(error){failed.push({reason:error instanceof Error?error.message:String(error)});}
  const unique=new Map<string,any>();
  for(const item of all){
   const a=item.article;if(typeof a?.url!=="string"||!/^https?:\/\//i.test(a.url)||typeof a?.title!=="string"||!a.title.trim())continue;
   const externalId=await sha256(a.url);
   if(!unique.has(externalId))unique.set(externalId,{provider_key:"gdelt-doc-2",external_id:externalId,headline:a.title.trim().slice(0,300),summary:null,source_name:typeof a.domain==="string"?a.domain.slice(0,120):"Publisher not identified",source_url:a.url.slice(0,2000),region:typeof (a.sourceCountry??a.sourcecountry)==="string"?(a.sourceCountry??a.sourcecountry).slice(0,80):"Global",asset_tags:item.tags,impact:null,published_at:parseSeenDate(a.seendate),source_language:typeof (a.language??a.sourcelang)==="string"?(a.language??a.sourcelang).slice(0,20):null,source_country:typeof (a.sourceCountry??a.sourcecountry)==="string"?(a.sourceCountry??a.sourcecountry).slice(0,10):null,provider_tone:Number.isFinite(Number(a.tone))?Number(a.tone):null,ingested_at:new Date().toISOString()});
  }
  const rows=Array.from(unique.values());let inserted=0;
  for(let i=0;i<rows.length;i+=100){const {data,error}=await ctx.supabaseAdmin.from("market_news").upsert(rows.slice(i,i+100),{onConflict:"provider_key,external_id",ignoreDuplicates:true}).select("id");if(error)throw error;inserted+=(data??[]).length;}
  const completed=new Date().toISOString(),status=failed.length===0?"healthy":rows.length?"degraded":"offline";
  await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({status,articles_received:all.length,articles_inserted:inserted,error_summary:failed.length?failed.map(x=>x.reason).join("; ").slice(0,1000):null,completed_at:completed}).eq("id",runId);
  await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_market_news_ingestion",details:{provider:"gdelt-doc-2",received:all.length,unique:rows.length,inserted,failed_topics:failed.length,status}});
  return {provider:"GDELT DOC 2.0",status,articles_received:all.length,unique_articles:rows.length,articles_inserted:inserted,failed_topics:failed.length};
 }catch(error){
  const message=error instanceof Error?error.message:"News ingestion failed.";
  await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({status:"offline",error_summary:message.slice(0,1000),completed_at:new Date().toISOString()}).eq("id",runId);
  throw error;
 }
}

Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  if(!await authorizeCron(req,ctx))return reply({error:"Scheduled ingestion authentication failed."},401);
  const [market,orderFlow,news]=await Promise.allSettled([syncMarketData(ctx),syncOrderFlow(ctx),syncNews(ctx)]);
  const results={market_data:market.status==="fulfilled"?market.value:{status:"offline",error:String(market.reason)},order_flow:orderFlow.status==="fulfilled"?orderFlow.value:{status:"offline",error:String(orderFlow.reason)},news:news.status==="fulfilled"?news.value:{status:"offline",error:String(news.reason)}};
  const failed=[market,orderFlow,news].filter(x=>x.status==="rejected").length;
  const componentsHealthy=market.status==="fulfilled"&&market.value.status==="healthy"
    &&orderFlow.status==="fulfilled"&&orderFlow.value.every((item:any)=>item.status==="healthy")
    &&news.status==="fulfilled"&&news.value.status==="healthy";
  return reply({status:componentsHealthy?"healthy":"degraded",completed_at:new Date().toISOString(),results},failed===3?502:200);
 }catch(error){console.error("scheduled ingestion error",error);return reply({error:"Scheduled ingestion failed."},500);}
}));
