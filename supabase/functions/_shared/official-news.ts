export type OfficialFeed = { key:string; name:string; url:string; region:string; country:string; tags:string[] };

const FEEDS:OfficialFeed[]=[
 {key:"fed-press",name:"Federal Reserve Board",url:"https://www.federalreserve.gov/feeds/press_all.xml",region:"United States",country:"US",tags:["macro","central_banks","usd","forex"]},
 {key:"ecb-press",name:"European Central Bank",url:"https://www.ecb.europa.eu/rss/press.html",region:"Euro Area",country:"EU",tags:["macro","central_banks","eur","forex"]},
 {key:"boe-news",name:"Bank of England",url:"https://www.bankofengland.co.uk/rss/news",region:"United Kingdom",country:"GB",tags:["macro","central_banks","gbp","forex"]},
 {key:"bls-latest",name:"U.S. Bureau of Labor Statistics",url:"https://www.bls.gov/feed/bls_latest.rss",region:"United States",country:"US",tags:["macro","economic_data","employment","inflation","usd"]},
 {key:"bea-news",name:"U.S. Bureau of Economic Analysis",url:"https://apps.bea.gov/rss/rss.xml",region:"United States",country:"US",tags:["macro","economic_data","gdp","usd"]}
];

const sha256=async(value:string)=>{
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
};
function decodeXml(value:string){
 return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
  .replace(/&#x([0-9a-f]+);/gi,(_,hex)=>String.fromCodePoint(parseInt(hex,16)))
  .replace(/&#(\d+);/g,(_,num)=>String.fromCodePoint(parseInt(num,10)))
  .replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'");
}
function tag(block:string,name:string){
 const match=block.match(new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)</"+name+">","i"));
 return match?decodeXml(match[1]).trim():"";
}
function inferTags(title:string,feedTags:string[]){
 const value=title.toLowerCase(),tags=[...feedTags];
 if(/gold|bullion|xauusd/.test(value))tags.push("gold");
 if(/forex|currency|currencies|exchange rate|us dollar/.test(value))tags.push("forex","currencies");
 if(/bitcoin|\bbtc\b|ethereum|\beth\b|crypto/.test(value))tags.push("crypto");
 if(/inflation|interest rate|policy rate|monetary policy|employment|gdp|cpi|pce|fomc|minutes/.test(value))tags.push("macro","economic_data");
 return Array.from(new Set(tags));
}
function parseRss(xml:string,feed:OfficialFeed){
 const items=[...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map(match=>match[1]);
 return items.map(block=>{
  const title=tag(block,"title"),link=tag(block,"link")||tag(block,"guid"),description=tag(block,"description");
  const date=tag(block,"pubDate"),category=tag(block,"category");
  const published=Date.parse(date);
  if(!title||!/^https?:\/\//i.test(link))return null;
  const cleanDescription=decodeXml(description.replace(/<[^>]*>/g," ").replace(/\s+/g," ")).trim().slice(0,1200);
  return {title:title.slice(0,300),link,summary:cleanDescription||null,published_at:Number.isFinite(published)?new Date(published).toISOString():null,category};
 }).filter((item):item is NonNullable<typeof item>=>!!item);
}

export async function syncOfficialNews(ctx:any,actorUserId:string|null=null){
 const {data:run,error:runError}=await ctx.supabaseAdmin.from("market_news_ingestion_runs")
  .insert({provider_key:"official-rss-bundle",status:"offline"}).select("id").single();
 if(runError)throw runError;
 const runId=run.id,failed:string[]=[],all:any[]=[];
 const responses=await Promise.allSettled(FEEDS.map(async feed=>{
  const response=await fetch(feed.url,{headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"NorthbridgeResearch/1.0"}});
  if(!response.ok)throw new Error(feed.name+" HTTP "+response.status);
  const xml=await response.text();
  if(!xml.includes("<rss")&&!xml.includes("<feed"))throw new Error(feed.name+" returned an invalid RSS document.");
  return {feed,items:parseRss(xml,feed)};
 }));
 for(let i=0;i<responses.length;i++){
  const result=responses[i];
  if(result.status==="rejected"){failed.push(String(result.reason));continue;}
  const {feed,items}=result.value;
  for(const item of items){
   const externalId=await sha256(item.link);
   all.push({
    provider_key:"official-rss-"+feed.key,external_id:externalId,headline:item.title,summary:item.summary,
    source_name:feed.name,source_url:item.link,region:feed.region,asset_tags:inferTags(item.title+" "+item.category,feed.tags),
    impact:null,published_at:item.published_at,source_language:"en",source_country:feed.country,
    provider_tone:null,ingested_at:new Date().toISOString()
   });
  }
 }
 const unique=new Map<string,any>();
 for(const row of all)unique.set(row.provider_key+":"+row.external_id,row);
 const rows=Array.from(unique.values());let inserted=0;
 for(let i=0;i<rows.length;i+=100){
  const {data,error}=await ctx.supabaseAdmin.from("market_news").upsert(rows.slice(i,i+100),{onConflict:"provider_key,external_id",ignoreDuplicates:true}).select("id");
  if(error)throw error;
  inserted+=(data??[]).length;
 }
 const status=failed.length===0?"healthy":rows.length>0?"degraded":"offline";
 const completed=new Date().toISOString();
 await ctx.supabaseAdmin.from("market_news_ingestion_runs").update({
  status,articles_received:all.length,articles_inserted:inserted,
  error_summary:failed.length?failed.join("; ").slice(0,1500):null,completed_at:completed
 }).eq("id",runId);
 await ctx.supabaseAdmin.from("audit_events").insert({
  actor_user_id:actorUserId,event_type:"official_market_news_ingestion",
  details:{provider:"official-rss-bundle",feeds:FEEDS.map(f=>f.key),received:all.length,inserted,failed_feeds:failed.length,status}
 });
 return {provider:"Official central-bank and macroeconomic RSS",status,articles_received:all.length,articles_inserted:inserted,failed_feeds:failed};
}
