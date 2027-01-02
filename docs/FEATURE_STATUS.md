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

**Operating boundary:** OpenAI may explain sourced evidence, research outputs, validated signals, education material and journal patterns. OpenAI must not invent market prices, independently originate trade signals, set position sizes or risk limits, or place/execute trades. Any future execution capability requires separate authorisation, engineering, safeguards and testing. It is not currently available.

## 2. Market catalogue and live data

The database catalogue contains **66 instruments**. Catalogue presence is not proof of a live feed.

| Market group | Registered | Current availability |
|---|---:|---|
| Forex | 16 | **[IN PROGRESS]** EURUSD and GBPUSD have stored candles; the remaining symbols have no candle rows in the audit. |
| Precious metals | 5 | **[IN PROGRESS]** XAUUSD has stored candles; the other metals are registered only. |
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

The latest database audit found **20 instruments with stored candle rows** (17 Binance Spot crypto instruments plus EURUSD, GBPUSD and XAUUSD), **20 enabled provider mappings** and **30,242 final candle rows**. Binance Spot's scheduled ingestion completed for all 17 supported crypto symbols with no failures at 11:15 UTC. The Biquote FX/metal provider correctly reported market-closed at the same check. Stored rows do not by themselves prove live streaming quotes, complete history or executable prices. The app must show source, timestamp, timeframe freshness and provider health before describing a market as live.

### Market data components

- Instrument registry and multi-market catalogue: **[AVAILABLE]**
- Market Explorer category selection/search: **[AVAILABLE]**
- Binance crypto candle ingestion: **[AVAILABLE]** scheduled ingestion verified for all 17 currently supported registered USDT Spot symbols across six timeframes; manual owner-triggered endpoint version 6 now uses the same exchangeInfo-driven coverage and is deployed.
- EURUSD/GBPUSD stored candle coverage: **[AWAITING VERIFICATION]** current provider freshness and sustained ingestion.
- XAUUSD stored candle coverage: **[AWAITING VERIFICATION]** current provider freshness and sustained ingestion.
- Binance Spot and USD-M perpetual order-flow snapshots: **[AVAILABLE]** as periodic REST snapshots, not a real-time WebSocket feed.
- Broad multi-venue order flow: **[NOT AVAILABLE]**
- Indices, stocks, energy and wider commodities live providers: **[NOT AVAILABLE]**
- All-market live streaming: **[NOT AVAILABLE]**
- Multi-timeframe charts and OCL display: **[IN PROGRESS]** UI exists; Android rendering and data freshness still need verification.
- Per-instrument/per-timeframe freshness classification: **[AWAITING VERIFICATION]** classifier and UI are committed; `get-market-overview` Edge Function version 20 is deployed with per-timeframe status. Authenticated endpoint behaviour and representative instrument states still require live integration tests.
- Full Alchemist/MSNR interpretation: **[IN PROGRESS]** current OCL helper is an approximation, not a complete implementation of the full methodology.

### Market display rules

- Never generate or fill missing OHLCV values.
- Show PROVIDER NOT CONFIGURED, AWAITING DATA, DELAYED, MARKET CLOSED, DEGRADED or OFFLINE as applicable.
- A registered symbol with no candles is not a live market.
- A successful provider check with zero new records is not automatically a provider failure.
- Show source and last successful update time wherever practical.

## 3. Fundamental news and event awareness

- Official institutional/economic RSS ingestion (Federal Reserve, ECB, Bank of England, U.S. BLS and BEA): **[IN PROGRESS]** five public official feeds are deployed; the next scheduled run must verify the two new feeds and provider freshness.
- GDELT ingestion: **[IN PROGRESS]** deployed with a one-hour cooldown; rate limits and malformed responses have occurred.
- News status endpoint: **[AVAILABLE]** distinguishes new news, no new news after a successful check, and provider-check failure.
- In-app news status/provider timestamps: **[AVAILABLE]** in source; Android end-to-end verification pending.
- Member news notifications: **[AWAITING VERIFICATION]** event creation and dispatch code deployed; real member-device receipt not confirmed.
- Verified economic calendar with event times, impact and country: **[NOT AVAILABLE]**
- Official holiday calendar integration: **[NOT AVAILABLE]**
- Broad licensed financial-news provider: **[NOT AVAILABLE]**
- News-to-instrument impact mapping with cited evidence: **[IN PROGRESS]**
- Automatic provider check for new/no-new/provider-error state: **[AVAILABLE]** through the status endpoint, subject to provider reliability.

**Important:** “No new news found” means a checked provider returned no newly inserted items. It does not mean there are no market-moving events anywhere. Without a verified calendar provider, the app must not claim there is no economic news or holiday.

## 4. AI and research blueprint

### Current AI responsibilities

| Agent / responsibility | Status |
|---|---|
| Evidence extractor | **[AVAILABLE]** One successful OpenRouter-backed end-to-end run is recorded; repeatability and broader source coverage still need verification. |
| Adversarial reviewer | **[AVAILABLE]** Completed successfully in the recorded three-stage run; repeatability remains to be verified. |
| Research synthesizer | **[AVAILABLE]** Completed successfully in the recorded three-stage run; repeatability remains to be verified. |
| News/report explainer | **[IN PROGRESS]** News data/status exists; research explainer needs repeatability and member-facing verification. |
| Validated signal explainer | **[AWAITING VERIFICATION]** Must only explain a deterministic, validated signal. |
| Education tutor | **[AWAITING VERIFICATION]** Deployed; member end-to-end test and full source-material grounding remain outstanding. |
| Trade-journal reviewer | **[AWAITING VERIFICATION]** Deployed; real member journal review test remains outstanding. |
| Member support assistant | **[IN PROGRESS]** Licence/support foundation exists; full workflow not verified. |
| Eleven-agent autonomous research network | **[NOT AVAILABLE]** Planned architecture; not the same as the current three-stage research pipeline. |

