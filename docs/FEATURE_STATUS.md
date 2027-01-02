# Northbridge AI — Blueprint & Feature Availability Register

**Last audited:** 2 January 2027 (latest CI and deployment audit)  
**Repository:** https://github.com/kelly8392/Northbridge-ai  
**Purpose:** Source of truth for what exists, what is connected, what has passed a real test, and what remains planned.

## Status legend

- **[AVAILABLE]** Implemented and verified for the exact capability described.
- **[IN PROGRESS]** Partially implemented, with known work remaining.
- **[AWAITING VERIFICATION]** Code or deployment exists, but an end-to-end test has not passed.
- **[BLOCKED]** Cannot currently operate because a required credential, provider, quota, device, or external dependency is unavailable.
- **[NOT AVAILABLE]** Not implemented or not connected.
- **[REGISTERED ONLY]** Listed in the catalogue, but no validated live feed/candle coverage is recorded.

A feature is not AVAILABLE merely because a file, screen, database table, or deployed function exists. Implemented, deployed, connected, tested and production-ready are separate states.

## 1. Product blueprint

Northbridge AI is a private, Android-first market-intelligence and trading-research workspace:

1. Market Explorer and chart intelligence.
2. Fundamental news and economic-event awareness.
3. Quantitative research and deterministic strategy testing.
4. Validated, administrator-controlled signals.
5. Education, trade journal and member support.
6. Owner administration, licensing, security and notifications.

**Operating boundary:** The AI research layer may explain sourced evidence, research outputs, validated signals, education material and journal patterns. AI models must not invent market prices, independently originate trade signals, set position sizes or risk limits, or place/execute trades. Any future execution capability requires separate authorisation, engineering, safeguards and testing. It is not currently available.

## 2. Market catalogue and live data

The database catalogue contains **66 instruments**. Catalogue presence is not proof of a live feed.

| Market group | Registered | Current availability |
|---|---:|---|
| Forex | 16 | **[AVAILABLE]** Dynamic Biquote catalogue sync mapped 55 instruments and imported candles across six timeframes; per-symbol health shows 16 healthy and 39 market-closed at the latest successful sync. Current market-open freshness still varies by instrument. |
| Precious metals | 5 | **[AVAILABLE]** Biquote catalogue and OHLC ingestion cover registered metals where mapped; market-closed and live states remain per-symbol. |
| Crypto | 17 | **[IN PROGRESS]** All 17 registered symbols now have stored Binance Spot candles across six configured timeframes. |
| Indices | 9 | **[REGISTERED ONLY]** No candle rows in the audit. |
| Stocks | 10 | **[REGISTERED ONLY]** No candle rows in the audit. |
| Energy and commodities | 9 | **[REGISTERED ONLY]** No candle rows in the audit. |
| **Total** | **66** | |

### Symbols with candle rows in the database audit

- **Crypto (17 with stored candles):** ADAUSDT, AVAXUSDT, BCHUSDT, BNBUSDT, BTCUSDT, DASHUSDT, DOGEUSDT, DOTUSDT, ETHUSDT, GRAMUSDT, HYPEUSDT, LINKUSDT, LTCUSDT, SOLUSDT, SUIUSDT, TRXUSDT, XRPUSDT.
- **GRAMUSDT:** 600 stored candles across 1m, 5m, 15m, 1h, 4h and 1d; latest candle open at 11:15 UTC on 2 January 2027.
- **Forex (2):** EURUSD, GBPUSD.
- **Precious metals (1):** XAUUSD.

The latest database audit found **56 distinct instruments with final candle rows** and **63,298 final candle rows** across six timeframes. Binance Spot contributes 22,956 rows across 17 crypto instruments. Biquote contributes 40,342 rows across 55 mapped instruments; its latest successful sync classified 16 instruments healthy and 39 as market-closed (weekend/session status), with no feed errors. The 55 Biquote mappings include overlaps with Binance symbols, hence 56 distinct instruments overall. This is stored OHLC coverage, not a claim of 56 simultaneous live quotes, complete history or executable prices. The app must show source, timestamp, timeframe freshness and provider health before describing a market as live.

