# Product Requirements — Northbridge AI Market Ecosystem

> **Availability warning:** This document describes product requirements and intended behaviour. Requirements in this specification are not proof of implementation. Check the [Feature Availability Register](FEATURE_STATUS.md) for the current evidence-based status of every major capability.

## Product identity

- Product: NORTHBRIDGE AI MARKET ECOSYSTEM
- Brand: NORTHBRIDGE
- Slogan: Markets. Intelligence. Discipline.
- Platforms: Android application and desktop web application, sharing one backend and data model.
- Distribution: private, owner-issued activation codes.
- Product structure: one ecosystem, four integrated user-facing departments, and a central Research authority.

## Central Research authority

Northbridge Research is the ecosystem-wide intelligence authority. It is not limited to the Quantitative Research Lab and is not synonymous with MSNR. Research discovers, tests, validates, records and publishes intelligence that can be consumed by Market Intelligence, Signals & Trading, Fundamental News and Education.

Research domains:
- Technical Research: price action, market structure, support/resistance, trend, momentum, volatility, liquidity and multiple explicitly specified methodologies. Alchemist/MSNR is one first-class methodology in this domain.
- Fundamental Research: macroeconomics, central banks, economic releases, geopolitical developments, company/sector events and source-attributed news.
- Quantitative Research: datasets, statistical analysis, hypothesis testing, backtesting, forward testing, robustness, optimisation and performance attribution.
- Market Intelligence Research: multi-asset scanning, cross-market relationships, correlations, regimes, sessions, volatility and opportunity discovery.
- Strategy Research: hypotheses, rule specifications, versioning, comparison, validation and deployment recommendations.
- Risk Research: exposure, position sizing, drawdown, tail scenarios, liquidity and execution-risk modelling.
- Order Flow Research: venue-specific executed trades, aggressor-side estimates, bid/ask volume, cumulative delta, footprint aggregation and timestamped order-book depth. Exchange-level data must never be represented as a consolidated global market. Forex and OTC Gold require suitable venue/provider-specific feeds.

Research outputs must preserve source provenance, timestamps, freshness, evidence, contradictory evidence, uncertainty, limitations and invalidation conditions. Verified facts must be distinguished from AI interpretation and speculation. Missing data must remain explicitly missing; no invented prices, sources or test results.

Research is a shared platform capability, not a fifth user-facing department. Its specialist services publish structured, permission-checked outputs. The other departments consume these outputs; they do not independently fabricate or silently override research evidence. Research cannot bypass the independent risk gateway or authorise live trading.

## Department 1 — Market Intelligence

Purpose: monitor financial markets, analyse market conditions and identify potential opportunities.

Required capabilities:
- Live market monitoring and instrument scanning.
- Forex, gold, indices and cryptocurrency coverage.
- Initial instruments: XAUUSD, BTCUSDT, EURUSD, GBPUSD and ETHUSDT.
- Multi-timeframe analysis.
- Market structure, trend, momentum, volatility and liquidity analysis.
- Support/resistance and technical pattern recognition.
- Alchemist/MSNR framework, including OCL, fresh/unfresh levels, SBR/RBS, A-shaped resistance and V-shaped support.
- Trading-session identification.
- Market sentiment where supported by reliable data.
- Historical analysis, AI reports and alerts.

Analysis outputs must identify the instrument, price and timestamp, bias, timeframe, structure, important levels, supporting evidence, potential opportunity, invalidation and quality assessment. Stale or unavailable data must be identified. The system must not invent prices or evidence.

## Department 2 — Signals and optional Automated Trading

### Signal mode

Signals must work without a broker connection.

Every signal includes:
- Instrument and BUY/SELL direction.
- Entry price or zone.
- Stop-loss.
- Take-profit 1 and take-profit 2.
- Risk/reward.
- Active BUY/SELL signals require a complete entry zone, correctly positioned stop-loss and targets, and conservative TP1 risk/reward of at least 1:2.
- Timeframe.
- Confirmation and explanation.
- Creation timestamp and validity.
- Invalidation condition.
- Risk assessment and status.

