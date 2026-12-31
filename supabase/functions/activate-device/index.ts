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
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(withSupabase({ auth: "publishable" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const deviceId = typeof body.device_id === "string" ? body.device_id.trim() : "";
    const deviceLabel = typeof body.device_label === "string" ? body.device_label.slice(0, 120) : null;
    if (!/^[A-Z0-9-]{12,64}$/.test(code) || deviceId.length < 16 || deviceId.length > 200) {
      return reply({ error: "A valid activation code and device identifier are required." }, { status: 400 });
    }

    const deviceHash = await sha256(deviceId);
    const forwarded = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip")
      ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const rateChecks = [
      ctx.supabaseAdmin.rpc("consume_activation_attempt", {
        p_bucket_hash: await sha256("device:" + deviceHash), p_max_attempts: 5, p_window_seconds: 900,
      }),
    ];
    if (forwarded) rateChecks.push(ctx.supabaseAdmin.rpc("consume_activation_attempt", {
      p_bucket_hash: await sha256("ip:" + forwarded), p_max_attempts: 20, p_window_seconds: 900,
    }));
    const rateResults = await Promise.all(rateChecks);
    for (const result of rateResults) {
      if (result.error) throw result.error;
      const limit = Array.isArray(result.data) ? result.data[0] : result.data;
      if (!limit?.allowed) {
        const retry = Number(limit?.retry_after_seconds) || 900;
        return reply({ error: "Too many activation attempts. Try again later." }, 429, { "Retry-After": String(retry) });
      }
    }

    const codeHash = await sha256(code);
    const { data: license, error: licenseError } = await ctx.supabaseAdmin.from("licenses")
      .select("id,scope,status,max_devices,expires_at").eq("code_hash", codeHash).maybeSingle();
    if (licenseError) throw licenseError;
    if (!license || license.status !== "active") return Response.json({ error: "Activation code is invalid or inactive." }, { status: 403 });
    if (license.expires_at && new Date(license.expires_at).getTime() <= Date.now()) {
      return Response.json({ error: "This activation code has expired." }, { status: 403 });
    }

    const { data: deviceDbId, error: claimError } = await ctx.supabaseAdmin.rpc("claim_license_device", {
      p_license_id: license.id, p_device_hash: deviceHash, p_device_label: deviceLabel,
    });
    if (claimError) {
      const reason = claimError.message ?? "";
      if (reason.includes("DEVICE_LIMIT_REACHED")) return Response.json({ error: "This licence has reached its device limit." }, { status: 403 });
      if (reason.includes("DEVICE_REVOKED")) return Response.json({ error: "Access from this device has been revoked." }, { status: 403 });
      if (reason.includes("LICENCE_EXPIRED")) return Response.json({ error: "This activation code has expired." }, { status: 403 });
      if (reason.includes("LICENCE_INACTIVE")) return Response.json({ error: "Activation code is invalid or inactive." }, { status: 403 });
      throw claimError;
    }

    const rawToken = randomToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error: sessionError } = await ctx.supabaseAdmin.from("device_sessions").insert({
      device_id: deviceDbId, token_hash: await sha256(rawToken), expires_at: expiresAt,
    });
    if (sessionError) throw sessionError;
    await ctx.supabaseAdmin.from("audit_events").insert({
      license_id: license.id, event_type: "device_activated",
      details: { device_label: deviceLabel, scope: license.scope },
    });
    return Response.json({ activated: true, access_token: rawToken, expires_at: expiresAt, licence_scope: license.scope });
  } catch (error) {
    console.error("activation error", error);
    return Response.json({ error: "Activation could not be completed. Please try again." }, { status: 500 });
  }
}));
