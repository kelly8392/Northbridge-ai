const API = "https://mjvtlknqesdwcuhyqxte.supabase.co";
const KEY = "sb_publishable_FBYyFBJZcjtkQLyIXFQDFA_NgX97Ezt";
const root = document.querySelector<HTMLDivElement>("#app")!;
const departments = [
  ["01","Market Intelligence","Market scanning, technical analysis and structured market insights.","market_intelligence"],
  ["02","Signals & Automation","Entry, stop-loss, TP1 and TP2. Broker connection remains optional.","signals"],
  ["03","Fundamental News & Quantitative Research","Economic news, event analysis, research and strategy testing.","fundamental_news"],
  ["04","Education Centre","Administrator-published videos, PDFs, courses and learning resources.","education"]
];
const styles = `
*{box-sizing:border-box}body{margin:0;background:#080D18;color:#F4F1E9;font-family:Inter,Segoe UI,Arial,sans-serif}
.shell{max-width:1180px;margin:auto;padding:48px 42px}.brand{color:#D5AD62;letter-spacing:4px;font-size:12px;font-weight:800}
h1{font-size:42px;line-height:1.08;margin:16px 0 12px}p{color:#929DB0;line-height:1.65}
.panel{max-width:520px;margin:80px auto;padding:36px;background:#0D1422;border:1px solid #354157;border-radius:8px}
input{width:100%;padding:17px;background:#080D18;border:1px solid #354157;border-radius:4px;color:white;margin:10px 0 16px;font-size:15px}
button{background:#D5AD62;color:#111722;border:0;border-radius:4px;padding:16px 22px;font-weight:800;letter-spacing:1px;cursor:pointer}
button:disabled{opacity:.55}.muted{font-size:12px;color:#8792A6}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:28px}
.card,.status{background:#0D1422;border:1px solid #263247;border-radius:7px;padding:22px}.num{font-size:26px;color:#D5AD62}
.tag{float:right;font-size:10px;letter-spacing:1px;color:#A7B0BE;border:1px solid #354157;padding:6px}
.card h2{font-size:19px;margin:16px 0 8px}.foot{margin-top:42px;color:#657086;letter-spacing:2px;font-size:10px;text-align:center}
.error{color:#ff9c9c}.hidden{display:none}@media(max-width:750px){.grid{grid-template-columns:1fr}.shell{padding:28px 18px}h1{font-size:34px}}
`;
document.head.append(Object.assign(document.createElement("style"),{textContent:styles}));
function showActivation(message="") {
 root.innerHTML=`<main class="panel"><div class="brand">NORTHBRIDGE</div><h1>MARKET<br>ECOSYSTEM</h1><p>Markets. Intelligence. Discipline.</p><hr style="border:0;border-top:1px solid #263247;margin:30px 0"><div class="brand">PRIVATE ACCESS</div><h2>Activate your application</h2><p>Enter the activation code issued by Northbridge Source.</p><input id="code" maxlength="32" autocomplete="off" placeholder="NB-XXXXXXXX-XXXXXXXX-XXXXXXXX"><button id="activate">VERIFY ACTIVATION</button><p class="error" id="message">${message}</p><p class="muted">PRIVATE DISTRIBUTION · OWNER AUTHORISED</p></main>`;
 document.querySelector<HTMLButtonElement>("#activate")!.onclick=activate;
}
async function call(name:string,body:Record<string,unknown>) {
 const response=await fetch(`${API}/functions/v1/${name}`,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY,Authorization:`Bearer ${KEY}`},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(data.error||"Request failed. Check your connection.");
 return data;
}
async function activate() {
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
async function dashboard(){
 const session=await window.northbridge.readSession();
 if(!session.token){showActivation();return}
 try{
  const device=await window.northbridge.deviceId();
  const result=await call("validate-device-session",{access_token:session.token,device_id:device});
  if(!result.valid){await window.northbridge.clearSession();showActivation("Your licence is not active. Contact Northbridge Source.");return}
  const scope=result.licence_scope||session.scope||"full_ecosystem";
  root.innerHTML=`<main class="shell"><div class="brand">NORTHBRIDGE · PRIVATE ECOSYSTEM</div><h1>Intelligence at a<br>higher standard.</h1><p>Your central command for market intelligence, signals, fundamental news, quantitative research and education.</p><section class="status"><div class="brand">ECOSYSTEM STATUS</div><h2 style="color:#D5AD62">FOUNDATION BUILD</h2><p>Private licence verified. Live market services are being developed and are not represented as active.</p></section><h2 style="margin-top:36px">YOUR DEPARTMENTS</h2><section class="grid">${departments.map(([n,title,desc,required])=>{const permitted=scope==="full_ecosystem"||scope===required||(required==="fundamental_news"&&scope==="quant_lab")||(required==="quant_lab"&&scope==="fundamental_news");return `<article class="card"><span class="num">${n}</span><span class="tag">${permitted?"AUTHORISED":"NOT INCLUDED"}</span><h2>${title}</h2><p>${desc}</p><p class="muted">${permitted?"MODULE FRAMEWORK · IN DEVELOPMENT":"LICENCE UPGRADE REQUIRED"}</p></article>`}).join("")}</section><div class="foot">MARKETS. INTELLIGENCE. DISCIPLINE.</div></main>`;
 }catch(e){root.innerHTML=`<main class="panel"><h2>Unable to verify access</h2><p>${e instanceof Error?e.message:"Network error"}</p><button id="retry">RETRY</button></main>`;document.querySelector("#retry")!.addEventListener("click",dashboard)}
}
dashboard().catch(()=>showActivation());