Signal lifecycle:
- Active, pending, triggered, completed, cancelled and invalidated.
- Signal history and performance.
- Notifications and explanations.

Signals are opportunities, not guarantees. Use source data and explicit timestamps. Trade setups derived from research must retain a link to their originating research output and methodology version.

### Optional connected-account mode

Users may connect a supported broker or exchange account if they choose.

Required capabilities:
- Secure account connection and balance/equity monitoring.
- Explicit trading permission and automation opt-in.
- Position sizing and order execution.
- Stop-loss and take-profit placement.
- Position and trade monitoring.
- Exposure, daily-loss and drawdown limits.
- Execution history, error handling and emergency shutdown.

Connecting an account must never itself authorise trading. Broker secrets must remain server-side and encrypted. Do not request withdrawal permissions. Start with paper trading. Live execution remains disabled until risk controls and execution have been validated and the user separately authorises it.

## Department 3 — Research and Fundamental Intelligence

This department exposes specialist research tools and workflows that sit within the wider Northbridge Research authority. It is not the full scope of Research.

### Fundamental News Intelligence
- Financial news monitoring.
- Economic calendar.
- Central-bank announcements and interest-rate decisions.
- Inflation, employment and GDP releases.
- Monetary policy and geopolitical developments.
- Commodity and cryptocurrency industry news.
- Source-aware summaries, event importance and potential impact.
- Bullish/bearish scenarios and notifications.
- News history and publication timestamps.

Reports must distinguish verified facts from AI interpretation and speculation. Preserve source attribution.

### Quantitative Research Lab
- Historical market-data collection and dataset quality checks.
- MSNR setup annotation, validation, strategy versioning and outcome tracking.
- Historical backtesting and forward testing.
- Spread, commission, slippage, entry-zone and execution assumptions.
- Win rate, profit factor, expectancy, average R and drawdown.
- Strategy comparison, robustness checks and market-regime analysis.
- Scenario analysis, documentation and reports.

The primary Northbridge methodology is the Alchemist framework using MSNR (Market Structure and Support & Resistance). MSNR is one methodology in Technical Research; it must not be treated as the limit of all Northbridge research. Generic indicator strategies must not replace or silently override MSNR.

MSNR research records must preserve:
- The higher-timeframe storyline and the timeframe sequence used for the analysis.
- Open-Close Levels (OCL).
- A-shaped resistance and V-shaped support.
- Fresh and unfresh level classification.
- SBR and RBS observations.
- Market-structure evidence and the analyst's stated confirmation.
- Entry zone, invalidation/stop-loss and targets, including conservative TP1 reward-to-risk of at least 1:2.

The system may validate and backtest explicitly annotated MSNR setups. It must not claim to automatically detect OCL, A/V formations, freshness, SBR/RBS or the complete Alchemist model until those definitions have been specified, implemented and validated against labelled examples. Other methodologies also require explicit specifications, versioning and validation.

Backtests must disclose assumptions, skipped setups and data limitations. Test for overfitting. Historical results are not promises of future performance.

## Department 4 — Administrator-controlled Education Centre

Only authorised administrators can create, edit, publish, unpublish or delete educational content.

Admin publishing formats:
- Video, PDF, written articles, audio, images, diagrams, presentations, course materials, assignments, quizzes and announcements.

Recipient capabilities:
- Watch videos and read PDFs/articles.
- Access published courses and lessons.
- Download only permitted materials.
- Complete assessments and quizzes.
- Track learning progress.
- Receive publication notifications.

No ordinary recipient can publish or modify educational content. Educational content derived from Research must be reviewed and approved before publication.

## AI workforce

Create twelve specialised agents with explicit inputs, outputs and permissions:

