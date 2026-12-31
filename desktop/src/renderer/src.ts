const API = "https://mjvtlknqesdwcuhyqxte.supabase.co";
const KEY = "sb_publishable_FBYyFBJZcjtkQLyIXFQDFA_NgX97Ezt";
const root = document.querySelector<HTMLDivElement>("#app")!;
const departments = [
  ["01","Market Intelligence","BTCUSDT multi-timeframe market data and exchange-specific Order Flow.","market_intelligence"],
  ["02","Signals & Automation","Structured signal delivery. Broker execution remains disabled.","signals"],
  ["03","Fundamental News & Quantitative Research","Official institutional releases and Quant Lab persistence.","fundamental_news"],
  ["04","Education Centre","Administrator-published learning resources.","education"]
];
const styles = `
*{box-sizing:border-box}body{margin:0;background:#080D18;color:#F4F1E9;font-family:Inter,Segoe UI,Arial,sans-serif}
.shell{max-width:1400px;margin:auto;padding:34px 38px}.brand{color:#D5AD62;letter-spacing:3px;font-size:11px;font-weight:800}
.top{display:flex;justify-content:space-between;align-items:center;gap:20px}.actions{display:flex;gap:10px;flex-wrap:wrap}
h1{font-size:38px;line-height:1.08;margin:14px 0 10px}h2{font-size:18px;margin:0 0 14px}
p{color:#929DB0;line-height:1.55}.muted{font-size:12px;color:#8792A6}
.panel{max-width:520px;margin:80px auto;padding:36px;background:#0D1422;border:1px solid #354157;border-radius:8px}
input{width:100%;padding:16px;background:#080D18;border:1px solid #354157;border-radius:4px;color:white;margin:10px 0 16px;font-size:15px}
button{background:#D5AD62;color:#111722;border:0;border-radius:4px;padding:13px 18px;font-weight:800;letter-spacing:.7px;cursor:pointer}
button.secondary{background:#182338;color:#D5AD62;border:1px solid #354157}button:disabled{opacity:.55}
.error{color:#ff9c9c}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:20px 0}
.metric,.card,.status,.flow{background:#0D1422;border:1px solid #263247;border-radius:7px;padding:18px}
.metric small{display:block;color:#8792A6;font-size:11px;letter-spacing:1px}.metric strong{display:block;color:#D5AD62;font-size:25px;margin-top:8px}
.cols{display:grid;grid-template-columns:1.1fr .9fr;gap:16px;margin-top:16px}
.flowgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.flow strong{font-size:20px;color:#D5AD62}.flowline{display:flex;justify-content:space-between;border-bottom:1px solid #263247;padding:9px 0;color:#AEB8C8;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:right;padding:10px 8px;border-bottom:1px solid #263247}th:first-child,td:first-child{text-align:left}th{color:#8792A6;font-weight:600}
.positive{color:#7ED6A2}.negative{color:#F18D8D}.newsitem{padding:13px 0;border-bottom:1px solid #263247}.newsitem h3{font-size:14px;line-height:1.4;margin:0 0 7px}.newsmeta{color:#8792A6;font-size:11px}.newsitem button{margin-top:8px;padding:8px 11px;font-size:10px}
.tag{float:right;font-size:10px;letter-spacing:1px;color:#A7B0BE;border:1px solid #354157;padding:6px}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px}
.card h3{font-size:15px;margin:10px 0 6px}.foot{margin-top:34px;color:#657086;letter-spacing:2px;font-size:10px;text-align:center}
@media(max-width:1000px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cols{grid-template-columns:1fr}}
@media(max-width:650px){.shell{padding:24px 14px}.grid,.flowgrid,.cards{grid-template-columns:1fr}.top{align-items:flex-start;flex-direction:column}h1{font-size:30px}}
`;
document.head.append(Object.assign(document.createElement("style"),{textContent:styles}));
const esc=(v:unknown)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const num=(v:unknown)=>{const n=Number(v);return Number.isFinite(n)?n:0};
const fmt=(v:unknown,d=2)=>Number.isFinite(Number(v))?Number(v).toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:d}):"—";
const pct=(v:unknown)=>Number.isFinite(Number(v))?(Number(v)>=0?"+":"")+Number(v).toFixed(2)+"%":"—";
const date=(v:unknown)=>{if(!v)return"Not available";const d=new Date(String(v));return Number.isNaN(d.getTime())?"Not available":d.toLocaleString();};
function showActivation(message=""){
 root.innerHTML=`<main class="panel"><div class="brand">NORTHBRIDGE</div><h1>MARKET<br>ECOSYSTEM</h1><p>Markets. Intelligence. Discipline.</p><hr style="border:0;border-top:1px solid #263247;margin:28px 0"><div class="brand">PRIVATE ACCESS</div><h2>Activate your application</h2><p>Enter the activation code issued by Northbridge Source.</p><input id="code" maxlength="32" autocomplete="off" placeholder="NB-XXXXXXXX-XXXXXXXX-XXXXXXXX"><button id="activate">VERIFY ACTIVATION</button><p class="error" id="message">${esc(message)}</p><p class="muted">PRIVATE DISTRIBUTION · OWNER AUTHORISED</p></main>`;
 document.querySelector<HTMLButtonElement>("#activate")!.onclick=activate;
}
async function call(name:string,body:Record<string,unknown>){
 const response=await fetch(`${API}/functions/v1/${name}`,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY,Authorization:`Bearer ${KEY}`},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Request failed. Check your connection.");
 return data;
}
async function memberGet(name:string,params:Record<string,string>={}){
 const session=await window.northbridge.readSession();
 if(!session.token)throw new Error("Your session has expired.");
 const device=await window.northbridge.deviceId();
 const query=new URLSearchParams(params).toString();
 const response=await fetch(`${API}/functions/v1/${name}${query?"?"+query:""}`,{headers:{apikey:KEY,"x-northbridge-session":session.token,"x-northbridge-device":device}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Could not load "+name+".");
 return data;
}
async function activate(){
 const button=document.querySelector<HTMLButtonElement>("#activate")!;
 const code=document.querySelector<HTMLInputElement>("#code")!.value.trim().toUpperCase();
 const message=document.querySelector<HTMLParagraphElement>("#message")!;
 if(!code){message.textContent="Enter your activation code.";return}
 button.disabled=true;button.textContent="VERIFYING...";
 try{
  const device=await window.northbridge.deviceId();
  const result=await call("activate-device",{code,device_id:device,device_label:"Windows PC"});
  if(!result.activated||!result.access_token)throw new Error("Activation was not completed.");
  await window.northbridge.saveSession({token:result.access_token,scope:result.licence_scope||"full_ecosystem"});
  await dashboard();
 }catch(e){message.textContent=e instanceof Error?e.message:"Activation failed."}
 finally{button.disabled=false;button.textContent="VERIFY ACTIVATION"}
}
function flowCard(title:string,flow:any){
 if(!flow)return `<section class="flow"><h2>${esc(title)}</h2><p>Waiting for the first exchange snapshot.</p></section>`;
 return `<section class="flow"><h2>${esc(title)}</h2>
 <div class="flowline"><span>Trades sampled</span><strong>${fmt(flow.trade_count,0)}</strong></div>
 <div class="flowline"><span>Buy volume</span><strong>${fmt(flow.buy_volume,4)} BTC</strong></div>
 <div class="flowline"><span>Sell volume</span><strong>${fmt(flow.sell_volume,4)} BTC</strong></div>
 <div class="flowline"><span>Delta</span><strong class="${num(flow.delta)>=0?"positive":"negative"}">${fmt(flow.delta,4)} BTC</strong></div>
 <div class="flowline"><span>Spread</span><strong>${fmt(flow.spread,2)}</strong></div>
 <div class="flowline"><span>Depth imbalance</span><strong>${pct(num(flow.depth_imbalance)*100)}</strong></div>
 <p class="muted">Observed ${esc(date(flow.observed_at))}. Exchange REST sample, not consolidated market flow.</p></section>`;
}
function renderDashboard(scope:string,market:any,content:any){
 const instruments=market?.instruments??[];
 const btc=instruments.find((item:any)=>item.symbol==="BTCUSDT");
 const latest=btc?.latest_1h??btc?.latest_timeframes?.["1m"];
 const metrics=btc?.timeframe_metrics??{};
 const timeframes=["1m","5m","15m","1h","4h","1d"];
 const news=Array.isArray(content?.news)?content.news.slice(0,10):[];
 const spot=market?.order_flow,perpetual=market?.order_flow_perpetual;
 const source=(market?.sources??[]).find((item:any)=>item.source_key==="binance-spot-public");
 const rows=timeframes.map(tf=>{const m=metrics[tf];return `<tr><td>${tf}</td><td>${fmt(m?.latest_close)}</td><td class="${num(m?.change_pct)>=0?"positive":"negative"}">${pct(m?.change_pct)}</td><td>${fmt(m?.window_high)}</td><td>${fmt(m?.window_low)}</td><td>${fmt(m?.range_pct)}%</td></tr>`}).join("");
 const newsHtml=news.map((item:any)=>`<article class="newsitem"><h3>${esc(item.headline)}</h3><div class="newsmeta">${esc(item.source_name)} · ${esc(date(item.published_at))} · ${esc((item.asset_tags??[]).slice(0,4).join(", "))}</div><button class="secondary open-source" data-url="${esc(item.source_url)}">OPEN ORIGINAL SOURCE</button></article>`).join("");
 root.innerHTML=`<main class="shell">
  <div class="top"><div><div class="brand">NORTHBRIDGE · PRIVATE MARKET ECOSYSTEM</div><h1>Market intelligence.<br>Without invented data.</h1><p>Licence scope: ${esc(scope)} · Last refresh: ${esc(date(market?.generated_at))}</p></div>
  <div class="actions"><button id="refresh">REFRESH DATA</button><button class="secondary" id="signout">SIGN OUT</button></div></div>
  <section class="grid">
   <div class="metric"><small>BTCUSDT · BINANCE SPOT</small><strong>${latest?fmt(latest.close):"Awaiting"}</strong><p class="muted">${latest?"Latest available close":"No candle price available"}</p></div>
   <div class="metric"><small>DATA FEED</small><strong>${esc(source?.health?.status??"Unknown")}</strong><p class="muted">Spot candles · REST snapshots</p></div>
   <div class="metric"><small>SPOT TRADES SAMPLED</small><strong>${fmt(spot?.trade_count,0)}</strong><p class="muted">Latest returned trade window</p></div>
   <div class="metric"><small>PERPETUAL TRADES SAMPLED</small><strong>${fmt(perpetual?.trade_count,0)}</strong><p class="muted">USD-M BTCUSDT perpetual</p></div>
  </section>
  <section class="cols">
   <div class="status"><h2>BTCUSDT timeframe overview</h2><p class="muted">Metrics are derived from the latest 20 completed candles in each timeframe.</p><table><thead><tr><th>TF</th><th>Close</th><th>Change</th><th>High</th><th>Low</th><th>Range</th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="status"><h2>Market coverage</h2><p>Connected: BTCUSDT Spot candles, Binance Spot Order Flow and Binance USD-M perpetual Order Flow.</p><p>Not connected: Gold, EURUSD, GBPUSD, additional crypto symbols and other venues. No prices are fabricated for missing feeds.</p><p class="muted">Collection cadence: approximately every 15 minutes. This is not a WebSocket tick stream.</p></div>
  </section>
  <h2 style="margin-top:24px">Order Flow</h2><section class="flowgrid">${flowCard("BINANCE SPOT · BTCUSDT",spot)}${flowCard("BINANCE USD-M PERPETUAL · BTCUSDT",perpetual)}</section>
  <section class="cols"><div class="status"><h2>Official market news</h2><p class="muted">Federal Reserve, ECB and Bank of England institutional releases.</p>${newsHtml||`<p>${esc(content?.error??"No news records available for this licence.")}</p>`}</div>
  <div class="status"><h2>Department status</h2><div class="cards">${departments.map(([n,title,desc,required])=>{const permitted=scope==="full_ecosystem"||scope===required||(required==="fundamental_news"&&scope==="quant_lab");return `<article class="card"><span class="num">${n}</span><span class="tag">${permitted?"AUTHORISED":"NOT INCLUDED"}</span><h3>${esc(title)}</h3><p>${esc(desc)}</p></article>`}).join("")}</div><p class="muted">AI research runs require a configured provider credential. Quant Lab persistence is available; CSV workflow and the full education library still require product UI completion.</p></div></section>
  <div class="foot">MARKETS. INTELLIGENCE. DISCIPLINE.</div>
 </main>`;
 document.querySelector<HTMLButtonElement>("#refresh")!.onclick=()=>dashboard();
 document.querySelector<HTMLButtonElement>("#signout")!.onclick=async()=>{await window.northbridge.clearSession();showActivation("You have signed out.")};
 document.querySelectorAll<HTMLButtonElement>(".open-source").forEach(button=>button.addEventListener("click",()=>{const url=button.dataset.url??"";try{const parsed=new URL(url);if(parsed.protocol==="https:"||parsed.protocol==="http:")void window.northbridge.openExternal(parsed.toString())}catch{}}));
}
async function dashboard(){
 const session=await window.northbridge.readSession();
 if(!session.token){showActivation();return}
 root.innerHTML='<main class="panel"><div class="brand">NORTHBRIDGE</div><h2>Loading market intelligence...</h2><p>Validating licence and retrieving the latest stored market data.</p></main>';
 try{
  const device=await window.northbridge.deviceId();
  const validation=await call("validate-device-session",{access_token:session.token,device_id:device});
  if(!validation.valid){await window.northbridge.clearSession();showActivation("Your licence is not active. Contact Northbridge Source.");return}
  const scope=validation.licence_scope||session.scope||"full_ecosystem";
  const [market,content]=await Promise.all([
   memberGet("get-market-overview").catch(error=>({error:error instanceof Error?error.message:"Market data unavailable."})),
   memberGet("list-market-content",{section:"news"}).catch(error=>({error:error instanceof Error?error.message:"News unavailable.",news:[]}))
  ]);
  renderDashboard(scope,market,content);
 }catch(e){root.innerHTML=`<main class="panel"><h2>Unable to verify access</h2><p class="error">${esc(e instanceof Error?e.message:"Network error")}</p><button id="retry">RETRY</button></main>`;document.querySelector<HTMLButtonElement>("#retry")!.onclick=dashboard}
}
dashboard().catch(()=>showActivation());
