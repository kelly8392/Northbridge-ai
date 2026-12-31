# Northbridge — 31 December 2026 Development Sprint Audit

This note records verified repository, CI, Supabase and Vercel findings from the 31 December 2026 sprint. It separates code that exists from workflows that have actually been exercised.

## Work completed during this sprint

- Reconciled six migration-history entries (20261231000100 through 20261231000600) after verifying their corresponding schema changes were already present in the live Supabase database. No schema migration SQL was rerun. Supabase now reports 13 recorded migrations.
- Confirmed all 26 public tables have RLS enabled and that anon and authenticated have no direct table grants.
- Updated the Windows packaging artifact name to use Electron Builder's supported arch macro, with a separate portable artifact name. Commit: 7660cdf31b964f08d6ee206ae9ca108683b4fe62 on platforms/desktop-windows.
- Updated the desktop branch's Android SDK setup action to android-actions/setup-android@v4, avoiding the deprecated tools package. Commit: ab37919713567093dff0e2d3bdcff9a6d7631bbf on platforms/desktop-windows.

## Current verified state

### Android and shared app
- Main-branch mobile checks run #197 passed.
- Main-branch Android APK workflow run #25 passed.
- These CI results do not prove physical-device installation or end-to-end activation.

### Desktop
- The desktop web export has passed on main.
- The Windows branch's latest recorded CI run #4 failed: Android setup requested the deprecated SDK tools package, and Windows packaging failed because the target macro is not supported in the artifact-name template.
- Both configuration causes have been corrected in commits above, but the corrected branch has not yet produced a new verified CI run.
- No verified Windows installer artifact is currently established by this audit.

### Market data and Order Flow
- Binance Spot BTCUSDT candle, aggregated-trade and order-book ingestion Edge Functions are deployed.
- GDELT news ingestion Edge Function is deployed.
- The Binance source is enabled, but feed health is not_configured.
- Current database counts at audit time: 0 market candles, 0 market-news records, 0 order-flow trades and 0 order-book snapshots.
- The current Order Flow adapter is Binance Spot BTCUSDT REST ingestion, not continuous streaming and not consolidated Forex/Gold order flow.

### Quant Lab
- Historical CSV parsing, validation, MSNR annotation and deterministic backtesting are implemented.
- The current app keeps imported CSV candles in screen state. Reusable persistent dataset storage and an end-to-end historical-data pipeline are not complete.

### Research and AI
- Research job/agent schema and the deployed worker and research Edge Functions exist.
- The live project has no entries in Supabase Vault at audit time, so no OpenAI provider secret is configured there.
- There are no research-agent run records. A cancelled internal worker-claim validation job is not a completed research run.
- A real source-grounded research job and its three-agent workflow remain unverified.

### Security
- All 26 public tables have RLS enabled; direct table grants to anon and authenticated were absent at audit time.
- Supabase security checks report leaked-password protection disabled.
- Activation abuse/rate limiting, transactional device-limit enforcement, secure desktop HttpOnly sessions and full end-to-end permission testing remain release blockers.

### Deployment
- Vercel production deployment is READY for the Northbridge project.
- The inspected production deployment points to commit be208291533ef454ff66f5634f9d1d34f84ad9aa, while main had advanced to d7ff938aba3747ddd0d2de5ccd2868ca0fa6d4d4 at audit time.
- This audit did not promote or redeploy production. The latest tested commit must be confirmed before promotion.

## Next actions

1. Run and verify the corrected Windows branch CI; capture installer artifacts.
2. Add a secure, owner-authorized ingestion trigger or scheduler and run the Binance/GDELT ingestion once; verify stored rows and feed-health updates.
3. Add persistent Quant Lab datasets and connect imported candles to the existing backtester and research job pipeline.
4. Expand Order Flow only with clearly labelled venue-specific feeds; add streaming and historical depth only after their sequence and retention semantics are tested.
5. Configure the OpenAI secret through the Supabase dashboard/secure secret manager, then run and validate a real research job with adversarial review and human approval.
6. Enable leaked-password protection, complete activation abuse controls and desktop session hardening, and run Android/desktop end-to-end tests.
7. Verify the exact tested Vercel commit before any production promotion.

## Release rule

Do not mark a component production-complete merely because its screen, database table or Edge Function exists. Require a successful end-to-end test with current data, correct permissions, recorded outputs and a verified release artifact.


## Follow-up implementation — 31 December 2026

The following changes were made after the initial audit. They supersede the earlier Quant Lab, Order Flow and activation-rate-limit status above where noted.

### Quant Lab persistence
- Added `quant_datasets` and `quant_dataset_chunks` with device ownership, RLS, no direct anon/authenticated table grants and service-role-only data access.
- Added the `quant-datasets` Edge Function. It validates the active device session and Quant Lab licence scope, validates ascending OHLCV candles, stores 250-candle chunks, and checks the content fingerprint and row count when loading.
- Connected the Research screen to save and reload datasets. Persistent imports are capped at 20,000 candles. Backtest-run history, dataset deletion/versioning and provider-driven historical imports remain outstanding.
- Applied migration `20261231015240_quant_dataset_persistence`; its repository filename now matches the hosted migration history.
- Deployed `quant-datasets` as ACTIVE version 1.

### Order Flow
- Extended the owner-triggered Binance adapter to keep Spot and USD-M perpetual BTCUSDT trades and book snapshots separate.
- Added a market-type selector in the owner admin workspace and a distinct perpetual summary in Market Intelligence.
- Deployed `ingest-binance-order-flow` version 2 and `get-market-overview` version 8.
- This remains REST snapshot ingestion, not a WebSocket stream. Funding, open interest, liquidations, other symbols, other venues, OTC Gold and Forex feeds are not connected. Production tables still contained zero order-flow rows at the follow-up check.

