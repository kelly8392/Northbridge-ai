import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

Deno.serve(withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  const actorId = ctx.userClaims?.id;
  if (!actorId) return Response.json({ error: "Authentication required." }, { status: 401 });
  const { data: admin, error: adminError } = await ctx.supabaseAdmin.from("owner_admins")
    .select("user_id").eq("user_id", actorId).maybeSingle();
  if (adminError) return Response.json({ error: "Admin verification failed." }, { status: 500 });
  if (!admin) return Response.json({ error: "Owner-console access is not authorised." }, { status: 403 });
  const { data, error } = await ctx.supabaseAdmin.from("licenses")
    .select("id,code_prefix,label,scope,status,max_devices,expires_at,created_at,devices:license_devices(id,device_label,activated_at,last_seen_at,revoked_at)")
    .order("created_at", { ascending: false }).limit(100);
  if (error) {
    console.error("licence listing error", error);
    return Response.json({ error: "Could not load licences." }, { status: 500 });
  }
  const { data: audit, error: auditError } = await ctx.supabaseAdmin.from("audit_events")
    .select("id,event_type,license_id,details,created_at").order("created_at", { ascending: false }).limit(50);
  if (auditError) return Response.json({ error: "Could not load administrative audit history." }, { status: 500 });
  return Response.json({ licenses: data ?? [], audit_events: audit ?? [] });
}));