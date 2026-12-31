# Development Plan

## Milestone 1 — Shared Android and desktop foundation
- [x] Confirm private GitHub repository.
- [x] Add project overview.
- [x] Add Expo / React Native foundation.
- [x] Add activation entry screen scaffold.
- [x] Add four-department dashboard scaffold.
- [ ] Install dependencies and run Expo Doctor.
- [ ] Verify the application on a physical Android device.
- [x] Add desktop Metro web export; automated export passed.
- [ ] Verify the latest Vercel deployment and desktop UI end to end.
- [ ] Complete secure desktop session gateway before removing team SSO protection.

## Milestone 2 — Northbridge Source
- [ ] Create a separate private owner console.
- [ ] Create the owner's Supabase Auth account and add its UUID to the owner allowlist.
- [ ] Complete owner authentication UI.
- [x] Deploy server-side activation-code issuance logic.
- [x] Create full-ecosystem and single-module licence data model.
- [x] Deploy device binding and server-side session validation.
- [x] Implement licence expiry, suspension and revocation endpoints.
- [x] Add activation and licence audit-event storage.
- [ ] Add rate limiting and automated abuse monitoring.
- [ ] Verify the complete issue/activate/revoke flow end to end.

## Milestone 3 — Shared data infrastructure
- [x] Deploy instrument, provider mapping, OHLCV candle and feed-health schema plus a licence-gated market overview endpoint.
- [ ] Evaluate and select licensed live and historical market-data providers for all member-facing instruments.
- [x] Register a public Binance Spot BTCUSDT source and owner-triggered 1m/5m/15m/1h/4h/1d ingestion adapter (provider scope is BTC spot only; distribution rights must be confirmed before external release).
- [x] Implement owner-triggered Binance Spot candle and Order Flow adapters for BTCUSDT.
- [ ] Add scheduled ingestion, historical backfill and provider adapters for XAUUSD/EURUSD/GBPUSD.
- [ ] Add dataset provenance, quality, freshness and anomaly checks.
- [x] Add persisted methodology registry, research records, source provenance and research-job tables (worker schema and owner-triggered worker deployed; first AI generation awaits provider secret).

## Milestone 4 — Northbridge Research authority
- [x] Implement shared research output contract and validation rules.
- [x] Implement asynchronous Research job contracts, atomic claim, worker leases, retries and owner-triggered draft worker (AI key configuration and first live run remain pending).
- [ ] Implement source-aware ingestion and evidence provenance.
- [ ] Implement specialist research engines for technical, fundamental, quantitative, market intelligence, strategy, risk and order-flow domains.
- [x] Add Order Flow as a first-class Research domain with venue-specific Binance Spot trade/depth storage and methodology registry.
- [x] Add methodology registry and versioning; keep Alchemist/MSNR as one technical methodology.
- [x] Add owner Research Desk for drafting, review and publication across all seven domains.
- [x] Add licence-scoped member Research outputs view for approved, published records.
- [x] Add the initial analyst-annotated MSNR evaluator and validation rules.
- [x] Add deterministic OHLCV backtesting and CSV parsing foundations.
- [ ] Add out-of-sample, forward, walk-forward and robustness evaluation.
- [x] Add owner-only draft, review, approval, publication and invalidation endpoints.
- [x] Add owner-only queueing and worker processing for AI-generated Research drafts; generation is source-excerpt-bound and remains draft-only.
- [ ] Add research outcome tracking and forecast scoring.
- [ ] Add controlled multi-agent orchestration and evaluation.

## Milestone 5 — Market Intelligence integration
- [ ] Build scanner and chart views for Android and desktop.
- [x] Add member-facing venue-labelled order-flow summary to Market Intelligence (requires owner-triggered data sync).
- [x] Retrieve and display latest closed candles and 20-bar range/return metrics across six provider-supported timeframes.
- [ ] Implement validated structure, regime and cross-market analysis services.
- [x] Consume approved central Research outputs in the Market Intelligence view.
- [ ] Generate technical and cross-market research outputs from live market data.
- [ ] Add source-aware AI market reports, freshness indicators and alerts.

## Milestone 6 — Signals and optional execution
- [x] Implement structured signal publishing and server-side lifecycle validation.
- [x] Enforce server-side active signal entry/SL/TP1/TP2 checks and minimum conservative 1:2 TP1 risk/reward.
- [ ] Display entry, stop-loss, TP1 and TP2 with evidence and invalidation.
- [x] Allow published signals to reference a current, instrument-matched Research record and display its basis to members.
- [ ] Add optional broker/exchange connections.
- [ ] Implement paper execution and independent risk gateway.
- [ ] Validate execution, duplicate-order prevention and emergency shutdown.
- [ ] Enable live execution only after explicit user consent and validation.

## Milestone 7 — Fundamental News integration
- [ ] Select licensed news and economic-calendar providers.
- [ ] Implement source attribution, publication timestamps and event ingestion.
- [ ] Add event classification and AI summaries.
- [ ] Separate verified facts from analysis and speculation.
- [ ] Add impact scenarios and notifications.

## Milestone 8 — Education Centre
- [x] Implement administrator-only resource publishing with hosted-resource links.
- [ ] Add private PDF/video storage and direct upload workflow.
- [ ] Add video and PDF storage.
- [ ] Add articles, audio and images.
- [ ] Build course and lesson organisation.
- [ ] Add learner progress and notifications.
- [ ] Link approved research to reviewed learning materials.

## Milestone 9 — Release readiness
- [ ] Complete security review and remediation.
- [ ] Test activation and revocation.
- [ ] Test data quality and stale-feed handling.
- [ ] Test research provenance, reproducibility and output validation.
- [ ] Test paper trading and independent risk controls.
- [ ] Test administrator publishing permissions.
- [ ] Prepare Android release build and verify desktop deployment.
- [ ] Complete operational documentation.

## Release rule

A milestone is not complete merely because its screens or documents exist. It must be implemented, tested and verified. Placeholder interfaces must be clearly labelled and must never imply that live data, activation, AI analysis, research automation or trading execution is already operational.
