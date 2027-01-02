import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "NB-" + hex.match(/.{1,8}/g)!.join("-");
}
Deno.serve(withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  const actorId = ctx.userClaims?.id;
  if (!actorId) return Response.json({ error: "Authentication required." }, { status: 401 });
  const { data: admin, error: adminError } = await ctx.supabaseAdmin.from("owner_admins")
    .select("user_id").eq("user_id", actorId).maybeSingle();
  if (adminError) return Response.json({ error: "Admin verification failed." }, { status: 500 });
  if (!admin) return Response.json({ error: "Owner-console access is not authorised." }, { status: 403 });
  try {
    const body = await req.json();
    if (body.action === "issue") {
      const code = newCode();
      const { data, error } = await ctx.supabaseAdmin.from("licenses").insert({
        code_hash: await sha256(code), code_prefix: code.slice(0, 11),
        label: typeof body.label === "string" ? body.label.slice(0, 120) : null,
        scope: body.scope ?? "full_ecosystem",
        max_devices: Number.isInteger(body.max_devices) ? Math.min(20, Math.max(1, body.max_devices)) : 1,
        expires_at: body.expires_at ?? null, created_by: actorId
      }).select("id,code_prefix,scope,status,max_devices,expires_at,created_at").single();
      if (error) throw error;
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actorId, license_id: data.id, event_type: "license_issued" });
      return Response.json({ license: data, activation_code: code });
    }
    if (body.action === "revoke_device") {
      if (typeof body.license_id !== "string" || typeof body.device_id !== "string") {
        return Response.json({ error: "A valid licence ID and device ID are required." }, { status: 400 });
      }
      const { data: device, error: deviceError } = await ctx.supabaseAdmin.from("license_devices")
        .select("id,license_id,revoked_at").eq("id", body.device_id).eq("license_id", body.license_id).maybeSingle();
      if (deviceError) throw deviceError;
      if (!device) return Response.json({ error: "Registered device not found for this licence." }, { status: 404 });
      if (device.revoked_at) return Response.json({ error: "This device has already been revoked." }, { status: 409 });
      const revokedAt = new Date().toISOString();
      const { error: revokeError } = await ctx.supabaseAdmin.from("license_devices").update({ revoked_at: revokedAt }).eq("id", device.id);
      if (revokeError) throw revokeError;
      const { error: sessionsError } = await ctx.supabaseAdmin.from("device_sessions").update({ revoked_at: revokedAt }).eq("device_id", device.id).is("revoked_at", null);
      if (sessionsError) throw sessionsError;
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actorId, license_id: device.license_id, event_type: "license_device_revoked", details: { device_id: device.id } });
      return Response.json({ device_id: device.id, revoked_at: revokedAt });
    }
    if (body.action === "set_status") {
      if (typeof body.license_id !== "string" || !["active", "suspended", "revoked"].includes(body.status)) {
        return Response.json({ error: "A valid licence ID and status are required." }, { status: 400 });
      }
      const { data: current, error: currentError } = await ctx.supabaseAdmin.from("licenses")
        .select("id,status").eq("id", body.license_id).maybeSingle();
      if (currentError) throw currentError;
      if (!current) return Response.json({ error: "Licence not found." }, { status: 404 });
      if (current.status === "revoked" && body.status !== "revoked") {
        return Response.json({ error: "A revoked licence is permanently closed. Issue a new licence instead." }, { status: 409 });
      }
      const { data, error } = await ctx.supabaseAdmin.from("licenses")
        .update({ status: body.status, updated_at: new Date().toISOString() })
        .eq("id", body.license_id).select("id,code_prefix,status,scope").single();
      if (error) throw error;
      if (body.status === "revoked") {
        const { data: devices, error: devicesError } = await ctx.supabaseAdmin.from("license_devices")
          .select("id").eq("license_id", data.id);
        if (devicesError) throw devicesError;
        const ids = (devices ?? []).map((device: { id: string }) => device.id);
        if (ids.length) {
          const revokedAt = new Date().toISOString();
          const { error: deviceRevokeError } = await ctx.supabaseAdmin.from("license_devices")
            .update({ revoked_at: revokedAt }).in("id", ids).is("revoked_at", null);
          if (deviceRevokeError) throw deviceRevokeError;
          const { error: sessionsError } = await ctx.supabaseAdmin.from("device_sessions")
            .update({ revoked_at: revokedAt }).in("device_id", ids).is("revoked_at", null);
          if (sessionsError) throw sessionsError;
        }
      }
      await ctx.supabaseAdmin.from("audit_events").insert({
        actor_user_id: actorId, license_id: data.id, event_type: "license_status_changed",
        details: { status: body.status }
      });
      return Response.json({ license: data });
    }
    return Response.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("license management error", error);
    return Response.json({ error: "The licence operation could not be completed." }, { status: 500 });
  }
}));