export type MetricCandle = {
  instrument_id: string; timeframe: string; candle_open: string;
  open: number | string; high: number | string; low: number | string; close: number | string;
  volume: number | string; is_final: boolean;
};
export type TimeframeMetric = {
  timeframe: string; bars: number; latest_close: number; observed_at: string;
  change_pct: number; window_high: number; window_low: number; range_pct: number;
  average_range_pct: number; total_volume: number;
};
export function buildTimeframeMetrics(candles: MetricCandle[], windowSize = 20): Map<string, TimeframeMetric> {
  const grouped = new Map<string, MetricCandle[]>();
  for (const candle of candles) {
    if (!candle.is_final) continue;
    const key = candle.instrument_id + "|" + candle.timeframe;
    const rows = grouped.get(key) ?? [];
    if (rows.length < windowSize) rows.push(candle);
    grouped.set(key, rows);
  }
  const result = new Map<string, TimeframeMetric>();
  const round = (value: number) => Math.round(value * 1_000_000) / 1_000_000;
  for (const [key, rows] of grouped) {
    if (!rows.length) continue;
    const latest = rows[0];
    const oldest = rows[rows.length - 1];
    const latestClose = Number(latest.close), oldestClose = Number(oldest.close);
    const highs = rows.map(row => Number(row.high)).filter(Number.isFinite);
    const lows = rows.map(row => Number(row.low)).filter(Number.isFinite);
    const closes = rows.map(row => Number(row.close)).filter(value => Number.isFinite(value) && value > 0);
    const volumes = rows.map(row => Number(row.volume)).filter(value => Number.isFinite(value) && value >= 0);
    if (!Number.isFinite(latestClose) || latestClose <= 0 || !Number.isFinite(oldestClose) || oldestClose <= 0 || !highs.length || !lows.length) continue;
    const high = Math.max(...highs), low = Math.min(...lows);
    const averageRangePct = rows.reduce((sum, row) => {
      const close = Number(row.close), range = Number(row.high) - Number(row.low);
      return sum + (Number.isFinite(close) && close > 0 && Number.isFinite(range) && range >= 0 ? range / close * 100 : 0);
    }, 0) / rows.length;
    result.set(key, {
      timeframe: latest.timeframe, bars: rows.length, latest_close: latestClose, observed_at: latest.candle_open,
      change_pct: round((latestClose / oldestClose - 1) * 100), window_high: high, window_low: low,
      range_pct: round((high - low) / latestClose * 100), average_range_pct: round(averageRangePct),
      total_volume: volumes.reduce((sum, value) => sum + value, 0),
    });
  }
  return result;
}
