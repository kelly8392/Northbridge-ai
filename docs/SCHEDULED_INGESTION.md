# Scheduled market ingestion

## Schedule

Supabase Cron invokes the private scheduled-ingestion Edge Function every 15 minutes. A separate daily job removes cron run history older than seven days. The function is authenticated with a randomly generated 256-bit token stored in Supabase Vault; only its SHA-256 hash is stored in cron_job_secrets. The function is not an unauthenticated public ingestion endpoint. It also rate-limits requests to 20 per source IP in a 15-minute window.

## Sources and coverage

| Source | Data | Schedule |
|---|---|---|
| Binance Spot public API | BTCUSDT candles at 1m, 5m, 15m, 1h, 4h and 1d | Every 15 minutes |
| Binance Spot public API | BTCUSDT aggregated trades and one depth snapshot | Every 15 minutes |
| Binance USD-M Futures public API | BTCUSDT perpetual aggregated trades and one depth snapshot | Every 15 minutes |
| Federal Reserve RSS | Official press releases | Every 15 minutes |
| ECB RSS | Official press releases, speeches and interviews | Every 15 minutes |
| Bank of England RSS | Official news feed | Every 15 minutes |

News feed records retain the publisher URL, publisher name, headline, publication date, region and inferred market tags. The scheduled pipeline does not use Google News RSS because its feed terms restrict use to personal, non-commercial feed readers. GDELT remains deployed as a manual optional adapter, but shared-egress rate limiting makes it unreliable for scheduled ingestion.

## Storage and retention

- Candle data is upserted by instrument, provider, timeframe and candle-open time.
- Order Flow Spot and perpetual data are kept separate by venue, market type, symbol and exchange trade ID.
- Order Flow trades and book snapshots older than seven days are pruned during each scheduled run.
- News is deduplicated by provider and external ID. No broad news article body is copied; records retain metadata, short feed summaries and links to the original publisher.
- Each run writes feed-health, ingestion-run and audit records.

## Current limitations

- This is 15-minute REST snapshot ingestion, not a WebSocket tick stream.
- The only crypto instrument currently enabled is BTCUSDT. Gold, Forex broker feeds, other crypto symbols and other venues are not connected.
- Spot and USD-M perpetual Order Flow are exchange-specific and must not be described as consolidated global market flow.
- Official institutional RSS coverage is not a substitute for a licensed, broad financial-news provider.
- AI research-agent runs still require a configured model-provider secret and end-to-end validation.

## Verified deployment test — 31 December 2026

A manual invocation through the same Vault-backed pg_net path used by Supabase Cron returned HTTP 200 and an overall healthy result:
- 3,000 candle rows processed across six timeframes.
- 1,000 Spot and 1,000 USD-M perpetual aggregate trades received and inserted.
- 85 official RSS records received and inserted from the three institutional feeds.
- All three news feeds reported healthy.

The database subsequently contained market candles, market news, Order Flow trades and book snapshots. This verifies the ingestion pipeline, not a live trading feed or research-agent run.


### First actual cron execution — 31 December 2026, 02:15 UTC

Supabase Cron recorded job 1 as succeeded. The resulting pg_net response was HTTP 200 with overall status healthy. It processed 3,000 candles, received 1,000 Spot and 1,000 perpetual aggregate trades, and scanned 85 official RSS records; the 85 news records were already present, so the scheduled run inserted zero duplicates.

The post-run database counts were 3,016 market candles, 185 market-news records, 10,000 Order Flow trades and 10 book snapshots. The research-agent, Quant Lab dataset and dataset-chunk tables remained empty after the temporary Quant Lab E2E test was cleaned up.
