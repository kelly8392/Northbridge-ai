# NORTHBRIDGE AI MARKET ECOSYSTEM — Build Plan

> **Live availability:** This is the delivery plan, not a claim that every checked or described capability is operational. For the audited feature-by-feature status, blockers and evidence rules, see [Feature Availability Register](FEATURE_STATUS.md). That register is the source of truth for AVAILABLE, IN PROGRESS, AWAITING VERIFICATION, BLOCKED, NOT AVAILABLE and REGISTERED ONLY.

This plan distinguishes implemented code from tested, operational services. A screen or endpoint does not count as production-ready until its data source, permissions and failure behaviour are verified.

## Phase 1 — Shared foundation
- [x] Private GitHub repository and shared Android/desktop Expo Router application.
- [x] Four-department dashboard and owner/admin workspace foundations.
- [x] Desktop Metro web export; latest CI export passes.
- [x] Platform-specific secure storage foundation for Android and desktop.
- [ ] Complete secure desktop HttpOnly session gateway before removing Vercel SSO.
- [ ] Complete Android APK build and physical-device verification.

## Phase 2 — Northbridge Source and licensing
- [x] Owner console, owner authentication flow and owner allowlist foundation.
- [x] Server-side activation-code issuance, device binding and session validation.
- [x] Licence scopes, expiry, suspension, revocation and audit-event foundation.
- [ ] Verify owner login and full issue → activate → revoke journey end to end.
- [ ] Add activation-code rate limiting, IP/device abuse controls and transactional device-limit enforcement.

## Phase 3 — Shared market and news data infrastructure
- [x] Instrument registry, provider mappings, OHLCV candles and feed-health schema.
- [x] Owner-triggered Binance Spot BTCUSDT candles across 1m, 5m, 15m, 1h, 4h and 1d.
- [x] Owner-triggered Binance Spot aggregated-trade and order-book snapshot ingestion.
- [x] GDELT headline ingestion with publisher, URL, timestamp, language, country and provider-tone provenance.
- [ ] Add scheduled ingestion, historical backfill, freshness alerts and anomaly checks.
- [ ] Select licensed member-facing XAUUSD, EURUSD and GBPUSD feeds; verify redistribution rights.
- [ ] Add a proper economic-calendar provider and venue-specific Forex/Gold order-flow sources.

## Phase 4 — Central Research Authority
- [x] Shared Research record contract, validation, methodology versioning and source provenance.
- [x] Seven Research domains: technical, fundamental, quantitative, market intelligence, strategy, risk and order flow.
- [x] Owner Research Desk with draft, review, publish, reject and invalidate lifecycle.
- [x] Asynchronous job queue, atomic claiming, leases, retries and retry-safe agent outputs.
- [x] Three-agent pipeline: evidence extraction, adversarial review and synthesis.
- [x] Human approval required; AI worker creates drafts only and cannot publish.
- [x] Alchemist/MSNR remains one methodology, including annotated OCL, A/V, SBR/RBS and freshness fields.
- [x] CSV OHLCV parser and deterministic backtest foundation with spread, slippage, commission and risk metrics.
- [ ] Configure the Ollama endpoint/model secrets and process the first real, source-grounded Research job.
- [ ] Build specialist domain engines, out-of-sample/walk-forward testing and forecast/outcome scoring.
- [ ] Validate the three-agent workflow with real datasets and adversarial test cases.

## Phase 5 — Market Intelligence
- [x] Licence-gated member market overview and watchlist.
- [x] Latest closed candles and 20-bar range/return metrics across six supported timeframes.
- [x] Venue-labelled Order Flow panel: buy/sell volume, delta, footprint buckets, spread and depth imbalance.
- [x] Approved Research outputs can be consumed by Market Intelligence.
- [ ] Build interactive chart, multi-instrument scanner and alert views.
- [ ] Add validated market-structure, regime and cross-market analysis.
- [ ] Generate AI market reports only from current, attributed data and approved Research.

