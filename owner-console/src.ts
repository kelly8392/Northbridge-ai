import { createClient, type Session } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const root = document.querySelector<HTMLDivElement>("#app")!;
const supabase = URL && KEY ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const scopes = ["full_ecosystem","market_intelligence","signals","fundamental_news","quant_lab","education"];
let session: Session | null = null;
let oneTimeCode = "";

const css = `
*{box-sizing:border-box}body{margin:0;background:#080D18;color:#F4F1E9;font:14px Inter,Segoe UI,Arial,sans-serif}
main{max-width:1100px;margin:auto;padding:38px 24px}.brand{color:#D5AD62;letter-spacing:3px;font-weight:800;font-size:11px}
h1{font-size:34px;margin:12px 0}p{color:#929DB0;line-height:1.6}.panel,.card{background:#0D1422;border:1px solid #2B374C;border-radius:7px;padding:22px;margin:18px 0}
.login{max-width:460px;margin:12vh auto}input,select{width:100%;padding:13px;margin:7px 0 15px;background:#080D18;border:1px solid #354157;color:#F4F1E9;border-radius:4px}
button{padding:12px 17px;background:#D5AD62;color:#111722;border:0;border-radius:4px;font-weight:800;cursor:pointer;margin:4px}
button.secondary{background:transparent;border:1px solid #657086;color:#E8E5DD}button.danger{background:#7E3434;color:white}
.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.row>*{flex:1}.muted{color:#8792A6;font-size:11px}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:12px 8px;border-bottom:1px solid #263247;font-size:12px}th{color:#D5AD62}
.code{font:700 16px monospace;color:#D5AD62;word-break:break-all}.error{color:#ff9c9c}.success{color:#9ad4a7}.hidden{display:none}
@media(max-width:700px){main{padding:20px 12px}.tablewrap{overflow-x:auto}h1{font-size:27px}}
`;
document.head.append(Object.assign(document.createElement("style"),{textContent:css}));
function notice(message:string,kind="error"){const el=document.querySelector("#notice");if(el){el.textContent=message;el.className=kind}}
function loginView(message=""){
 root.innerHTML=`<main class="login panel"><div class="brand">NORTHBRIDGE SOURCE</div><h1>Owner console</h1><p>Restricted administrative access. Only owner accounts explicitly allowlisted by Northbridge can manage licences.</p><label>Email</label><input id="email" type="email" autocomplete="username" placeholder="Owner email"><label>Password</label><input id="password" type="password" autocomplete="current-password" placeholder="Password"><button id="signin">SIGN IN</button><p id="notice" class="error">${message}</p><p class="muted">Owner access requires an existing Supabase Auth account and an entry in owner_admins. This console cannot grant itself administrator access.</p></main>`;
 document.querySelector("#signin")!.addEventListener("click",signIn);
}
async function signIn(){
 if(!supabase)return loginView("Set the Supabase URL and publishable key in the environment first.");
 const email=(document.querySelector<HTMLInputElement>("#email")!).value.trim();
 const password=(document.querySelector<HTMLInputElement>("#password")!).value;
 const {data,error}=await supabase.auth.signInWithPassword({email,password});
 if(error)return notice(error.message);
 session=data.session;await dashboard();
}
async function api(name:string,body:Record<string,unknown>={}){
 if(!supabase)throw new Error("Supabase configuration is missing.");
 const {data,error}=await supabase.functions.invoke(name,{body});
 if(error)throw new Error(error.message);
 if(data?.error)throw new Error(data.error);
 return data;
}
async function dashboard(){
 root.innerHTML=`<main><div class="row"><div><div class="brand">NORTHBRIDGE SOURCE</div><h1>Licence management</h1><p>Issue and manage private access across Windows and Android.</p></div><div style="text-align:right"><button class="secondary" id="refresh">REFRESH</button><button class="secondary" id="logout">SIGN OUT</button></div></div><section class="panel"><div class="brand">ISSUE NEW LICENCE</div><div class="row"><div><label>Licence label</label><input id="label" placeholder="Client / organisation label"></div><div><label>Access scope</label><select id="scope">${scopes.map(s=>`<option value="${s}">${s.replaceAll("_"," ").toUpperCase()}</option>`).join("")}</select></div></div><div class="row"><div><label>Maximum devices</label><select id="devices"><option value="1">1 device</option><option value="2" selected>2 devices (phone + PC)</option><option value="3">3 devices</option><option value="5">5 devices</option></select></div><div><label>Expiry (optional)</label><input id="expiry" type="date"></div></div><button id="issue">GENERATE ACTIVATION CODE</button><p id="notice"></p><div id="issued" class="hidden"><p class="muted">COPY THIS CODE NOW. It is shown only once.</p><div class="code" id="code"></div><button class="secondary" id="copy">COPY CODE</button></div></section><section class="panel"><div class="brand">ISSUED LICENCES</div><div id="list">Loading licences...</div></section></main>`;
 document.querySelector("#logout")!.addEventListener("click",async()=>{await supabase?.auth.signOut();session=null;loginView()});
 document.querySelector("#refresh")!.addEventListener("click",loadLicenses);
 document.querySelector("#issue")!.addEventListener("click",issue);
 await loadLicenses();
}
async function issue(){
 try{
  const expiry=(document.querySelector<HTMLInputElement>("#expiry")!).value;
  const result=await api("manage-licenses",{action:"issue",label:(document.querySelector<HTMLInputElement>("#label")!).value,scope:(document.querySelector<HTMLSelectElement>("#scope")!).value,max_devices:Number((document.querySelector<HTMLSelectElement>("#devices")!).value),expires_at:expiry?new Date(expiry+"T23:59:59.999Z").toISOString():null});
  oneTimeCode=result.activation_code;
  document.querySelector("#code")!.textContent=oneTimeCode;
  document.querySelector("#issued")!.classList.remove("hidden");
  notice("Licence created. Copy and securely deliver the activation code.","success");
  await loadLicenses();
 }catch(e){notice(e instanceof Error?e.message:"Could not issue licence.")}
}
async function loadLicenses(){
 const host=document.querySelector("#list");if(!host)return;
 host.textContent="Loading...";
 try{
  const result=await api("list-licenses");
  if(!result.licenses?.length){host.textContent="No licences issued yet.";return}
  host.innerHTML=`<div class="tablewrap"><table><thead><tr><th>LABEL / PREFIX</th><th>SCOPE</th><th>STATUS</th><th>DEVICES</th><th>EXPIRY</th><th>ACTIONS</th></tr></thead><tbody>${result.licenses.map((x:any)=>`<tr><td>${escapeHtml(x.label||"Unlabelled")}<br><span class="muted">${escapeHtml(x.code_prefix||"")}</span></td><td>${escapeHtml(x.scope)}</td><td>${escapeHtml(x.status)}</td><td>${x.max_devices}</td><td>${x.expires_at?new Date(x.expires_at).toLocaleDateString():"Never"}</td><td>${x.status==="revoked"?"PERMANENT":`<button class="secondary" data-id="${x.id}" data-status="suspended">SUSPEND</button><button class="danger" data-id="${x.id}" data-status="revoked">REVOKE</button>`}</td></tr>`).join("")}</tbody></table></div>`;
  host.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach(button=>button.addEventListener("click",()=>changeStatus(button.dataset.id!,button.dataset.status!)));
 }catch(e){host.textContent=e instanceof Error?e.message:"Unable to load licences."}
}
function escapeHtml(v:string){return v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!))}
async function changeStatus(id:string,status:string){
 if(status==="revoked"&&!confirm("Revoke this licence permanently? All active device sessions will be revoked."))return;
 try{await api("manage-licenses",{action:"set_status",license_id:id,status});notice("Licence status updated.","success");await loadLicenses()}
 catch(e){notice(e instanceof Error?e.message:"Could not update licence.")}
}
if(!supabase)loginView("Configure the Supabase URL and publishable key to begin.");
else supabase.auth.getSession().then(async({data})=>{session=data.session;if(session)await dashboard();else loginView()});
