import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-northbridge-session, x-northbridge-device",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

async function validateDevice(ctx: any, req: Request) {
  const token = req.headers.get("x-northbridge-session") ?? "";
  const deviceId = req.headers.get("x-northbridge-device") ?? "";
  if (token.length < 32 || deviceId.length < 16 || deviceId.length > 200) return null;
  const [tokenHash, deviceHash] = await Promise.all([sha256(token), sha256(deviceId)]);
  const { data: session, error } = await ctx.supabaseAdmin.from("device_sessions")
    .select("id,expires_at,revoked_at,device:license_devices!inner(id,device_hash,revoked_at,license:licenses!inner(scope,status,expires_at))")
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
  const scope = license.scope as string;
  if (!["full_ecosystem", "quant_lab"].includes(scope)) return { deviceId: device.id, allowed: false };
  return { deviceId: device.id, allowed: true };
}

function validateCandles(input: unknown) {
  if (!Array.isArray(input) || input.length < 2 || input.length > 20000) {
    throw new Error("A persistent dataset must contain between 2 and 20,000 candles.");
  }
  let previous = -Infinity;
  const candles = input.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`Candle ${index + 1} is invalid.`);
    const row = item as Record<string, unknown>;
    const time = typeof row.time === "string" ? Date.parse(row.time) : NaN;
    const open = Number(row.open), high = Number(row.high), low = Number(row.low), close = Number(row.close);
    const volume = row.volume === undefined ? undefined : Number(row.volume);
    if (!Number.isFinite(time) || time <= previous) throw new Error("Candle timestamps must be valid, ascending and unique.");
    previous = time;
    if (![open, high, low, close].every((n) => Number.isFinite(n) && n > 0)
      || high < Math.max(open, close, low) || low > Math.min(open, close, high)
      || (volume !== undefined && (!Number.isFinite(volume) || volume < 0))) {
      throw new Error(`Candle ${index + 1} has invalid OHLCV values.`);
    }
    return { time: new Date(time).toISOString(), open, high, low, close, ...(volume === undefined ? {} : { volume }) };
  });
  return candles;
}

Deno.serve(withSupabase({ auth: "none" }, async (req, ctx) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const access = await validateDevice(ctx, req);
    if (!access) return reply({ error: "A valid Northbridge device activation is required." }, 401);
    if (!access.allowed) return reply({ error: "Your licence does not include Quant Lab." }, 403);

    if (req.method === "GET") {
      const url = new URL(req.url);
      const datasetId = url.searchParams.get("dataset_id");
      if (!datasetId) {
        const { data, error } = await ctx.supabaseAdmin.from("quant_datasets")
          .select("id,name,symbol,timeframe,source_label,candle_count,start_time,end_time,content_sha256,created_at")
          .eq("device_id", access.deviceId).order("created_at", { ascending: false }).limit(50);
        if (error) throw error;
        return reply({ datasets: data ?? [] });
      }
      const { data: dataset, error: datasetError } = await ctx.supabaseAdmin.from("quant_datasets")
        .select("id,name,symbol,timeframe,source_label,candle_count,start_time,end_time,content_sha256,created_at")
        .eq("id", datasetId).eq("device_id", access.deviceId).maybeSingle();
      if (datasetError) throw datasetError;
      if (!dataset) return reply({ error: "Dataset not found." }, 404);
      const { data: chunks, error: chunksError } = await ctx.supabaseAdmin.from("quant_dataset_chunks")
        .select("chunk_index,candles").eq("dataset_id", dataset.id).order("chunk_index", { ascending: true });
      if (chunksError) throw chunksError;
      const rawCandles = (chunks ?? []).flatMap((chunk: any) => chunk.candles ?? []);
      if (rawCandles.length !== dataset.candle_count) return reply({ error: "Dataset integrity check failed. The stored candle count does not match." }, 409);
      const candles = validateCandles(rawCandles);
      if (await sha256(JSON.stringify(candles)) !== dataset.content_sha256) return reply({ error: "Dataset integrity check failed. The stored content fingerprint does not match." }, 409);
      return reply({ dataset, candles });
    }

    if (req.method === "POST") {
      const body = await req.json();
      const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
      const symbol = typeof body?.symbol === "string" ? body.symbol.trim().toUpperCase().slice(0, 32) : "";
      const timeframe = typeof body?.timeframe === "string" ? body.timeframe.trim().slice(0, 16) : "";
      if (!name || !symbol || !timeframe) return reply({ error: "Dataset name, symbol and timeframe are required." }, 400);
      const candles = validateCandles(body.candles);
      const serialized = JSON.stringify(candles);
      const hash = await sha256(serialized);
      const { data: dataset, error: insertError } = await ctx.supabaseAdmin.from("quant_datasets").insert({
        device_id: access.deviceId, name, symbol, timeframe, source_label: "user_csv",
        candle_count: candles.length, start_time: candles[0].time, end_time: candles[candles.length - 1].time,
        content_sha256: hash,
      }).select("id,name,symbol,timeframe,candle_count,start_time,end_time,content_sha256,created_at").single();
      if (insertError) throw insertError;
      try {
        const chunks = [];
        for (let i = 0; i < candles.length; i += 250) {
          chunks.push({ dataset_id: dataset.id, chunk_index: Math.floor(i / 250), candles: candles.slice(i, i + 250) });
        }
        const { error: chunkError } = await ctx.supabaseAdmin.from("quant_dataset_chunks").insert(chunks);
        if (chunkError) throw chunkError;
      } catch (error) {
        await ctx.supabaseAdmin.from("quant_datasets").delete().eq("id", dataset.id).eq("device_id", access.deviceId);
        throw error;
      }
      return reply({ saved: true, dataset }, 201);
    }
    return reply({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("quant datasets error", error);
    return reply({ error: error instanceof Error ? error.message : "Quant dataset request failed." }, 400);
  }
}));
