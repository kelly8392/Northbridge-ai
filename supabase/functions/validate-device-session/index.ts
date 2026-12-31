import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200, extraHeaders: Record<string,string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders } });

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(withSupabase({ auth: "publishable" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const token = typeof body.access_token === "string" ? body.access_token : "";
    const deviceId = typeof body.device_id === "string" ? body.device_id : "";
    if (token.length < 32 || deviceId.length < 16 || deviceId.length > 200) {
      return reply({ valid: false }, { status: 400 });
    }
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
    if (!valid) return Response.json({ valid: false }, { status: 401 });
    await ctx.supabaseAdmin.from("license_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);
    return Response.json({ valid: true, licence_scope: license.scope, expires_at: session.expires_at });
  } catch (error) {
    console.error("session validation error", error);
    return Response.json({ valid: false, error: "Session validation failed." }, { status: 500 });
  }
}));
