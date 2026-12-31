import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
const allowedDomains = ["technical", "fundamental", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"];
const validDate = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value));
const nonEmpty = (value: unknown) => typeof value === "string" && value.trim().length > 0;

Deno.serve(withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const actor = ctx.userClaims?.id;
  if (!actor) return reply({ error: "Authentication required." }, 401);
  try {
    const { data: admin, error: adminError } = await ctx.supabaseAdmin.from("owner_admins")
      .select("user_id").eq("user_id", actor).maybeSingle();
    if (adminError) throw adminError;
    if (!admin) return reply({ error: "Owner-console access is not authorised." }, 403);

    const body = await req.json();
    const now = new Date().toISOString();

    if (body.action === "enqueue_generation") {
      const input = body.input ?? {};
      if (!allowedDomains.includes(input.domain) || !nonEmpty(input.subject_type) || !nonEmpty(input.subject_name)
        || !nonEmpty(input.methodology_id) || !nonEmpty(input.methodology_version) || !Array.isArray(input.sources)
        || input.sources.length === 0 || input.sources.length > 20) {
        return reply({ error: "A supported domain, subject, methodology and 1–20 source excerpts are required." }, 400);
      }
      const { data: method, error: methodError } = await ctx.supabaseAdmin.from("research_methodologies")
        .select("id,version,domain,status").eq("id", input.methodology_id)
        .eq("version", input.methodology_version).maybeSingle();
      if (methodError) throw methodError;
      if (!method || method.domain !== input.domain || method.status === "retired") {
        return reply({ error: "The selected methodology is unavailable for this research domain." }, 400);
      }
      const sourceKeys = new Set<string>();
      let totalExcerptLength = 0;
      for (const source of input.sources) {
        if (!source || !nonEmpty(source.source_key) || !nonEmpty(source.publisher)
          || !nonEmpty(source.url) || !nonEmpty(source.excerpt)) {
          return reply({ error: "Every research source requires a key, publisher, HTTPS URL and excerpt." }, 400);
        }
        const key = source.source_key.trim().slice(0, 200);
        if (sourceKeys.has(key)) return reply({ error: "Research source keys must be unique." }, 400);
        sourceKeys.add(key);
        try {
          const url = new URL(source.url);
          if (url.protocol !== "https:" || url.username || url.password) throw new Error();
        } catch {
          return reply({ error: "Research source URLs must be credential-free HTTPS URLs." }, 400);
        }
        if (source.published_at != null && !validDate(source.published_at)) return reply({ error: "Research source publication dates must be valid." }, 400);
        totalExcerptLength += source.excerpt.length;
      }
      if (totalExcerptLength > 40000) return reply({ error: "Combined source excerpts exceed 40,000 characters." }, 400);
      if (input.observed_at != null && !validDate(input.observed_at)) return reply({ error: "Observation timestamp must be valid." }, 400);
      if (input.expires_at != null && !validDate(input.expires_at)) return reply({ error: "Expiry timestamp must be valid." }, 400);
      const jobInput = {
        ...input,
        subject_type: input.subject_type.trim().slice(0, 80),
        subject_name: input.subject_name.trim().slice(0, 200),
        sources: input.sources.map((source: any) => ({
          source_key: source.source_key.trim().slice(0, 200), publisher: source.publisher.trim().slice(0, 200),
          url: source.url, excerpt: source.excerpt.slice(0, 12000), published_at: source.published_at ?? null,
          retrieved_at: validDate(source.retrieved_at) ? source.retrieved_at : now,
          dataset_version: nonEmpty(source.dataset_version) ? source.dataset_version.slice(0, 200) : null,
        })),
      };
      const { data: job, error: jobError } = await ctx.supabaseAdmin.from("research_jobs")
        .insert({ domain: input.domain, job_type: "generate_research_draft", status: "queued",
          requested_by: actor, input: jobInput, max_attempts: 4, priority: 10 })
        .select("id,status").single();
      if (jobError) throw jobError;
      await ctx.supabaseAdmin.from("audit_events").insert({
        actor_user_id: actor, event_type: "research_job_queued",
        details: { job_id: job.id, domain: input.domain, methodology_id: input.methodology_id },
      });
      return reply({ id: job.id, status: job.status }, 201);
    }

    if (body.action === "create") {
      const record = body.record ?? {};
      if (!allowedDomains.includes(record.domain)) return reply({ error: "A supported research domain is required." }, 400);
      if (!nonEmpty(record.subject_type) || !nonEmpty(record.subject_name)) return reply({ error: "Research subject type and name are required." }, 400);
      if (!nonEmpty(record.methodology_id) || !nonEmpty(record.methodology_version)) return reply({ error: "Methodology ID and version are required." }, 400);
      if (!validDate(record.observed_at) || !nonEmpty(record.thesis)) return reply({ error: "A valid observation timestamp and research thesis are required." }, 400);
      if (!Array.isArray(record.evidence) || record.evidence.length === 0) return reply({ error: "At least one evidence item is required." }, 400);
      if (!Array.isArray(record.sources)) return reply({ error: "Sources must be supplied as a list." }, 400);
      if (!Array.isArray(record.invalidation_conditions) || record.invalidation_conditions.length === 0) return reply({ error: "At least one invalidation or review condition is required." }, 400);
      if (!["low", "moderate", "high"].includes(record.quality_label) || !nonEmpty(record.quality_rationale)) return reply({ error: "A quality label and rationale are required." }, 400);
      if (record.expires_at != null && !validDate(record.expires_at)) return reply({ error: "Expiry must be a valid timestamp." }, 400);

      const sourceKeys = new Set<string>();
      for (const source of record.sources) {
        if (!nonEmpty(source.source_key) || !nonEmpty(source.publisher) || !validDate(source.retrieved_at)) {
          return reply({ error: "Each source requires a unique key, publisher and retrieval timestamp." }, 400);
        }
        const normalizedKey = source.source_key.trim().slice(0, 200);
        if (sourceKeys.has(normalizedKey)) return reply({ error: "Source keys must be unique within a research record." }, 400);
        sourceKeys.add(normalizedKey);
        if (source.published_at != null && !validDate(source.published_at)) return reply({ error: "Source publication timestamps must be valid." }, 400);
        if (source.url != null) {
          try { const parsed = new URL(source.url); if (!["http:", "https:"].includes(parsed.protocol)) throw new Error(); }
          catch { return reply({ error: "Source URLs must be valid HTTP or HTTPS URLs." }, 400); }
        }
      }
      const evidenceIds = new Set<string>();
      const evidenceKinds = ["verified_fact", "observation", "interpretation", "hypothesis", "test_result"];
      const allEvidence = [...record.evidence, ...(Array.isArray(record.counter_evidence) ? record.counter_evidence : [])];
      for (const evidence of allEvidence) {
        if (!evidence || !nonEmpty(evidence.id) || !nonEmpty(evidence.statement) || !Array.isArray(evidence.sourceIds)
          || !evidenceKinds.includes(evidence.kind)) {
          return reply({ error: "Every evidence item requires a unique ID, supported kind, statement and source ID list." }, 400);
        }
        if (evidenceIds.has(evidence.id)) return reply({ error: "Evidence IDs must be unique within a research record." }, 400);
        evidenceIds.add(evidence.id);
        if (evidence.sourceIds.some((key: string) => !sourceKeys.has(key))) {
          return reply({ error: "Evidence references a source key that is not attached to this record." }, 400);
        }
      }

      const { data: method, error: methodError } = await ctx.supabaseAdmin.from("research_methodologies")
        .select("id,version,domain,status").eq("id", record.methodology_id)
        .eq("version", record.methodology_version).maybeSingle();
      if (methodError) throw methodError;
      if (!method || method.domain !== record.domain || method.status === "retired") {
        return reply({ error: "The selected methodology is unavailable for this research domain." }, 400);
      }

      const row = {
        domain: record.domain,
        status: "draft",
        subject_type: record.subject_type.trim().slice(0, 80),
        subject_name: record.subject_name.trim().slice(0, 200),
        symbol: nonEmpty(record.symbol) ? record.symbol.trim().toUpperCase().slice(0, 40) : null,
        timeframe: nonEmpty(record.timeframe) ? record.timeframe.trim().slice(0, 30) : null,
        methodology_id: record.methodology_id,
        methodology_version: record.methodology_version,
        observed_at: record.observed_at,
        expires_at: record.expires_at ?? null,
        thesis: record.thesis.trim().slice(0, 10000),
        evidence: record.evidence,
        counter_evidence: Array.isArray(record.counter_evidence) ? record.counter_evidence : [],
        uncertainty: Array.isArray(record.uncertainty) ? record.uncertainty.filter(nonEmpty).slice(0, 100) : [],
        limitations: Array.isArray(record.limitations) ? record.limitations.filter(nonEmpty).slice(0, 100) : [],
        invalidation_conditions: record.invalidation_conditions.filter(nonEmpty).slice(0, 100),
        quality_label: record.quality_label,
        quality_rationale: record.quality_rationale.trim().slice(0, 2000),
        created_by: actor,
      };
      const { data: created, error: createError } = await ctx.supabaseAdmin.from("research_records")
        .insert(row).select("id").single();
      if (createError) throw createError;

      if (record.sources.length) {
        const sourceRows = record.sources.map((source: any) => ({
          record_id: created.id,
          source_key: source.source_key.trim().slice(0, 200),
          publisher: source.publisher.trim().slice(0, 200),
          url: source.url ?? null,
          published_at: source.published_at ?? null,
          retrieved_at: source.retrieved_at,
          dataset_version: nonEmpty(source.dataset_version) ? source.dataset_version.slice(0, 200) : null,
        }));
        const { error: sourceError } = await ctx.supabaseAdmin.from("research_sources").insert(sourceRows);
        if (sourceError) {
          await ctx.supabaseAdmin.from("research_records").delete().eq("id", created.id);
          throw sourceError;
        }
      }
      await ctx.supabaseAdmin.from("audit_events").insert({
        actor_user_id: actor, event_type: "research_record_created",
        details: { record_id: created.id, domain: record.domain, methodology_id: record.methodology_id, methodology_version: record.methodology_version },
      });
      return reply({ id: created.id, status: "draft" }, 201);
    }

    if (body.action === "submit_for_review") {
      if (!nonEmpty(body.id)) return reply({ error: "Research record ID is required." }, 400);
      const { data, error } = await ctx.supabaseAdmin.from("research_records").update({ status: "in_review", updated_at: now })
        .eq("id", body.id).eq("status", "draft").select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Only draft research records can be submitted for review." }, 409);
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actor, event_type: "research_record_submitted", details: { record_id: data.id } });
      return reply({ id: data.id, status: "in_review" });
    }

    if (body.action === "review") {
      if (!nonEmpty(body.id) || !["approved", "rejected"].includes(body.decision)) return reply({ error: "Research record ID and an approved/rejected decision are required." }, 400);
      const { data, error } = await ctx.supabaseAdmin.from("research_records")
        .update({ status: body.decision, review: { reviewerId: actor, reviewedAt: now }, updated_at: now })
        .eq("id", body.id).eq("status", "in_review").select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Only records awaiting review can be approved or rejected." }, 409);
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actor, event_type: "research_record_reviewed", details: { record_id: data.id, decision: body.decision } });
      return reply({ id: data.id, status: body.decision });
    }

    if (body.action === "publish") {
      if (!nonEmpty(body.id)) return reply({ error: "Research record ID is required." }, 400);
      const { data: record, error: readError } = await ctx.supabaseAdmin.from("research_records")
        .select("id,evidence,counter_evidence,review,status").eq("id", body.id).maybeSingle();
      if (readError) throw readError;
      if (!record || record.status !== "approved" || !record.review) return reply({ error: "Only approved research records can be published." }, 409);
      const { data: sources, error: sourceReadError } = await ctx.supabaseAdmin.from("research_sources")
        .select("source_key").eq("record_id", body.id);
      if (sourceReadError) throw sourceReadError;
      const sourceKeys = new Set((sources ?? []).map((source: any) => source.source_key));
      const allEvidence = [...(Array.isArray(record.evidence) ? record.evidence : []), ...(Array.isArray(record.counter_evidence) ? record.counter_evidence : [])];
      if (!sourceKeys.size || !Array.isArray(record.evidence) || !record.evidence.length
        || allEvidence.some((item: any) => !item || !Array.isArray(item.sourceIds) || item.sourceIds.length === 0 || item.sourceIds.some((key: string) => !sourceKeys.has(key)))) {
        return reply({ error: "Published research requires source-attributed supporting and counter-evidence." }, 400);
      }
      const { data, error } = await ctx.supabaseAdmin.from("research_records")
        .update({ status: "published", published_at: now, updated_at: now })
        .eq("id", body.id).eq("status", "approved").select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Research record could not be published." }, 409);
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actor, event_type: "research_record_published", details: { record_id: data.id } });
      return reply({ id: data.id, status: "published", published_at: now });
    }

    if (body.action === "invalidate") {
      if (!nonEmpty(body.id) || !nonEmpty(body.reason)) return reply({ error: "Research record ID and invalidation reason are required." }, 400);
      const { data: record, error: readError } = await ctx.supabaseAdmin.from("research_records")
        .select("id,status,invalidation_conditions").eq("id", body.id).maybeSingle();
      if (readError) throw readError;
      if (!record || record.status !== "published") return reply({ error: "Only published research records can be invalidated." }, 409);
      const conditions = [...(record.invalidation_conditions ?? []), "Owner invalidation: " + body.reason.trim().slice(0, 1000)].slice(0, 100);
      const { data, error } = await ctx.supabaseAdmin.from("research_records")
        .update({ status: "invalidated", invalidation_conditions: conditions, updated_at: now })
        .eq("id", body.id).eq("status", "published").select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Research record could not be invalidated." }, 409);
      await ctx.supabaseAdmin.from("audit_events").insert({ actor_user_id: actor, event_type: "research_record_invalidated", details: { record_id: data.id, reason: body.reason.trim().slice(0, 1000) } });
      return reply({ id: data.id, status: "invalidated" });
    }

    return reply({ error: "Unsupported research action." }, 400);
  } catch (error) {
    console.error("manage research error", error);
    return reply({ error: "The research operation could not be completed." }, 500);
  }
}));