### Activation security
- Added an atomic, service-role-only activation rate-limit RPC and hashed rate-limit buckets. The deployed activation endpoint now limits attempts to 5 per device and 20 per source IP in a 15-minute window.
- Verified the database function sequentially: attempts 1–5 allowed, attempt 6 blocked. Test rows were removed.
- Confirmed `claim_license_device` locks the licence row and enforces the device cap transactionally; execute permission is restricted to service_role.
- Applied migration `20261231015341_activation_rate_limits`; the repository filename now matches hosted migration history.
- Deployed `activate-device` as ACTIVE version 4.
- Supabase leaked-password protection remains disabled. Web credentials remain in browser session storage rather than a tested HttpOnly-cookie gateway. Physical-device and full permission tests remain pending.

### Hosted schema and data checks
- Supabase now records 15 migrations, including the two follow-up migrations.
- The three new tables have RLS enabled. Direct SELECT privileges for anon and authenticated are false; service_role SELECT is true.
- Current data counts remain zero for market candles, market news, order-flow trades, order-book snapshots, research-agent runs, Quant Lab datasets and Quant Lab chunks. A successful function deployment is not evidence that ingestion or a user workflow has completed.

### CI and release status
- Changes are collected in [Pull Request #3](https://github.com/kelly8392/Northbridge-ai/pull/3).
- A clean mobile-check workflow run is still pending; earlier runs were cancelled while the branch was being updated, and one earlier run remained stuck in progress.
- Vercel reported deployment rate-limited for 24 hours. No new production deployment or promotion was performed.
- The OpenAI research secret is still not configured in Supabase Edge Function secrets. No real multi-agent research run has been completed.
- The Windows desktop build fix still requires a fresh successful CI run and installer artifact.



## Follow-up implementation — scheduled ingestion, 31 December 2026

This section supersedes the earlier zero-data and no-scheduler status above.

### Scheduled ingestion
- Enabled Supabase pg_cron and pg_net.
- Added a Vault-generated 256-bit scheduled-ingestion token. The raw token is stored in Supabase Vault; only its SHA-256 hash is stored in a private table. The scheduled Edge Function validates the custom header before any ingestion.
- Active cron jobs: market ingestion every 15 minutes; cron run-history cleanup daily.
- The scheduled function ingests BTCUSDT Spot candles across six timeframes, separate Binance Spot and USD-M perpetual aggregated trades/depth snapshots, and official RSS from the Federal Reserve, ECB and Bank of England.
- GDELT was not selected for the scheduled path because the shared egress IP repeatedly received 429 rate-limit responses. Google News RSS was rejected because its feed terms restrict it to personal, non-commercial readers. Official institutional feeds were tested successfully.
- The shared official RSS adapter and owner-triggered ingest-official-news function are deployed. The Research/owner UI now calls the official news adapter rather than relying on GDELT.

### End-to-end ingestion verification
A manual request was sent through the same Vault-backed pg_net route used by the active cron job. The scheduled-ingestion function returned HTTP 200 with overall status healthy:
- 3,000 candle rows processed across six timeframes.
- 1,000 Spot and 1,000 USD-M perpetual aggregate trades received and inserted.
- 85 official RSS records received and inserted from the three feeds.
- All three official feeds reported healthy.

Follow-up table counts:
- market_candles: 3,007
- market_news: 185
- order_flow_trades: 8,000
- order_book_snapshots: 8
- research_agent_runs: 0
- quant_datasets: 0
- quant_dataset_chunks: 0

### Remaining release blockers
- No continuous WebSocket tick/order-book stream; the scheduled pipeline is a 15-minute REST snapshot.
- Only BTCUSDT is enabled. Gold and Forex broker feeds, additional crypto symbols and additional venues are not connected.
- The official RSS sources are institutional announcements, not a broad licensed financial-news service.
- No model-provider secret has been configured and no real AI research-agent run has completed.
- Quant Lab persistence is deployed, but no user dataset has yet been saved and reloaded end-to-end.
- Physical Android/Windows device tests remain pending. Vercel was rate-limited for 24 hours and production was not promoted.


### Quant Lab persistence end-to-end verification

A temporary Quant Lab licence/device session was created and used against the deployed quant-datasets Edge Function. The save request returned HTTP 200; the subsequent load request returned HTTP 200 with all 50 BTCUSDT 1-minute candles and passed the stored SHA-256 content-fingerprint check. The temporary dataset, chunks, licence, device, session and response records were deleted. This validates server-side save/load and licence/device scoping; a real customer UI session on physical Android/desktop remains pending.


### First scheduled cron run confirmed

At 02:15 UTC on 31 December 2026, Supabase Cron recorded the scheduled-ingestion job as succeeded. Its pg_net response was HTTP 200 and overall status healthy. It processed 3,000 candles, received 1,000 Spot and 1,000 perpetual aggregate trades, and scanned 85 official RSS records without creating duplicates. Post-run counts were 3,016 candles, 185 news records, 10,000 Order Flow trades and 10 book snapshots. All 30 public tables retained RLS, with no direct anon/authenticated SELECT grants.


### Market Intelligence API end-to-end verification

A temporary Market Intelligence licence/device session was used to call the deployed get-market-overview endpoint. It returned HTTP 200 with BTCUSDT candles across all six timeframes, timeframe metrics, a Binance Spot Order Flow summary and a separate USD-M perpetual Order Flow summary. EURUSD, GBPUSD and XAUUSD correctly remained without fabricated prices because no provider feeds are configured for them.

The same temporary session was then used to call list-market-content for the news section. It returned HTTP 200 and published news records. The temporary licence, device, session and HTTP response records were deleted afterwards.
