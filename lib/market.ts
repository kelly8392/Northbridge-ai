import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, getStoredAccessCredentials } from "./activation";

export type MarketCandle = {
  candle_open: string;
  open: number | string;
  high: number | string;
  low: number | string;
  close: number | string;
  volume: number | string;
  is_final: boolean;
};

export type MarketInstrument = {
  id: string;
  symbol: string;
  asset_class: string;
  base_asset: string | null;
  quote_asset: string | null;
  latest_1h: MarketCandle | null;
};

export type MarketOverview = {
  generated_at: string;
  data_status: "available" | "awaiting_market_data" | "provider_not_configured";
  instruments: MarketInstrument[];
  sources: { id: string; source_key: string; display_name: string; is_enabled: boolean }[];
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
