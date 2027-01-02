export type FeedHealth = {
  status: string;
  updated_at?: string | null;
  last_success_at?: string | null;
  last_error?: string | null;
};
export type LatestCandle = { timeframe: string; candle_open: string };

const CANDLE_FRESHNESS_MS: Record<string, number> = {
  "1m": 20 * 60_000,
  "5m": 20 * 60_000,
  "15m": 45 * 60_000,
  "1h": 2 * 60 * 60_000,
  "4h": 8 * 60 * 60_000,
  "1d": 48 * 60 * 60_000,
};

export function classifyInstrumentMarketStatus(input: {
  hasEnabledMapping: boolean;
  feedHealth: FeedHealth[];
  latestCandles: LatestCandle[];
  nowMs?: number;
}): "provider_not_configured" | "market_closed" | "live" | "delayed" | "degraded" | "feed_error" | "awaiting_data" {
  const { hasEnabledMapping, feedHealth, latestCandles } = input;
  const now = input.nowMs ?? Date.now();
  if (!hasEnabledMapping) return "provider_not_configured";
  if (!feedHealth.length) return "awaiting_data";

  const statuses = feedHealth.map((row) => row.status);
  if (statuses.every((status) => status === "market_closed")) return "market_closed";

  const healthy = feedHealth.filter((row) => row.status === "healthy");
  if (healthy.length) {
    if (!latestCandles.length) return "awaiting_data";
    const healthFresh = healthy.some((row) => {
      const updatedAt = Date.parse(row.last_success_at ?? row.updated_at ?? "");
      return Number.isFinite(updatedAt) && now >= updatedAt - 60_000 && now - updatedAt <= 30 * 60_000;
    });
    const candleFresh = latestCandles.some((candle) => {
      const openedAt = Date.parse(candle.candle_open);
      const tolerance = CANDLE_FRESHNESS_MS[candle.timeframe];
      return Number.isFinite(openedAt) && tolerance !== undefined
        && now >= openedAt - 60_000 && now - openedAt <= tolerance;
    });
    if (healthFresh && candleFresh) return "live";
    return "delayed";
  }

  if (statuses.includes("delayed")) return "delayed";
  if (statuses.includes("degraded")) {
    const staleOnly = feedHealth.some((row) => row.status === "degraded"
      && row.last_error?.toLowerCase().includes("quote stale"));
    return staleOnly ? "delayed" : "degraded";
  }
  if (statuses.includes("offline")) return "feed_error";
  return "awaiting_data";
}
