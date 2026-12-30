# Development Plan

## Milestone 1 — Repository and cross-platform client foundation
- [x] Confirm private GitHub repository.
- [x] Add project overview.
- [x] Add Expo / React Native foundation.
- [x] Add activation entry screen scaffold.
- [x] Add four-department dashboard scaffold.
- [x] Add Windows Electron desktop client foundation.
- [x] Configure Windows installer and portable executable targets.
- [x] Add GitHub Actions workflow for Windows packaging and Android debug APK build.
- [ ] Install dependencies and run Expo Doctor.
- [ ] Verify the application on an Android device.
- [ ] Run Windows CI build and test installer/portable package on a PC.
- [ ] Produce signed Android release APK and Windows signing/release process.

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

## Milestone 3 — Market Intelligence
- [ ] Evaluate market-data providers and licensing.
- [ ] Implement instrument catalogue.
- [ ] Implement live and historical data adapters.
- [ ] Build scanner and chart views.
- [ ] Implement technical analysis services.
- [ ] Add Alchemist/MSNR analysis framework.
- [ ] Add source-aware AI market reports and alerts.

## Milestone 4 — Signals and optional execution
- [ ] Implement structured signal model.
- [ ] Display entry, stop-loss, TP1 and TP2.
- [ ] Track signal lifecycle and invalidation.
- [ ] Add optional broker/exchange connections.
- [ ] Implement paper execution.
- [ ] Implement independent risk gateway.
- [ ] Validate execution and emergency shutdown.
- [ ] Enable live execution only after explicit user consent and validation.

## Milestone 5 — Fundamental News
- [ ] Select licensed news and economic-calendar providers.
- [ ] Implement source attribution and timestamps.
- [ ] Add event classification and AI summaries.
- [ ] Separate facts from analysis.
- [ ] Add notifications.

## Milestone 6 — Quantitative Research
- [ ] Build historical data pipeline.
- [ ] Implement backtesting.
- [ ] Include spread, commission and slippage assumptions.
- [ ] Add strategy metrics and reports.
- [ ] Add robustness and overfitting checks.

## Milestone 7 — Education Centre
- [ ] Implement administrator-only publishing.
- [ ] Add video and PDF storage.
- [ ] Add articles, audio and images.
- [ ] Build course and lesson organisation.
- [ ] Add learner progress and notifications.

## Milestone 8 — AI workforce
- [ ] Define agent contracts and permissions.
- [ ] Implement specialist agents.
- [ ] Implement controlled orchestration.
- [ ] Add shared research memory.
- [ ] Add monitoring and evaluation.

## Milestone 9 — Release readiness
- [ ] Complete security review.
- [ ] Test activation and revocation.
- [ ] Test data quality and stale-feed handling.
- [ ] Test paper trading and risk controls.
- [ ] Test administrator publishing permissions.
- [ ] Prepare Android release build.
- [ ] Complete operational documentation.

## Release rule

A milestone is not complete merely because its screens exist. It must be implemented, tested and verified. Placeholder interfaces must be clearly labelled and must never imply that live data, activation, AI analysis or trading execution is already operational.
