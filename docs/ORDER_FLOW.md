# Northbridge Order Flow

## Current venue adapters

- Venue: Binance public endpoints.
- Market types: Spot and USD-M perpetual, stored and queried separately.
- Initial instrument: BTCUSDT.
- Trade endpoints: Spot `/api/v3/aggTrades`; USD-M perpetual `/fapi/v1/aggTrades`.
- Book endpoints: Spot `/api/v3/depth`; USD-M perpetual `/fapi/v1/depth`.
- Trigger: a private Vault-authenticated Supabase Cron job runs the scheduled-ingestion Edge Function every 15 minutes. The owner-only `ingest-binance-order-flow` Edge Function remains available for manual Spot/perpetual syncs.
- Storage: `order_flow_trades`, `order_book_snapshots` and `order_flow_sync_runs`, keyed by venue, market type, symbol and trade ID.
- Member output: separate Spot and perpetual summaries for BTCUSDT, each based on the latest 1,000 stored aggregate trades and latest book snapshot.

## Interpretation rules

- Binance's `buyer is maker` flag is used as an aggressor-side proxy. It is not a universal or perfect buyer/seller identity.
- The displayed cumulative delta is for the returned sample window, not a lifetime or session-wide CVD series.
- A REST depth snapshot is a point-in-time book, not a historical order-book stream. Scheduled snapshots are sampled every 15 minutes.
- One exchange is not the consolidated global market.
- Spot and USD-M perpetual summaries must remain separate. Neither is a consolidated crypto market; neither represents broker CFD quotes, XAUUSD or global Forex order flow.
- USD-M perpetual summary does not yet include funding rates, open interest, liquidation streams or cross-exchange positioning.

## Remaining work

- Add a persistent WebSocket stream and historical depth reconstruction.
- Add additional exchange and symbol adapters, retaining venue and market-type separation.
- Select licensed institutional feeds for Forex and OTC Gold, with venue and market-type labels.
- Add robust imbalance/absorption validation, replay, latency monitoring and feed-gap detection.
- Validate footprint bucket sizing per instrument and price scale.