## Phase 6 — Signals and paper execution
- [x] Structured signal publishing and server-side lifecycle controls.
- [x] Server-side BUY/SELL entry-zone, SL, TP1/TP2 and conservative minimum 1:2 TP1 validation.
- [x] Link signals to current, published, instrument-matched Research.
- [x] Per-device paper accounts and service-role-only open/close database functions.
- [x] BTCUSDT Spot paper execution using the last closed 1H candle, with 1% default risk, 2% per-position cap and 5% total open-risk cap.
- [x] Conservative stop-first SL/TP1 candle handling; TP1 closes the full paper position.
- [ ] End-to-end paper trading tests with valid and invalid signals, stale data, duplicate orders and stop/target edge cases.
- [ ] Add licensed data for other instruments and account for fees, slippage and venue-specific contract sizing.
- [ ] Add broker/exchange adapters and independent live-risk gateway. Live execution remains disabled.

## Phase 7 — Fundamental and news intelligence
- [x] Owner-triggered GDELT DOC 2.0 headline ingestion for macro, Gold/FX and Crypto topics.
- [x] Preserve publisher link, source domain, publication date, language, country and GDELT tone.
- [x] Display source links and GDELT attribution; no full article text or market-impact labels are fabricated.
- [ ] Add scheduled ingestion and deduplication/quality monitoring.
- [ ] Add an economic calendar with actual, forecast, previous, currency, impact and source provenance.
- [ ] Add AI summaries and scenarios with verified facts clearly separated from interpretation.

## Phase 8 — Education Centre
- [x] Administrator-only resource publishing using hosted URLs.
- [x] Course and lesson structure, lesson order, duration and learning objectives.
- [x] Per-device lesson progress and completion tracking.
- [ ] Add private PDF/video storage, signed access and direct upload.
- [ ] Add quizzes, assignments, course completion certificates and notifications.
- [ ] Link approved Research to reviewed learning materials.

## Phase 9 — Central AI intelligence infrastructure
- [x] Shared Research job and agent-run orchestration foundation.
- [x] Evidence extractor, adversarial reviewer and Research synthesizer with retry-safe stage logs.
- [ ] Add specialist market, news, quantitative, risk, signal and education agents.
- [ ] Connect specialist outputs across departments through versioned, permission-checked Research records.
- [ ] Add evaluation datasets, quality scoring, monitoring, cost controls and outcome feedback loops.
- [ ] Configure scheduled workers after secure server-to-server scheduling is in place.

## Phase 10 — Desktop and Android completion
- [x] Responsive desktop layouts and shared application code.
- [x] Automated desktop web export passes in GitHub CI.
- [ ] Verify the latest desktop deployment, authentication and department flows end to end.
- [ ] Complete EAS Android APK build and install it on a physical Android device.
- [ ] Test activation, refresh, offline/error states and all departments on Android and desktop.
- [ ] Resolve platform-specific defects and publish a verified private release candidate.

## Phase 11 — Security and reliability
- [x] RLS enabled on new research-agent, order-flow, paper-trading and education-progress tables; direct member grants revoked.
- [x] Paper-trading database functions are invoker functions executable only by service_role.
- [x] Server-side signal risk validation and owner checks on publishing/ingestion actions.
- [ ] Complete activation rate limits and transactional device limits.
- [ ] Complete HttpOnly desktop sessions, leaked-password protection and full security remediation.
- [ ] Run end-to-end, permission, concurrency, stale-feed, recovery and abuse tests.
- [ ] Complete independent review before any live broker execution.

## Phase 12 — Deployment and private release
- [ ] Verify Vercel production/preview deployment from the exact tested commit.
- [ ] Verify Android release artifact, signing and update path.
- [ ] Configure monitoring, alerting, backups, operational runbooks and support process.
- [ ] Confirm provider redistribution licences and data retention obligations.
- [ ] Complete release checklist and distribute only to authorised members.

## Release rule

A milestone is not complete merely because its screens or documents exist. It must be implemented, tested and verified. Placeholder interfaces must never imply that live data, AI research, broker execution or production security is operational.
