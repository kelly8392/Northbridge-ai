import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, getStoredAccessCredentials } from "./activation";

export type MarketCandle = {
  candle_open: string;
  open: number | string;
  high: number | string;
  low: number | string;
  close: number | string;
  volume: number | string;
  is_final: boolean;
  source_key?: string | null;
  source_name?: string | null;
};

export type MarketTimeframeMetric = {
  timeframe: string; bars: number; latest_close: number; observed_at: string;
  change_pct: number; window_high: number; window_low: number; range_pct: number;
  average_range_pct: number; total_volume: number;
};

export type MarketInstrument = {
  id: string;
  symbol: string;
  asset_class: string;
  market_group: string;
  base_asset: string | null;
  quote_asset: string | null;
  market_status: "live" | "market_closed" | "delayed" | "degraded" | "feed_error" | "awaiting_data" | "provider_not_configured";
  timeframe_status: Record<string, "live" | "market_closed" | "delayed" | "degraded" | "feed_error" | "awaiting_data" | "provider_not_configured">;
  latest_1h: MarketCandle | null;
  latest_timeframes: Record<string, MarketCandle | null>;
  timeframe_metrics: Record<string, MarketTimeframeMetric | null>;
  chart_candles: Record<string, MarketCandle[]>;
};

export type MarketResearchOutput = {
  id: string;
  domain: string;
  subject_type: string;
  subject_name: string;
  symbol: string | null;
  timeframe: string | null;
  methodology_id: string;
  methodology_version: string;
  observed_at: string;
  expires_at: string | null;
  thesis: string;
  evidence: { id: string; kind: string; statement: string; sourceIds: string[] }[];
  counter_evidence: { id: string; kind: string; statement: string; sourceIds: string[] }[];
  uncertainty: string[];
  limitations: string[];
  invalidation_conditions: string[];
  quality_label: string;
  quality_rationale: string;
  published_at: string | null;
  sources: { source_key: string; publisher: string; url: string | null; published_at: string | null; retrieved_at: string; dataset_version: string | null }[];
};

export type OrderFlowSummary = {
  venue: string; market_type: string; symbol: string; observed_at: string | null; trade_count: number;
  buy_volume: number; sell_volume: number; delta: number; cumulative_delta: number;
  best_bid: number | null; best_ask: number | null; spread: number | null; depth_imbalance: number | null;
  price_footprint: { price: number; buy_volume: number; sell_volume: number; delta: number }[];
};

export type MarketOverview = {
  generated_at: string;
  data_status: "available" | "awaiting_market_data" | "provider_not_configured";
  instruments: MarketInstrument[];
  sources: { id: string; source_key: string; display_name: string; is_enabled: boolean; health?: { status: string; last_success_at: string | null; last_error: string | null; updated_at: string } | null }[];
  research: MarketResearchOutput[];
  order_flow: OrderFlowSummary | null;
  order_flow_perpetual: OrderFlowSummary | null;
};

export async function getPublicContent<T>(path: string): Promise<T> {
  const { accessToken, deviceId } = await getStoredAccessCredentials();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
    method: "GET",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "x-northbridge-session": accessToken,
      "x-northbridge-device": deviceId,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Content could not be loaded.");
  return payload as T;
}

export function getMarketOverview(): Promise<MarketOverview> {
  return getPublicContent<MarketOverview>("get-market-overview");
}

export async function postPublicContent<T>(path: string, body: unknown): Promise<T> {
  const { accessToken, deviceId } = await getStoredAccessCredentials();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
      "x-northbridge-session": accessToken,
      "x-northbridge-device": deviceId,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload as T;
}
