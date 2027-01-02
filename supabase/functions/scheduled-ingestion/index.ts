import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
import { syncOfficialNews } from "../_shared/official-news.ts";
import { syncBlsEconomicCalendar } from "../_shared/economic-calendar.ts";

const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const sha256=async(value:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("");};

async function authorizeCron(req:Request,ctx:any){
 const token=req.headers.get("x-northbridge-cron-secret")??"";
 const ip=req.headers.get("cf-connecting-ip")??req.headers.get("x-real-ip")??req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()??"unknown";
 const bucket=await sha256("scheduled-ingestion:"+ip);
 const {data:limit,error:limitError}=await ctx.supabaseAdmin.rpc("consume_activation_attempt",{p_bucket_hash:bucket,p_max_attempts:20,p_window_seconds:900});
 if(limitError)throw limitError;
 const limitRow=Array.isArray(limit)?limit[0]:limit;
 if(!limitRow?.allowed||token.length<40||token.length>200)return false;
 const hash=await sha256(token);
 const {data,error}=await ctx.supabaseAdmin.from("cron_job_secrets").select("secret_hash").eq("job_name","scheduled-ingestion").maybeSingle();
 if(error)throw error;
 return !!data&&data.secret_hash===hash;
}

async function syncMarketData(ctx:any){
 const {data:source,error:sourceError}=await ctx.supabaseAdmin.from("market_data_sources").select("id,is_enabled").eq("source_key","binance-spot-public").maybeSingle();
 if(sourceError)throw sourceError;if(!source?.is_enabled)throw new Error("Binance Spot source is disabled or missing.");
 const infoResponse=await fetch("https://data-api.binance.vision/api/v3/exchangeInfo",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});
 if(!infoResponse.ok)throw new Error("Binance exchangeInfo HTTP "+infoResponse.status);
 const info=await infoResponse.json();
 if(!Array.isArray(info?.symbols))throw new Error("Binance exchangeInfo response was invalid.");
 const supported=new Set(info.symbols.filter((x:any)=>x.status==="TRADING"&&x.quoteAsset==="USDT"&&x.isSpotTradingAllowed!==false).map((x:any)=>String(x.symbol)));
 const {data:instruments,error:instrumentError}=await ctx.supabaseAdmin.from("market_instruments").select("id,symbol").eq("asset_class","crypto").eq("is_active",true).order("symbol");
 if(instrumentError)throw instrumentError;
 const targets=(instruments??[]).filter((x:any)=>supported.has(x.symbol));
 if(!targets.length)throw new Error("No registered crypto instruments are currently supported by Binance Spot.");
 const mappings=targets.map((x:any)=>({instrument_id:x.id,source_id:source.id,provider_symbol:x.symbol}));
 const {error:mappingError}=await ctx.supabaseAdmin.from("market_provider_symbols").upsert(mappings,{onConflict:"instrument_id,source_id"});
 if(mappingError)throw mappingError;
 const intervals=["1m","5m","15m","1h","4h","1d"],failures:string[]=[];
 const {data:previousInstrumentHealth,error:previousInstrumentHealthError}=await ctx.supabaseAdmin.from("market_instrument_feed_health").select("instrument_id,last_success_at").eq("source_id",source.id);
 if(previousInstrumentHealthError)throw previousInstrumentHealthError;
 const previousByInstrument=new Map((previousInstrumentHealth??[]).map((row:any)=>[row.instrument_id,row.last_success_at]));
 let total=0,next=0;
 const results:any[]=[];
 async function worker(){
  while(true){
   const index=next++;if(index>=targets.length)return;
   const instrument:any=targets[index];let symbolCandles=0;let latestOneMinuteOpen:string|null=null;const symbolFailures:string[]=[];
   await Promise.all(intervals.map(async interval=>{
    try{
     const url="https://data-api.binance.vision/api/v3/klines?symbol="+encodeURIComponent(instrument.symbol)+"&interval="+interval+"&limit=100";
     const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
     if(!response.ok)throw new Error("Binance HTTP "+response.status);
     const payload=await response.json();if(!Array.isArray(payload))throw new Error("Unexpected candle payload.");
     const rows=payload.map((k:any)=>({instrument_id:instrument.id,source_id:source.id,timeframe:interval,candle_open:new Date(Number(k[0])).toISOString(),open:String(k[1]),high:String(k[2]),low:String(k[3]),close:String(k[4]),volume:String(k[5]),is_final:Number(k[6])<Date.now(),ingested_at:new Date().toISOString()}));
     if(interval==="1m"){const latest=rows.filter((row:any)=>row.is_final).sort((a:any,b:any)=>Date.parse(b.candle_open)-Date.parse(a.candle_open))[0];latestOneMinuteOpen=latest?.candle_open??null;}
     for(let i=0;i<rows.length;i+=250){const {error}=await ctx.supabaseAdmin.from("market_candles").upsert(rows.slice(i,i+250),{onConflict:"instrument_id,source_id,timeframe,candle_open"});if(error)throw error;}
     symbolCandles+=rows.length;
    }catch(error){symbolFailures.push(interval+": "+(error instanceof Error?error.message:"ingestion failed"));}
   }));
   total+=symbolCandles;
   const candleAgeMs=latestOneMinuteOpen?Date.now()-Date.parse(latestOneMinuteOpen):Number.POSITIVE_INFINITY;
   const instrumentStatus=symbolCandles===0?"offline":candleAgeMs>20*60*1000?"delayed":symbolFailures.length?"degraded":"healthy";
   if(symbolFailures.length)failures.push(instrument.symbol+": "+symbolFailures.join("; "));
   if(instrumentStatus==="delayed")failures.push(instrument.symbol+": latest 1m candle stale or missing");
   const instrumentNow=new Date().toISOString();
   const {error:instrumentHealthError}=await ctx.supabaseAdmin.from("market_instrument_feed_health").upsert({
    instrument_id:instrument.id,source_id:source.id,status:instrumentStatus,last_quote_at:null,quote_age_seconds:null,market_state:"open",
    last_success_at:symbolCandles>0?instrumentNow:previousByInstrument.get(instrument.id)??null,
    last_error:instrumentStatus==="delayed"?"latest 1m candle stale or missing":symbolFailures.length?symbolFailures.join("; ").slice(0,1000):null,updated_at:instrumentNow,
   },{onConflict:"instrument_id,source_id"});
   if(instrumentHealthError)throw instrumentHealthError;
   results.push({symbol:instrument.symbol,candles_ingested:symbolCandles,status:instrumentStatus,latest_1m_candle:latestOneMinuteOpen,failures:symbolFailures});
  }
 }
 await Promise.all(Array.from({length:Math.min(4,targets.length)},()=>worker()));
 const now=new Date().toISOString(),status=failures.length===0?"healthy":total>0?"degraded":"offline";
 const {error:healthError}=await ctx.supabaseAdmin.from("market_feed_health").upsert({source_id:source.id,status,last_success_at:total>0?now:null,last_error:failures.length?failures.join(" | ").slice(0,2000):null,updated_at:now},{onConflict:"source_id"});
 if(healthError)throw healthError;
 const {error:auditError}=await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"scheduled_market_data_ingestion",details:{provider:"binance-spot-public",market_group:"crypto",registered_instruments:(instruments??[]).length,supported_instruments:targets.length,supported_symbols:targets.map((x:any)=>x.symbol),candles:total,intervals,results,failures}});
 if(auditError)throw auditError;
 return {provider:"Binance Spot",market_group:"crypto",registered_instruments:(instruments??[]).length,supported_instruments:targets.length,candles_ingested:total,status,results,failures};
}

