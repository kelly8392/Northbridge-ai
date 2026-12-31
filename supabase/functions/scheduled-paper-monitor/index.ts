import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

async function authorizeCron(req: Request, ctx: any) {
  const token = req.headers.get("x-northbridge-cron-secret") ?? "";
  const ip = req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const bucket = await sha256("scheduled-paper-monitor:" + ip);
  const { data: limit, error: limitError } = await ctx.supabaseAdmin.rpc("consume_activation_attempt", {
    p_bucket_hash: bucket, p_max_attempts: 20, p_window_seconds: 900,
  });
  if (limitError) throw limitError;
  const limitRow = Array.isArray(limit) ? limit[0] : limit;
  if (!limitRow?.allowed || token.length < 40 || token.length > 200) return false;
  const tokenHash = await sha256(token);
  const { data, error } = await ctx.supabaseAdmin.from("cron_job_secrets")
    .select("secret_hash").eq("job_name", "scheduled-paper-monitor").maybeSingle();
  if (error) throw error;
  return !!data && data.secret_hash === tokenHash;
}

Deno.serve(withSupabase({ auth: "none" }, async (req, ctx) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  try {
    if (!await authorizeCron(req, ctx)) return reply({ error: "Scheduled paper monitor authentication failed." }, 401);

    const { data: source, error: sourceError } = await ctx.supabaseAdmin.from("market_data_sources")
      .select("id,is_enabled").eq("source_key", "binance-spot-public").maybeSingle();
    if (sourceError) throw sourceError;
    if (!source?.is_enabled) return reply({ status: "skipped", reason: "Binance Spot source is disabled or missing." }, 200);

    const { data: positions, error: positionsError } = await ctx.supabaseAdmin.from("paper_positions")
      .select("id,account_id,symbol,venue,market_type,direction,stop_loss,take_profit_1,entry_observed_at")
      .eq("status", "open").order("opened_at", { ascending: true }).limit(1000);
    if (positionsError) throw positionsError;

    const summary = { checked: 0, closed: 0, skipped_stale: 0, skipped_unsupported: 0, errors: 0 };
    const outcomes: Array<{ position_id: string; status: string; reason?: string }> = [];

    for (const position of positions ?? []) {
      summary.checked++;
      if (position.symbol !== "BTCUSDT" || position.venue !== "binance" || position.market_type !== "spot") {
        summary.skipped_unsupported++;
        outcomes.push({ position_id: position.id, status: "skipped", reason: "Unsupported market source." });
        continue;
      }

      const { data: instrument, error: instrumentError } = await ctx.supabaseAdmin.from("market_instruments")
        .select("id").eq("symbol", position.symbol).eq("is_active", true).maybeSingle();
      if (instrumentError) throw instrumentError;
      if (!instrument) {
        summary.skipped_stale++;
        outcomes.push({ position_id: position.id, status: "skipped", reason: "Instrument unavailable." });
        continue;
      }

      const { data: latest, error: latestError } = await ctx.supabaseAdmin.from("market_candles")
        .select("candle_open").eq("instrument_id", instrument.id).eq("source_id", source.id)
        .eq("timeframe", "1h").eq("is_final", true).order("candle_open", { ascending: false })
        .limit(1).maybeSingle();
      if (latestError) throw latestError;
      const latestAt = latest?.candle_open ? Date.parse(latest.candle_open) : NaN;
      if (!Number.isFinite(latestAt) || Date.now() - latestAt > 3 * 60 * 60 * 1000 ||
          latestAt <= Date.parse(position.entry_observed_at)) {
        summary.skipped_stale++;
        outcomes.push({ position_id: position.id, status: "skipped", reason: "No fresh post-entry final candle." });
        continue;
      }

      const { data: bars, error: barsError } = await ctx.supabaseAdmin.from("market_candles")
        .select("candle_open,high,low").eq("instrument_id", instrument.id).eq("source_id", source.id)
        .eq("timeframe", "1h").eq("is_final", true).gt("candle_open", position.entry_observed_at)
        .lte("candle_open", latest.candle_open).order("candle_open", { ascending: true }).limit(500);
      if (barsError) throw barsError;
      if (!bars?.length) {
        summary.skipped_stale++;
        outcomes.push({ position_id: position.id, status: "skipped", reason: "No eligible post-entry candles." });
        continue;
      }

      let exitPrice: number | null = null;
      let exitReason = "";
      for (const bar of bars) {
        const high = Number(bar.high), low = Number(bar.low);
        if (!Number.isFinite(high) || !Number.isFinite(low) || high <= 0 || low <= 0) continue;
        if (position.direction === "buy") {
          if (low <= Number(position.stop_loss)) { exitPrice = Number(position.stop_loss); exitReason = "stop_loss"; break; }
          if (high >= Number(position.take_profit_1)) { exitPrice = Number(position.take_profit_1); exitReason = "take_profit_1"; break; }
        } else if (position.direction === "sell") {
          if (high >= Number(position.stop_loss)) { exitPrice = Number(position.stop_loss); exitReason = "stop_loss"; break; }
          if (low <= Number(position.take_profit_1)) { exitPrice = Number(position.take_profit_1); exitReason = "take_profit_1"; break; }
        }
      }

      if (exitPrice === null) {
        outcomes.push({ position_id: position.id, status: "open" });
        continue;
      }

      const { data: closed, error: closeError } = await ctx.supabaseAdmin.rpc("close_paper_position", {
        p_account_id: position.account_id, p_position_id: position.id,
        p_exit_price: exitPrice, p_reason: exitReason,
      });
      if (closeError) {
        summary.errors++;
        outcomes.push({ position_id: position.id, status: "not_closed", reason: "Position changed or close operation failed." });
        continue;
      }
      await ctx.supabaseAdmin.from("audit_events").insert({
        actor_user_id: null, event_type: "paper_position_auto_closed",
        details: { position_id: position.id, reason: exitReason, exit_price: exitPrice,
          source: "binance-spot-public", timeframe: "1h", observed_candle: latest.candle_open },
      });
      summary.closed++;
      outcomes.push({ position_id: position.id, status: "closed", reason: exitReason });
    }

    return reply({ status: summary.errors ? "degraded" : "healthy", completed_at: new Date().toISOString(),
      mode: "paper_only", source: "binance-spot-public", freshness_limit_hours: 3, summary, outcomes });
  } catch (error) {
    console.error("scheduled paper monitor error", error);
    return reply({ error: "Scheduled paper monitor failed." }, 500);
  }
}));