### Market data components

- Instrument registry and multi-market catalogue: **[AVAILABLE]**
- Market Explorer category selection/search: **[AVAILABLE]**
- Binance crypto candle ingestion: **[AVAILABLE]** scheduled ingestion verified for all 17 currently supported registered USDT Spot symbols across six timeframes; manual owner-triggered endpoint version 8 and scheduled per-instrument health reporting are deployed.
- EURUSD/GBPUSD stored candle coverage: **[AWAITING VERIFICATION]** current provider freshness and sustained ingestion.
- XAUUSD stored candle coverage: **[AWAITING VERIFICATION]** current provider freshness and sustained ingestion.
- Binance Spot and USD-M perpetual order-flow snapshots: **[AVAILABLE]** as periodic REST snapshots, not a real-time WebSocket feed.
- Broad multi-venue order flow: **[NOT AVAILABLE]**
- Biquote multi-market discovery/ingestion: **[AVAILABLE]** first successful sync mapped 55 registered instruments, imported 40,342 final candles across six timeframes, and wrote per-instrument health (16 healthy, 39 market-closed). Sustained repeatability and current live freshness remain under monitoring.
- Indices, stocks, energy and wider commodities live providers: **[IN PROGRESS]** Biquote supports a wider catalogue, but registered symbols must be matched and validated before they can be shown as available.
- All-market live streaming: **[NOT AVAILABLE]**
- Multi-timeframe charts and OCL display: **[IN PROGRESS]** UI exists; Android rendering and data freshness still need verification.
- Per-instrument/per-timeframe freshness classification: **[AWAITING VERIFICATION]** classifier and UI are committed; `get-market-overview` Edge Function version 22 reads the new `market_instrument_feed_health` table and exposes per-timeframe status. Authenticated endpoint behaviour and representative instrument states still require live integration tests.
- Full Alchemist/MSNR interpretation: **[IN PROGRESS]** current OCL helper is an approximation, not a complete implementation of the full methodology.

### Market display rules

- Never generate or fill missing OHLCV values.
- Show PROVIDER NOT CONFIGURED, AWAITING DATA, DELAYED, MARKET CLOSED, DEGRADED or OFFLINE as applicable.
- A registered symbol with no candles is not a live market.
- A successful provider check with zero new records is not automatically a provider failure.
- Show source and last successful update time wherever practical.

## 3. Fundamental news and event awareness

- Official institutional/economic RSS ingestion (Federal Reserve, ECB, Bank of England, U.S. BLS and BEA): **[AVAILABLE]** five public official feeds returned 137 articles and inserted 52 new records at 11:30 UTC; the 11:45 check returned 137 with zero new records and healthy status.
- GDELT ingestion: **[IN PROGRESS]** deployed with a one-hour cooldown; latest provider check returned HTTP 429 and remains offline.
- News status endpoint: **[AWAITING VERIFICATION]** deployed version 6 distinguishes new news, no new news after a successful check, and provider-check failure; authenticated member-client response still needs testing.
- In-app news status/provider timestamps: **[AVAILABLE]** in source; Android end-to-end verification pending.
- Member news notifications: **[AWAITING VERIFICATION]** event creation and dispatch code deployed; real member-device receipt not confirmed.
- Verified U.S. BLS economic release calendar: **[AVAILABLE]** 73 scheduled events imported successfully at 11:45 UTC with source timezone conversion and cancellation tracking. Event impact remains explicitly unrated; this is not a global calendar.
- Official holiday calendar integration: **[NOT AVAILABLE]**
- Broad licensed financial-news provider: **[NOT AVAILABLE]**
- News-to-instrument impact mapping with cited evidence: **[IN PROGRESS]**
- Automatic provider check for new/no-new/provider-error state: **[AVAILABLE]** through the status endpoint, subject to provider reliability.

