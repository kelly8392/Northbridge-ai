import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-northbridge-session, x-northbridge-device",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function validateDevice(ctx: any, req: Request) {
  const token = req.headers.get("x-northbridge-session") ?? "";
  const deviceId = req.headers.get("x-northbridge-device") ?? "";
  if (token.length < 32 || deviceId.length < 16 || deviceId.length > 200) return null;
  const [tokenHash, deviceHash] = await Promise.all([sha256(token), sha256(deviceId)]);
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
  await ctx.supabaseAdmin.from("license_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);
  return { scope: license.scope as string };
}

const domainsByScope: Record<string, string[]> = {
  full_ecosystem: ["technical", "fundamental", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"],
  market_intelligence: ["technical", "market_intelligence", "risk", "order_flow"],
  signals: ["technical", "quantitative", "strategy", "risk", "order_flow"],
  fundamental_news: ["fundamental"],
  quant_lab: ["technical", "quantitative", "strategy", "risk", "order_flow"],
};

Deno.serve(withSupabase({ auth: "none" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return reply({ error: "Method not allowed." }, 405);
  try {
    const access = await validateDevice(ctx, req);
    if (!access) return reply({ error: "A valid Northbridge device activation is required." }, 401);
    const domains = domainsByScope[access.scope] ?? [];
    if (!domains.length) return reply({ error: "Your licence does not include Research access." }, 403);

    const { data, error } = await ctx.supabaseAdmin.from("research_records")
      .select("id,domain,status,subject_type,subject_name,symbol,timeframe,methodology_id,methodology_version,observed_at,expires_at,thesis,evidence,counter_evidence,uncertainty,limitations,invalidation_conditions,quality_label,quality_rationale,published_at,created_at,sources:research_sources(id,source_key,publisher,url,published_at,retrieved_at,dataset_version)")
      .eq("status", "published")
      .in("domain", domains)
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return reply({ generated_at: new Date().toISOString(), records: data ?? [] });
  } catch (error) {
    console.error("list research error", error);
    return reply({ error: "Research outputs could not be loaded." }, 500);
  }
}));
