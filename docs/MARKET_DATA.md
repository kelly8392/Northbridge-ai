# Northbridge Market Data

## Initial public adapter

- Provider: Binance Spot public REST market-data endpoint.
- Instrument: BTCUSDT, explicitly spot market.
- Endpoint: `https://data-api.binance.vision/api/v3/klines`.
- Intervals: 1m, 5m, 15m, 1h, 4h and 1d.
- Per sync: latest 500 candles per interval.
- Authentication: none required for this public market-data endpoint.
- Trigger: owner-only `ingest-binance-market-data` Edge Function, exposed in the Admin workspace.
- Storage: `market_candles`, keyed by instrument, provider, timeframe and candle-open timestamp.
- Feed health: `market_feed_health` records healthy/degraded/offline status and last success/error.
- The adapter upserts candles, validates the source mapping and records an audit event.

## Important limitations

BTCUSDT from Binance Spot is not BTCUSDT perpetual futures, a broker CFD quote, or an Exness/Bybit execution price. Basis, spreads, trading hours and venue-specific prices can differ. The platform must display the provider and market type.

XAUUSD, EURUSD and GBPUSD are not yet connected to a live provider. Do not substitute a tokenised gold asset or daily reference rate and label it spot XAUUSD. The next provider integration must supply the correct intraday intervals and a licence that permits the data to be displayed to Northbridge members.

Twelve Data's Basic/free plan is documented for personal or internal use, not redistribution to customers or app users; a business licence is required for a member-facing commercial product. Provider selection must include licensing, refresh limits, historical depth, latency, data quality and total cost. See the provider's [pricing and licensing terms](https://twelvedata.com/pricing).

## Release gates

- Verify provider terms for member display/redistribution.
- Validate OHLC consistency, duplicates, timestamp alignment and candle finality.
- Monitor feed health and stale-data thresholds.
- Add historical backfill and scheduled ingestion.
- Keep paper trading and research separate from live broker execution.
