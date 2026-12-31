# Northbridge Order Flow

## Initial venue adapter

- Venue: Binance.
- Market type: Spot.
- Instrument: BTCUSDT only.
- Trade endpoint: public aggregated trades.
- Book endpoint: public depth snapshot.
- Trigger: owner-only `ingest-binance-order-flow` Edge Function.
- Storage: `order_flow_trades`, `order_book_snapshots` and `order_flow_sync_runs`.
- Member output: latest 1,000 stored aggregated trades, buy/sell volume, delta, sample-window cumulative delta, $10 price buckets, best bid/ask, spread and top-20-level depth imbalance.

## Interpretation rules

- Binance's `buyer is maker` flag is used as an aggressor-side proxy. It is not a universal or perfect buyer/seller identity.
- The displayed cumulative delta is for the returned sample window, not a lifetime or session-wide CVD series.
- A REST depth snapshot is a point-in-time book, not a historical order-book stream.
- One exchange is not the consolidated global market.
- Binance Spot BTCUSDT data must not be labelled as BTC perpetuals, broker CFD quotes, XAUUSD or global Forex order flow.

## Remaining work

- Add a persistent WebSocket stream and historical depth reconstruction.
- Add venue-specific crypto futures feeds separately from spot.
- Select licensed institutional feeds for Forex and OTC Gold, with venue and market-type labels.
- Add robust imbalance/absorption validation, replay, latency monitoring and feed-gap detection.
- Validate footprint bucket sizing per instrument and price scale.