### Research pipeline audit

- Research job queue and worker: **[AVAILABLE]** infrastructure deployed.
- Real stored Binance order-flow test job: **[AVAILABLE]** one end-to-end run completed using OpenRouter `openrouter/free`; output remains a draft and its limited evidence scope is explicitly marked low quality.
- Successful end-to-end AI research run: **[AVAILABLE]** one successful three-stage run; repeatability testing remains outstanding.
- Published research output from that test: **[NOT AVAILABLE]**; the successful output remains a private draft.
- Autonomous trade-signal generation by AI: **[NOT AVAILABLE]** and prohibited by the product boundary.
- Research must remain private/draft until evidence, citations, reviewer checks and publication permissions pass.

**Current state:** The worker completed one three-stage run using OpenRouter `openrouter/free` (evidence extractor, adversarial reviewer and research synthesizer). The resulting draft contains 15 observations from a narrow Binance BTCUSDT aggregate-trade sample and is correctly rated low quality. It is not a trading signal or broad order-flow representation. Repeatability, broader evidence coverage and publication checks remain outstanding. The worker must continue to label weak evidence honestly.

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

Never place service-role keys, OpenAI API keys, broker secrets or other privileged credentials in the mobile bundle or Git repository.

## 8. App platforms, themes and release

- Expo Android/iOS codebase: **[AVAILABLE]** project foundation exists.
- Desktop web export: **[AVAILABLE]** automated export check previously passed.
- Windows/macOS packaged desktop application: **[IN PROGRESS]** packaging configuration exists; release verification remains.
- Android APK artifact: **[AVAILABLE]**. GitHub Actions run `53271984756` built the installable preview APK successfully from commit `b849ed44`; the APK is published in the Northbridge Android GitHub Release. It predates the 2 January 2027 market-freshness changes, so a fresh APK is required before physical-device verification of the latest code. Physical-device installation and end-to-end verification remain **[NOT AVAILABLE]**.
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
| P0 | Repeat the successful OpenRouter research run and broaden evidence coverage | **[IN PROGRESS]** |
| P0 | Finish APK build and install/test on physical Android | **[IN PROGRESS]** |
| P0 | Verify member login, licence activation and owner login on device | **[AWAITING VERIFICATION]** |
| P0 | Complete real push notification test | **[AWAITING VERIFICATION]** |
| P1 | Verify candle freshness/provider health for every displayed instrument | **[IN PROGRESS]** |
| P1 | Connect/validate missing Forex, metals, indices, stocks and commodities providers | **[NOT AVAILABLE]** |
| P1 | Add verified economic calendar and holiday provider | **[NOT AVAILABLE]** |
| P1 | Complete theme persistence across every screen | **[IN PROGRESS]** |
| P1 | Validate AI tutor and journal review with a real member session | **[AWAITING VERIFICATION]** |
| P2 | Persistent Quant Lab reports and dataset lifecycle management | **[NOT AVAILABLE]** |
| P2 | Broader licensed news and multi-venue order-flow sources | **[NOT AVAILABLE]** |
| P2 | Full Alchemist/MSNR methodology implementation and validation | **[IN PROGRESS]** |
| P2 | Eleven-agent architecture, after the current pipeline is reliable | **[NOT AVAILABLE]** |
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
- Supabase `get-market-overview` Edge Function: deployed version **21**. The deployed bundle contains the shared per-instrument freshness classifier, per-timeframe response status, provider-mapping candle filter and last-success timestamp preference.
- Supabase security audit still reports leaked-password protection disabled. This is an owner-controlled Auth setting and remains a release warning. RLS-enabled tables with no policies require table-by-table review; no blanket policies were added because that could expose private data.
- Deployment verification confirms version 21 and the expected helper imports/logic are stored by Supabase. Authenticated endpoint integration, device-session cases and live market-state validation remain outstanding; deployment alone is not a passing end-to-end test.
- GitHub Actions run `53288702419` for commit `8ee6c07138d7a1eecc682c26b8cd94a59b0ba4a8`: **success**. TypeScript check, all `lib/*.test.mjs` engine tests (including market freshness) and desktop web export passed.
- GitHub Actions run `53289567988` for commit `2742585fcc2b29021263bcab64cc865112ccbf37`: **success**. TypeScript, Deno checks for critical Supabase Edge Functions, quantitative/signal-risk/market-freshness engine tests and desktop web export passed.

- Database migration `20270102111003_replace_delisted_ton_spot_symbol_with_gram` applied and committed to the repository. Verification confirms the instrument and enabled Binance Spot mapping now use `GRAMUSDT`; scheduled ingestion subsequently stored 600 candles across all six configured timeframes.
- Scheduled Binance ingestion at 11:15 UTC reported 17 supported crypto instruments, 10,200 candles ingested, and zero failures. Database verification then found 20 mapped instruments with stored candles and 30,242 final candle rows in total.

- Supabase `ingest-binance-market-data` Edge Function version **6** deployed with dynamic all-supported-USDT-crypto ingestion; JWT verification remains enabled.
- Supabase `ingest-official-news` version **5** and `scheduled-ingestion` version **15** deployed with the shared five-feed official RSS bundle; the scheduled-ingestion cron secret check remains in place and JWT verification remains disabled as required by its own authentication handler.