**Important:** “No new news found” means a checked provider returned no newly inserted items. It does not mean there are no market-moving events anywhere. The BLS calendar currently covers U.S. labor releases only. Until broader official calendars and holiday sources are integrated, the app must not claim there is no economic news or holiday globally.

## 4. AI and research blueprint

### Current AI responsibilities

| Agent / responsibility | Status |
|---|---|
| Evidence extractor | **[AVAILABLE]** Completed successfully in two recorded three-stage runs; evidence quality remains limited by the narrow sample. |
| Adversarial reviewer | **[AVAILABLE]** Completed successfully in two recorded three-stage runs; wider adversarial coverage is being added in the eleven-agent pipeline. |
| Research synthesizer | **[AVAILABLE]** Completed successfully in two recorded three-stage runs; synthesis quality remains constrained by source coverage. |
| News/report explainer | **[IN PROGRESS]** News data/status exists; research explainer needs repeatability and member-facing verification. |
| Validated signal explainer | **[AWAITING VERIFICATION]** Must only explain a deterministic, validated signal. |
| Education tutor | **[AWAITING VERIFICATION]** Deployed; member end-to-end test and full source-material grounding remain outstanding. |
| Trade-journal reviewer | **[AWAITING VERIFICATION]** Deployed; real member journal review test remains outstanding. |
| Member support assistant | **[IN PROGRESS]** Licence/support foundation exists; full workflow not verified. |
| Eleven-agent autonomous research network | **[IN PROGRESS]** Eleven unique specialist roles are implemented and deployed in worker version 19; live end-to-end runtime validation is still in progress. |

### Research pipeline audit

- Research job queue and worker: **[AVAILABLE]** infrastructure deployed.
- Real stored Binance order-flow test job: **[AVAILABLE]** one end-to-end run completed using the previous hosted AI provider; output remains a draft and its limited evidence scope is explicitly marked low quality.
- Successful end-to-end AI research run: **[AVAILABLE]** two successful three-stage previous hosted-model runs confirm repeatability; an eleven-agent runtime test is now in progress.
- Published research output from that test: **[NOT AVAILABLE]**; the successful output remains a private draft.
- Autonomous trade-signal generation by AI: **[NOT AVAILABLE]** and prohibited by the product boundary.
- Research must remain private/draft until evidence, citations, reviewer checks and publication permissions pass.

**Current state:** Two three-stage runs using the previous hosted AI provider completed successfully and produced private, low-quality drafts from narrow Binance BTCUSDT aggregate-trade samples. The deployed eleven-agent pipeline now adds data-quality, regime, price-structure, liquidity/order-flow, volatility, fundamental/news, cross-asset and risk-scenario specialists between extraction, adversarial review and synthesis. The live eleven-agent test is progressing through the stages; no result is published or treated as a signal.

## 5. Quantitative Lab and deterministic signals

- Deterministic OHLCV backtest engine: **[AVAILABLE]** core implemented; automated engine tests previously passed.
- Next-bar entry simulation, stop/target exits, spread, slippage, commission and performance metrics: **[AVAILABLE]** in the engine.
- CSV dataset import and validation: **[AVAILABLE]**
- Private device-bound dataset library: **[AVAILABLE]** with documented per-dataset limits.
- Persistent backtest reports/history: **[NOT AVAILABLE]**
- Provider-sourced historical datasets: **[NOT AVAILABLE]**
- Dataset deletion/versioning: **[NOT AVAILABLE]**
- MSNR/Alchemist Quant Lab integration: **[IN PROGRESS]** analyst-annotated implementation exists; full methodology validation outstanding.
- Signal entry-zone, stop-loss, TP1/TP2 and minimum 1:2 TP1 risk/reward validation: **[AVAILABLE]** in the admin validation path.
- Signal publication: **[IN PROGRESS]** administrator-controlled workflow exists; no successful live publication verified in this audit.
- Member signal display: **[AWAITING VERIFICATION]**
- Signal outcome tracking/performance analytics: **[NOT AVAILABLE]**
- Broker connection: **[NOT AVAILABLE]**
- Live order execution: **[NOT AVAILABLE]**