1. Chief Intelligence Agent — coordinates the ecosystem-wide research and intelligence workflow.
2. Market Scanner Agent — scans instruments and opportunities.
3. Technical Analysis Agent — analyses price action and technical conditions.
4. Fundamental Analysis Agent — analyses news and economic events.
5. Market Structure Agent — applies market structure and Alchemist/MSNR concepts.
6. Quantitative Research Agent — develops and evaluates strategies.
7. Backtesting Agent — runs simulations and reports.
8. Risk Manager Agent — independently enforces risk limits.
9. Execution Agent — handles explicitly approved execution instructions.
10. Portfolio Agent — monitors connected-account exposure and performance.
11. Education Agent — organises and explains published educational materials.
12. Memory Agent — records setups, research, sources and outcomes.

Agents communicate through controlled interfaces. Important decisions are logged. Critical outputs are validated. Agents cannot override independent risk controls or fabricate market information.

## Northbridge Source — owner and distribution authority

No public registration and no ordinary end-user login.

The owner has a private, strongly authenticated control console to:
- Generate secure one-time activation codes.
- Issue individual-module or full-ecosystem licences.
- Set expiry dates and device limits.
- View activated devices and licence status.
- Suspend, revoke and replace licences.
- Review activation history and audit logs.

Module identifiers:
- NB-APP-001 — Market Intelligence.
- NB-APP-002 — Signals & Automated Trading.
- NB-APP-003 — Research & Fundamental Intelligence.
- NB-APP-004 — Education Centre.

Identifiers are labels, not credentials. Use high-entropy codes, server-side validation, cryptographically signed licences, device binding, rate limits, expiry and revocation. Support limited offline use through locally verifiable signed licences.

## Mobile and desktop application pages

- Splash and activation.
- Main dashboard and department navigation.
- Market scanner, analysis, charts and AI intelligence.
- Signal centre and signal detail.
- Connected accounts, automation controls, trade monitoring and history.
- Fundamental news and economic calendar.
- Quant research, backtesting and strategy library.
- Education dashboard, video library, PDF library and course pages.
- Notifications and application settings.
- Private administrator console.
- Northbridge Source owner console.

## Technology direction

- Android client: React Native, Expo and TypeScript.
- Desktop web client: Expo web / React Native Web with responsive desktop layouts.
- Shared API/backend: Python and FastAPI, with existing Supabase Edge Functions where appropriate.
- Database: Supabase PostgreSQL.
- File storage: private object storage/Supabase Storage.
- AI: server-side model APIs and controlled agent orchestration.
- Charts: licensed TradingView integration or suitable alternative.
- Market data: reliable live and historical provider adapters.
- Source control: GitHub.
- Hosting: suitable mobile backend and worker hosting; Vercel where appropriate.

Use free tiers and open-source tools where practical, but verify quotas, commercial rights and live-data terms. Never expose service-role keys, broker secrets or other privileged credentials in the mobile or web client.

## Data domains

Activation/licences/devices; owner and administrator permissions; instruments and market-data references; historical prices; technical observations; AI reports; research hypotheses, jobs, sources, outputs and outcomes; signals and lifecycle; broker connections and encrypted credential references; positions/orders/executions; risk settings; news and sources; economic events; strategies and versions; datasets and backtests; courses, lessons and media; assessments and progress; notifications; agent activity; system events and audit logs.

## Security and operations

Implement secure owner/admin authentication, device-bound signed licences, encrypted API communication, database access policies, private storage, rate limiting, input validation, backups, recovery, audit logging, data freshness checks, AI-output validation and independent trading risk controls.

Background processing is required for market scanning, ingestion, research jobs, news/calendar updates, signal monitoring, backtesting, optional execution monitoring, licence checks and education notifications.

## Release and quality requirements

Test navigation, activation, device binding, expiry and revocation; market-data accuracy and staleness; analysis and signal outputs; research provenance and reproducibility; backtest calculations and transaction costs; paper execution, duplicate-order prevention, rejected/partial orders, network failure and emergency shutdown; education uploads and publishing permissions.

A screen is not a completed feature. Each milestone must be implemented, tested and verified. Clearly label placeholders. Never claim live data, real activation, AI analysis or trading execution is operational until it is connected and tested.