async function syncGdeltNews(ctx:any){
 const {data:lastRun,error:lastRunError}=await ctx.supabaseAdmin.from("market_news_ingestion_runs").select("started_at,status").eq("provider_key","gdelt-doc-2").order("started_at",{ascending:false}).limit(1).maybeSingle();
 if(lastRunError)throw lastRunError;
 if(lastRun&&Date.now()-Date.parse(lastRun.started_at)<60*60*1000)return {provider:"GDELT DOC 2.0",status:"deferred",reason:"Rate-limit protection: next scheduled check is delayed to one hour after the previous attempt.",last_attempt_at:lastRun.started_at};
 const {data:run,error:runError}=await ctx.supabaseAdmin.from("market_news_ingestion_runs").insert({provider_key:"gdelt-doc-2",status:"offline"}).select("id").single();
 if(runError)throw runError;
 const runId=run.id,failed:string[]=[],all:any[]=[];
 const query='(inflation OR "interest rate" OR "central bank" OR "Federal Reserve" OR ECB OR "Bank of England" OR GDP OR employment OR gold OR XAUUSD OR forex OR currency OR "US dollar" OR "exchange rate" OR bitcoin OR cryptocurrency OR BTC OR Ethereum OR "crypto exchange")';
 try{
  const url=new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.searchParams.set("query",query);url.searchParams.set("mode","ArtList");url.searchParams.set("format","json");url.searchParams.set("maxrecords","250");url.searchParams.set("timespan","1day");url.searchParams.set("sort","DateDesc");
  const response=await fetch(url.toString(),{headers:{Accept:"application/json","User-Agent":"NorthbridgeResearch/1.0"},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error("GDELT HTTP "+response.status);
  const raw=await response.text();let payload:any;
  try{payload=JSON.parse(raw);}catch{const repaired=raw.replace(/\\(?!["\\/bfnrtu])/g,"\\\\").replace(/\\u(?![0-9a-fA-F]{4})/g,"\\\\u");payload=JSON.parse(repaired);}
  if(!Array.isArray(payload?.articles))throw new Error("GDELT returned an unexpected article list.");
  for(const article of payload.articles)all.push(article);
 }catch(error){failed.push(error instanceof Error?error.message:String(error));}
 const unique=new Map<string,any>();
 for(const article of all){
  if(typeof article?.url!=="string"||!(article.url.startsWith("https://")||article.url.startsWith("http://"))||typeof article?.title!=="string"||!article.title.trim())continue;
  const externalId=await sha256(article.url);
  const text=(String(article.title)+" "+String(article.domain??"")).toLowerCase(),tags:string[]=[];
  if(/inflation|interest rate|central bank|federal reserve|\\bfed\\b|\\becb\\b|bank of england|gdp|employment|cpi|jobs report/.test(text))tags.push("macro","central_banks","economic_data");
  if(/gold|xauusd|bullion/.test(text))tags.push("gold");
  if(/forex|currency|currencies|us dollar|exchange rate|\\busd\\b/.test(text))tags.push("forex","currencies");
  if(/bitcoin|\\bbtc\\b|ethereum|\\beth\\b|crypto|cryptocurrency|blockchain/.test(text))tags.push("crypto");
  unique.set(externalId,{provider_key:"gdelt-doc-2",external_id:externalId,headline:article.title.trim().slice(0,300),summary:null,source_name:typeof article.domain==="string"?article.domain.slice(0,120):"Publisher not identified",source_url:article.url.slice(0,2000),region:typeof (article.sourceCountry??article.sourcecountry)==="string"?(article.sourceCountry??article.sourcecountry).slice(0,80):"Global",asset_tags:Array.from(new Set(tags.length?tags:["global"])),impact:null,published_at:parseSeenDate(article.seendate),source_language:typeof (article.language??article.sourcelang)==="string"?(article.language??article.sourcelang).slice(0,20):null,source_country:typeof (article.sourceCountry??article.sourcecountry)==="string"?(article.sourceCountry??article.sourcecountry).slice(0,10):null,provider_tone:Number.isFinite(Number(article.tone))?Number(article.tone):null,ingested_at:new Date().toISOString()});
 }
 const rows=Array.from(unique.values());let inserted=0;
 for(let i=0;i<rows.length;i+=100){const {data,error}=await ctx.supabaseAdmin.from("market_news").upsert(rows.slice(i,i+100),{onConflict:"provider_key,external_id",ignoreDuplicates:true}).select("id");if(error)throw error;inserted+=(data??[]).length;}
 const status=failed.length===0?"healthy":rows.length?"degraded":"offline",completed=new Date().toISOString();
 await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({status,articles_received:all.length,articles_inserted:inserted,error_summary:failed.join("; ").slice(0,1000)||null,completed_at:completed}).eq("id",runId);
 await ctx.supabaseAdmin.from("audit_events").insert({actor_user_id:null,event_type:"market_news_ingestion",details:{provider:"gdelt-doc-2",received:all.length,unique:rows.length,inserted,failed_topics:failed.length,status}});
 return {provider:"GDELT DOC 2.0",status,articles_received:all.length,unique_articles:rows.length,articles_inserted:inserted,failed_topics:failed.length,note:"Headline metadata and source links only; article text and market impact are not inferred."};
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
Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  if(!await authorizeCron(req,ctx))return reply({error:"Scheduled ingestion authentication failed."},401);
  const [market,orderFlow,news,gdelt,calendar]=await Promise.allSettled([syncMarketData(ctx),syncOrderFlow(ctx),syncOfficialNews(ctx,null),syncGdeltNews(ctx),syncBlsEconomicCalendar(ctx)]);
  let notifications:any={status:"skipped"};
  try{const base=Deno.env.get("SUPABASE_URL")??"";const push=await fetch(base+"/functions/v1/member-notifications",{method:"POST",headers:{"Content-Type":"application/json","apikey":Deno.env.get("SUPABASE_ANON_KEY")??"","x-northbridge-cron-secret":req.headers.get("x-northbridge-cron-secret")??""},body:"{}",signal:AbortSignal.timeout(20000)});notifications=await push.json().catch(()=>({status:"offline"}));if(!push.ok)notifications.status="offline";}catch(e){notifications={status:"offline",error:e instanceof Error?e.message:"Notification dispatch failed."};}
  const results={market_data:market.status==="fulfilled"?market.value:{status:"offline",error:String(market.reason)},order_flow:orderFlow.status==="fulfilled"?orderFlow.value:{status:"offline",error:String(orderFlow.reason)},news:news.status==="fulfilled"?news.value:{status:"offline",error:String(news.reason)},gdelt:gdelt.status==="fulfilled"?gdelt.value:{status:"offline",error:String(gdelt.reason)},economic_calendar:calendar.status==="fulfilled"?calendar.value:{status:"offline",error:String(calendar.reason)},notifications};
  const failed=[market,orderFlow,news,gdelt,calendar].filter(x=>x.status==="rejected").length;
  const componentsHealthy=market.status==="fulfilled"&&market.value.status==="healthy"
    &&orderFlow.status==="fulfilled"&&orderFlow.value.every((item:any)=>item.status==="healthy")
    &&news.status==="fulfilled"&&news.value.status==="healthy"&&gdelt.status==="fulfilled"&&["healthy","deferred"].includes(gdelt.value.status)
    &&calendar.status==="fulfilled"&&calendar.value.status==="healthy";
  return reply({status:componentsHealthy?"healthy":"degraded",completed_at:new Date().toISOString(),results},failed===3?502:200);
 }catch(error){console.error("scheduled ingestion error",error);return reply({error:"Scheduled ingestion failed."},500);}
}));