No signal should appear as active unless it comes from a validated deterministic rule and passes configured risk checks. AI can explain it, not create it.

## 6. Education, journal and member workspace

- Licence-gated member dashboard/department navigation: **[AWAITING VERIFICATION]** physical-device activation and full member journey remain untested.
- Education course/lesson metadata and admin publishing: **[AVAILABLE]** backend functions deployed; member end-to-end test pending.
- Hosted education resource links: **[AVAILABLE]**
- Direct PDF/video upload and managed media library: **[NOT AVAILABLE]**
- AI tutor: **[AWAITING VERIFICATION]** full member and content-grounding test pending.
- Trade journal backend: **[AWAITING VERIFICATION]** deployed functions exist; complete member flow not verified.
- AI journal review: **[AWAITING VERIFICATION]** deployed, but no successful member review confirmed.
- Member portfolio analytics: **[AWAITING VERIFICATION]** end-to-end validation required.
- In-app notification centre/preferences: **[AWAITING VERIFICATION]** code and backend deployed; physical-device test pending.
- Push token registration/remote push delivery: **[AWAITING VERIFICATION]** no real device token or delivery receipt confirmed.
- Notification triggers for new news, activated signals and account activation: **[AVAILABLE]** database trigger/dispatch infrastructure deployed; actual recipient delivery remains unverified.

## 7. Owner administration, licensing and security

- Owner-issued activation licences: **[IN PROGRESS]** backend and UI foundation exist; owner login and activation require physical-device testing.
- Device-bound member sessions: **[AVAILABLE]** server-side validation deployed; end-to-end revocation/expiry tests still required.
- Server-side owner/admin authorisation: **[AVAILABLE]** owner checks remain server-side on privileged management functions.
- RLS and service-role separation: **[AVAILABLE]** deployed for audited notification tables and core backend design; continue per-table review.
- Activation abuse limits: **[AVAILABLE]** transactional device and source-IP limits implemented; alerting and concurrency tests remain.
- Full physical-device security test: **[NOT AVAILABLE]**
- Security monitoring/alerting: **[IN PROGRESS]**
- Public self-registration: **[NOT AVAILABLE]** intentionally excluded from the private licensing model.

Never place service-role keys, AI provider credentials, broker secrets or other privileged credentials in the mobile bundle or Git repository.

## 8. App platforms, themes and release

