import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function validateDevice(ctx: any, req: Request) {
  const token = req.headers.get("x-northbridge-session") ?? "";
  const deviceId = req.headers.get("x-northbridge-device") ?? "";
  if (token.length < 32 || deviceId.length < 16 || deviceId.length > 200) return null;
  const tokenHash = await sha256(token);
  const deviceHash = await sha256(deviceId);
  const { data: session, error } = await ctx.supabaseAdmin.from("device_sessions")
    .select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(id,scope,status,expires_at))")
    .eq("token_hash", tokenHash).maybeSingle();
  if (error) throw error;
  const device = Array.isArray(session?.device) ? session.device[0] : session?.device;
  const license = Array.isArray(device?.license) ? device.license[0] : device?.license;
  const valid = !!session && !session.revoked_at && new Date(session.expires_at).getTime() > Date.now()
    && !!device && !device.revoked_at && device.device_hash === deviceHash
    && !!license && license.status === "active"
    && (!license.expires_at || new Date(license.expires_at).getTime() > Date.now());
  if (!valid) return null;
  await ctx.supabaseAdmin.from("license_devices").update({last_seen_at:new Date().toISOString()}).eq("id",device.id);
  return { scope: license.scope as string };
}

Deno.serve(withSupabase({auth:"none"},async(req,ctx)=>{
 if(req.method!=="GET")return Response.json({error:"Method not allowed"},{status:405});
 try {
  const access=await validateDevice(ctx,req);
  if(!access)return Response.json({error:"A valid Northbridge device activation is required."},{status:401});
  const url=new URL(req.url);const section=url.searchParams.get("section")??"all";
  const canSignals=access.scope==="full_ecosystem"||access.scope==="signals";
  const canResearch=access.scope==="full_ecosystem"||access.scope==="fundamental_news"||access.scope==="quant_lab";
  if(section==="signals"&&!canSignals)return Response.json({error:"Your licence does not include Signals."},{status:403});
  if(section==="news"&&!canResearch)return Response.json({error:"Your licence does not include Fundamental Research."},{status:403});
  if(!["all","signals","news"].includes(section))return Response.json({error:"Unknown content section."},{status:400});
  const out:Record<string,unknown>={};
  if((section==="all"||section==="signals")&&canSignals){
   const {data,error}=await ctx.supabaseAdmin.from("market_signals").select("id,symbol,direction,timeframe,entry_min,entry_max,stop_loss,take_profit_1,take_profit_2,risk_reward,rationale,methodology,status,valid_until,published_at,research_record_id,research:research_records(id,domain,methodology_id,methodology_version,thesis,evidence,counter_evidence,quality_label,observed_at,expires_at,status,published_at,sources:research_sources(source_key,publisher,url))").in("status",["active","triggered"]).order("published_at",{ascending:false}).limit(100);
   if(error)return Response.json({error:"Could not load market signals."},{status:500});out.signals=data??[];
  }
  if((section==="all"||section==="news")&&canResearch){
   const {data,error}=await ctx.supabaseAdmin.from("market_news").select("id,headline,summary,source_name,source_url,region,asset_tags,impact,published_at,provider_key,source_language,source_country,provider_tone,ingested_at").not("published_at","is",null).order("published_at",{ascending:false}).limit(100);
   if(error)return Response.json({error:"Could not load market news."},{status:500});out.news=data??[];
  }
  if(section==="all"&&!canSignals&&!canResearch)return Response.json({error:"Your licence does not include market content."},{status:403});
  return Response.json(out);
 } catch(e) { console.error("member market content error",e); return Response.json({error:"Could not load market content."},{status:500}); }
}));
