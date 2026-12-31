export type OrderFlowTrade = { price: number | string; quantity: number | string; buyer_is_maker: boolean; event_time?: string };
export type OrderBookSnapshot = { bids: [string, string][]; asks: [string, string][]; event_time?: string; sequence_id?: number | null };
export function buildOrderFlowSummary(trades: OrderFlowTrade[], book: OrderBookSnapshot | null, bucketSize = 10) {
  let buyVolume = 0, sellVolume = 0;
  const footprint = new Map<number, { price: number; buy_volume: number; sell_volume: number; delta: number }>();
  for (const trade of trades) {
    const price = Number(trade.price), quantity = Number(trade.quantity);
    if (!Number.isFinite(price) || !Number.isFinite(quantity) || price <= 0 || quantity <= 0) continue;
    const isBuy = !trade.buyer_is_maker;
    if (isBuy) buyVolume += quantity; else sellVolume += quantity;
    const level = Math.round(price / bucketSize) * bucketSize;
    const row = footprint.get(level) ?? { price: level, buy_volume: 0, sell_volume: 0, delta: 0 };
    if (isBuy) row.buy_volume += quantity; else row.sell_volume += quantity;
    row.delta = row.buy_volume - row.sell_volume;
    footprint.set(level, row);
  }
  const bids = (book?.bids ?? []).slice(0, 20), asks = (book?.asks ?? []).slice(0, 20);
  const bidDepth = bids.reduce((sum, row) => sum + Number(row[1] || 0), 0);
  const askDepth = asks.reduce((sum, row) => sum + Number(row[1] || 0), 0);
  const bestBid = bids.length ? Number(bids[0][0]) : null;
  const bestAsk = asks.length ? Number(asks[0][0]) : null;
  return {
    trade_count: trades.filter(t => Number(t.price) > 0 && Number(t.quantity) > 0).length,
    buy_volume: buyVolume, sell_volume: sellVolume, delta: buyVolume - sellVolume,
    cumulative_delta: buyVolume - sellVolume, best_bid: bestBid, best_ask: bestAsk,
    spread: bestBid !== null && bestAsk !== null ? bestAsk - bestBid : null,
    depth_imbalance: bidDepth + askDepth > 0 ? (bidDepth - askDepth) / (bidDepth + askDepth) : null,
    observed_at: book?.event_time ?? trades[0]?.event_time ?? null,
    price_footprint: Array.from(footprint.values()).sort((a, b) => b.price - a.price).slice(0, 30),
    aggressor_side_method: "buyer_is_maker flag proxy",
    sample_window: "latest returned aggregated trades",
    book_sequence_id: book?.sequence_id ?? null,
  };
}