- Expo Android/iOS codebase: **[AVAILABLE]** project foundation exists.
- Desktop web export: **[AVAILABLE]** automated export check previously passed.
- Windows/macOS packaged desktop application: **[IN PROGRESS]** packaging configuration exists; release verification remains.
- Android APK artifact: **[AVAILABLE]**. Latest preview build run `53291533825` completed successfully from commit `531ff567995f4e1320b8de8ef516b3c0a15a1cb5`; it includes the news calendar screen and owner-side manual news/calendar sync action. [Download the preview APK](https://expo.dev/artifacts/eas/b3z3DhMtpyZzTMZmBEC8dITy0j4Xo6COzRwQt2qrxXg.apk). Physical-device installation and end-to-end verification remain **[NOT AVAILABLE]**.
- APK installed/tested on physical Android: **[NOT AVAILABLE]**
- Light/Dark/System theme across every screen: **[IN PROGRESS]** not verified end-to-end, including login, activation and admin.
- Persisted theme preference: **[AWAITING VERIFICATION]**
- Final light/dark screenshots from a real installed app: **[NOT AVAILABLE]**

A cloud build passing is not the same as a working app on a physical phone. Do not call the release production-ready until installation, login, navigation, charts, notifications and security flows have been tested on-device.

## 9. Notification delivery checklist

1. Install latest APK on a physical Android device: **[NOT AVAILABLE]**
2. Sign in with a valid member licence: **[AWAITING VERIFICATION]**
3. Grant Android notification permission: **[AWAITING VERIFICATION]**
4. Confirm a push token is stored for that device: **[AWAITING VERIFICATION]**
5. Create a new eligible event (news item, activated signal or activation event): **[AWAITING VERIFICATION]**
6. Confirm in-app notification appears: **[AWAITING VERIFICATION]**
7. Confirm Expo accepts push and returns a ticket: **[AWAITING VERIFICATION]**
8. Confirm handset delivery receipt/notification: **[AWAITING VERIFICATION]**
9. Confirm read/unread and preference controls: **[AWAITING VERIFICATION]**

Expo acceptance of a push request is not proof that the handset displayed the notification.

## 10. Delivery priorities

| Priority | Work item | Status |
|---|---|---|
| P0 | Repeat the successful the previous hosted AI provider research run and broaden evidence coverage | **[IN PROGRESS]** |
| P0 | Install latest APK and test on physical Android | **[AWAITING VERIFICATION]** |
| P0 | Verify member login, licence activation and owner login on device | **[AWAITING VERIFICATION]** |
| P0 | Complete real push notification test | **[AWAITING VERIFICATION]** |
| P1 | Verify candle freshness/provider health for every displayed instrument | **[IN PROGRESS]** |
| P1 | Validate expanded Biquote coverage across Forex, metals, indices, stocks and commodities | **[IN PROGRESS]** |
| P1 | Extend the verified calendar beyond the U.S. BLS feed and add an official holiday provider | **[IN PROGRESS]** |
| P1 | Complete theme persistence across every screen | **[IN PROGRESS]** |
| P1 | Validate AI tutor and journal review with a real member session | **[AWAITING VERIFICATION]** |
| P2 | Persistent Quant Lab reports and dataset lifecycle management | **[NOT AVAILABLE]** |
| P2 | Broader licensed news and multi-venue order-flow sources | **[NOT AVAILABLE]** |
| P2 | Full Alchemist/MSNR methodology implementation and validation | **[IN PROGRESS]** |
| P2 | Complete and repeatably validate the eleven-agent research pipeline | **[IN PROGRESS]** |
| P3 | Broker linking and execution functionality | **[NOT AVAILABLE]**; requires separate approval, safeguards and testing. |

## 11. Audit and status-change rules

- Every status change must include evidence: test name, environment, timestamp and result.
- Keep implemented, deployed, connected, tested and production-ready as separate concepts.
- A successful TypeScript build is not evidence that a backend workflow works.
- A database row is not evidence that a provider is currently healthy.
- An Expo push ticket is not evidence of handset delivery.
- A queued research job is not evidence of a successful AI run.
- Re-audit after material deployments and at least once per release.


## 12. Latest execution evidence (2 January 2027)

- GitHub Actions run `53284036418` for commit `0757f07fad94dc69b6d1b419b10ddee976aec746`: **success**. TypeScript check, backtest engine tests and desktop web export all completed successfully.
- GitHub Actions run `53284022102` for commit `5a9c0e324f842237b4271333c06ef47690fe9568`: **success**.
- Supabase `get-market-overview` Edge Function: deployed version **22**. The deployed bundle reads per-instrument feed-health records and returns per-timeframe freshness states.
- Supabase security audit still reports leaked-password protection disabled. This is an owner-controlled Auth setting and remains a release warning. RLS-enabled tables with no policies require table-by-table review; no blanket policies were added because that could expose private data.
- Deployment verification confirms version 22 and the expected per-instrument health query and freshness helper are stored by Supabase. Authenticated endpoint integration, device-session cases and live market-state validation remain outstanding; deployment alone is not a passing end-to-end test.
- GitHub Actions run `53288702419` for commit `8ee6c07138d7a1eecc682c26b8cd94a59b0ba4a8`: **success**. TypeScript check, all `lib/*.test.mjs` engine tests (including market freshness) and desktop web export passed.
- GitHub Actions run `53289567988` for commit `2742585fcc2b29021263bcab64cc865112ccbf37`: **success**. TypeScript, Deno checks for critical Supabase Edge Functions, quantitative/signal-risk/market-freshness engine tests and desktop web export passed.

- Database migration `20270102111003_replace_delisted_ton_spot_symbol_with_gram` applied and committed to the repository. Verification confirms the instrument and enabled Binance Spot mapping now use `GRAMUSDT`; scheduled ingestion subsequently stored 600 candles across all six configured timeframes.
- Scheduled Binance ingestion at 11:15 UTC reported 17 supported crypto instruments, 10,200 candles ingested, and zero failures. Database verification then found 20 mapped instruments with stored candles and 30,242 final candle rows in total.

- Supabase `ingest-binance-market-data` Edge Function version **8** deployed with dynamic all-supported-USDT-crypto ingestion and per-instrument feed-health writes; JWT verification remains enabled.
- Supabase `ingest-official-news` version **7** and `scheduled-ingestion` version **19** deployed with the shared five-feed official RSS bundle and BLS calendar ingestion; the scheduled-ingestion cron secret check remains in place and JWT verification remains disabled as required by its own authentication handler.


- Supabase `scheduled-ingestion` Edge Function version **19** deployed with official RSS, BLS calendar ingestion and per-instrument Binance health. The 11:45 UTC run stored 73 BLS events and verified all 17 Binance Spot instruments healthy.
- Supabase `market-news-status` version **6** deployed; it returns upcoming BLS events and reports the calendar as unavailable if the latest provider check fails.
- Supabase `ingest-official-news` version **7** deployed. The owner-side manual action now syncs official RSS feeds and the BLS calendar; the owner check was corrected to match the actual `owner_admins` schema.
- Supabase `ingest-oracle-market-data` version **13** deployed with dynamic catalogue discovery, seven-day active-symbol fallback, per-symbol quote checks and six-timeframe OHLC ingestion. Manual runtime sync succeeded at 12:58 UTC: 55 Biquote mappings, 40,342 final candle rows, 16 healthy instruments and 39 market-closed instruments.
- Database migrations added `market_economic_events`, `market_calendar_sync_runs`, `market_instrument_feed_health` and the eleven-agent role constraint. These tables have RLS enabled and no direct `anon`/`authenticated` table grants.
- Supabase `process-research-jobs` version **19** is deployed with eleven agent roles, Ollama structured-output parsing, prompt/schema-sensitive output hashes, empty-output sanitation and compact output schemas to prevent free-model truncation. The latest live run successfully completed the evidence extractor; the data-quality specialist is running and the full eleven-agent job is not yet complete.
- GitHub Actions run `53300587644` for the Biquote seven-day active-symbol fallback: **success**. TypeScript, Deno Edge Function checks, research-agent tests, backtest tests and desktop web export passed. GitHub Actions run `53300652952` for compact research schemas is still in progress.
- GitHub Actions Android preview build run `53291533825`: **success**. EAS build `69e233e9-294f-482d-89bc-1416f04bc95f` finished at 11:51 UTC and produced the [preview APK](https://expo.dev/artifacts/eas/b3z3DhMtpyZzTMZmBEC8dITy0j4Xo6COzRwQt2qrxXg.apk). This is still not proof of physical-device installation or member end-to-end testing.

- Supabase `process-research-jobs` version **19** deployed after the free model returned `incomplete/max_output_tokens` even at the earlier output cap. The output schemas were reduced to bounded evidence and specialist summaries; the new run completed the evidence extractor successfully and progressed to the data-quality specialist. Full eleven-agent completion remains pending.
- Supabase `ingest-oracle-market-data` version **13** runtime verification succeeded at 12:58 UTC: 55 provider mappings, 40,342 final candles, six timeframes, 16 healthy instruments and 39 market-closed instruments. Combined with Binance, the database now contains 56 distinct instruments and 63,298 final candle rows.
