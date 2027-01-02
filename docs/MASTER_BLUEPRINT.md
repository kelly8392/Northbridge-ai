# NORTHBRIDGE AI — MASTER PRODUCT BLUEPRINT & COMPLETION CONTRACT

Version: 1.0 | Baseline: 2 January 2027  
Repository: https://github.com/kelly8392/Northbridge-ai  
Supabase project: mjvtlknqesdwcuhyqxte  
Product promise: Markets. Intelligence. Discipline.

This is the master scope and execution order. FEATURE_STATUS.md is the live evidence register. This document defines the intended product, acceptance criteria and release gates.

## 1. Product definition

Northbridge AI is a private, Android-first market-intelligence, quantitative-research, education and administrator-controlled signal workspace. Members access it through owner-issued licences. It is not a broker, exchange, financial adviser, guaranteed-profit system or autonomous execution terminal.

Principles:
- Never fabricate prices, candles, volume, news, events, sources, backtest results or provider status.
- Every market observation carries instrument, venue/provider, timeframe, timestamp and freshness/quality state.
- AI explains sourced evidence and approved content. It does not originate trade signals, choose position size, override risk limits or execute orders.
- Deterministic code owns calculations, validation, backtests and risk checks.
- Human administrators approve signals, education publishing, member access and research publication.
- Private credentials remain server-side. No service-role key, provider secret, broker credential or AI key may enter the mobile bundle or Git history.
- A feature is complete only after implementation, automated tests, security review and applicable end-to-end verification.

## 2. Users, roles and access

Roles:
1. Owner: controls platform configuration, licences, administrators, security and release approval.
2. Administrator/analyst: manages approved research, signals, news curation and education within assigned permissions.
3. Member: accesses licensed market intelligence, approved signals, education, journal and notifications.
4. Service worker: server-side scheduled ingestion and processing identity, never a human login.

Requirements:
- No public self-registration.
- Owner-issued, revocable activation licences.
- Device-bound activation/session controls with expiry and revocation.
- Server-side authorisation on every privileged operation.
- Least-privilege grants and RLS policies based on actual ownership and role.
- Rate limits and abuse monitoring for activation and authentication.
- Never use user-editable metadata for authorisation.
- Sign-out, device replacement, expiry and revocation must invalidate access according to server-side policy.

## 3. The eleven product workstreams

### 1) Market Intelligence and Explorer
- Searchable catalogue for Forex, precious metals, crypto, indices, stocks, energy and commodities.
- Instrument details: venue, symbol mapping, provider status, last update and supported timeframes.
- Multi-timeframe OHLCV charts and provider-supplied volume.
- Order-flow panels distinguish exchange snapshots, broker data and streaming data.
- Session awareness: open, closed, holiday, delayed, stale, degraded, provider error and unconfigured.
- Alchemist/MSNR workspace preserving OCL, structure, support/resistance and timeframe storyline. Approximate rules must be labelled until validated against the full methodology.
- Stale, missing, malformed or unverified data is excluded from live analysis.
Acceptance: every visible quote/candle identifies source and timestamp; freshness rules are tested by asset class/timeframe; closed markets are not mislabelled as provider failures; missing data is never invented.

### 2) Fundamental News and Economic Events
- Official-source RSS/news ingestion, provider health and deduplication.
- Search, filtering, instrument/country relevance and source links.
- Economic calendar with event time, timezone, country, event name, impact and source.
- Holiday/session calendar for relevant markets.
- Distinct states for new articles, successful check/no new articles, provider failure, rate limit and stale provider check.
- News-to-instrument mapping shows evidence and confidence; no unsupported causal claims.
Acceptance: tests cover duplicate, malformed, delayed, empty-success and provider-error responses; events have verifiable sources/timezones; absent calendar coverage is shown as unavailable, never “no news”.

### 3) Quantitative Research and Data Lab
- CSV upload, schema/timestamp/timezone validation, duplicate detection and quality report.
- Provider-sourced historical data only where licensed/configured.
- Deterministic OHLCV backtesting with next-bar execution assumptions, spread, slippage, commission, stop/target handling and documented metrics.
- Reproducible configuration and immutable result snapshot.
- Persistent report history, dataset versioning/deletion and audit trail.
- MSNR/Alchemist annotations remain separate from deterministic execution mechanics.
- No look-ahead bias or hidden optimistic fill assumptions.
Acceptance: unit/property tests cover edge cases; known fixtures produce expected results; no future candle is used at decision time; reports reproduce from saved data/configuration.

### 4) Approved Signals
- Administrator-created signals only, tied to instrument and evidence.
- Entry zone, direction, invalidation/stop, targets, timeframe, expiry, rationale and source context.
- Deterministic validation of price ordering, risk/reward and required fields.
- Minimum TP1 risk/reward policy enforced before activation.
- Draft, pending review, active, invalidated, expired and closed states.
- Member view-only access, timestamps and update history.
- Outcome tracking only from recorded data with transparent assumptions.
- AI explains approved signals but cannot create or activate them.
Acceptance: invalid signals cannot be activated through UI or direct API; transitions are audited; members cannot modify signals; performance is reproducible.

### 5) Education Centre and AI Tutor
- Admin-managed courses, modules, lessons and resources.
- Hosted links initially; secure managed uploads after storage controls are implemented.
- Member progress tracking.
- AI tutor grounded in approved course material with references; it must say when material does not contain the answer.
- Content moderation, versioning and publication audit.
Acceptance: unpublished content is inaccessible; tutor cites approved material and does not invent course facts.

### 6) Trade Journal and Member Review
- Member-owned trade records: instrument, direction, entry/exit, risk, result, notes, screenshots where supported, strategy tags and timestamps.
- Private-by-default access and export/delete controls.
- AI review limited to user-provided journal facts and approved educational framework.
- Pattern summaries distinguish observations from recommendations.
- Portfolio/journal analytics have documented calculations.
Acceptance: members cannot read one another's records; AI review cites entries used and never changes records without explicit user action.

### 7) Notifications and Communication
- In-app centre with read/unread state and preferences.
- Push-token registration, rotation and removal.
- Triggers for relevant news, active signal changes, licence/device events and admin notices.
- Server-side dispatch with retry, idempotency and delivery audit.
- Quiet hours/category preferences where supported.
- States distinguish queued, provider-accepted, delivered (only with receipt), failed and suppressed.
Acceptance: real test device receives a notification; token lifecycle and preferences work; duplicate events do not duplicate notifications; provider acceptance is not falsely labelled handset delivery.

### 8) Owner Console, Licensing and Administration
- Protected owner authentication and console.
- Issue, revoke, expire and inspect licences.
- Device activation history, limits, session status and abuse alerts.
- Admin role assignment and permission audit.
- Provider configuration status without exposing secret values.
- Operational health, queue, ingestion and notification dashboards.
- Destructive actions require confirmation and are audited.
Acceptance: owner-only routes reject member/anonymous requests server-side; revoked devices lose access; secrets are never returned to clients.

### 9) AI Research Pipeline and Agent Network
- Queue-based jobs with retries, timeouts, idempotency and durable status.
- Current minimum reliable pipeline: evidence extractor, adversarial reviewer and research synthesizer.
- Eleven proposed agent roles for later expansion: market-data quality, technical-structure analyst, order-flow analyst, macro/news analyst, event/session analyst, quantitative researcher, strategy tester, risk-policy auditor, adversarial reviewer, evidence/citation auditor and research synthesizer.
- Each agent receives scoped, timestamped sources and returns structured output with provenance.
- Orchestrator rejects invalid schemas, unsupported claims and conflicting evidence.
- Human review required before publication.
- AI output is research, not an executable signal.
Acceptance: repeatability tests pass; failures recover; claims trace to evidence; weak samples are labelled low quality; no unsupported signal/source is published.

### 10) Market Data Operations
- Provider adapters separated from UI.
- Symbol mapping and venue identity validation.
- Scheduled ingestion with bounded retries, rate-limit handling and backoff.
- Freshness thresholds per asset class/timeframe.
- Session/holiday-aware health classification.
- Reconciliation for missing intervals and duplicate candles.
- Provider status history, ingestion-run audit and alerting.
- REST polling is labelled periodic snapshots, never WebSocket realtime.
Acceptance: healthy, closed, delayed, stale, rate-limited, malformed and offline cases render correctly; crypto cadence and FX/metals sessions are tested separately.

### 11) Platform, Security, Quality and Release
- Expo/React Native TypeScript app, Android-first, responsive web export.
- Light, dark and system themes with persisted preference.
- Accessible controls, loading/empty/error states and offline-safe behaviour.
- CI: typecheck, lint where configured, unit/integration tests, security checks and web export.
- Android APK/AAB build and physical-device installation verification.
- Release notes, versioning, rollback, environment separation and secret rotation procedure.
- Desktop packaging only after mobile/web core is stable.
- No production release based only on compile or cloud build.
Acceptance: CI green; Android critical flows pass on a real device; no unresolved critical/high security issue; rollback is documented.

## 4. Technical architecture

Client: Expo, React Native, TypeScript and Expo Router. Secure local session storage, typed API client and consistent loading/error handling. Client navigation is not an authorisation boundary.

Backend: Supabase Postgres, Edge Functions for privileged APIs/provider adapters/orchestration/notifications, Cron for scheduled jobs, Storage for private assets when implemented. RLS on exposed schemas; least-privilege grants. SECURITY DEFINER functions are exceptional and tightly restricted.

AI: Ollama is the selected model runtime. Supabase Edge Functions call a network-reachable Ollama server through `OLLAMA_BASE_URL` and use `OLLAMA_MODEL` (default `qwen2.5:7b`). Keep the endpoint private behind HTTPS and access controls; optionally configure `OLLAMA_API_KEY` for an authenticated reverse proxy. AI failure must not break deterministic app functions.

Source/deployment: GitHub is canonical source. Every change is committed. CI evidence is tied to exact commit. Supabase migrations and function deployments are documented and reproducible. Separate environments where available.

## 5. Data domains

Verify the live schema before changing it. Required domains:
- identities, owner/admin roles, licences, devices and sessions;
- instruments, venues, providers, mappings and market sessions;
- candles, order-flow observations, ingestion runs and provider health;
- news, sources, economic events, holidays and relevance mappings;
- research jobs, agent runs, evidence, reviews and reports;
- datasets, versions, backtest configurations and immutable results;
- signals, validation results, state history and outcomes;
- courses, lessons, resources and member progress;
- journal entries, attachments and review reports;
- notification tokens, preferences, messages, dispatch attempts and receipts;
- audit events, security alerts and application configuration.

Do not create duplicate tables where an existing verified table serves the purpose.

## 6. Security and privacy
- Never expose Supabase service-role/secret keys or AI/provider credentials in client code.
- RLS on exposed tables; policies reflect ownership/role, not merely authenticated status.
- Review views for RLS bypass and SECURITY DEFINER execute grants.
- Validate user-controlled identifiers and state transitions server-side.
- Rate-limit auth, activation, uploads and expensive AI endpoints.
- Test IDOR/BOLA, replay, token theft, injection, SSRF and oversized payloads.
- Keep secrets out of logs, errors, Git and client responses.
- Minimise personal data and define retention/deletion rules.
- Run Supabase security/performance/health checks after relevant changes.
- Any unresolved critical/high finding blocks production release.

## 7. Testing and release gates

Automated:
1. TypeScript typecheck.
2. Lint/static analysis where configured.
3. Unit tests for market data, backtests, validation and state machines.
4. Supabase function/database integration tests.
5. AI contract, retry, timeout and repeatability tests.
6. Provider fixture tests including failure modes.
7. Security tests for role boundaries, RLS, grants and input validation.
8. Web export/build.
9. Android cloud build.
10. Dependency and secret scanning.

End-to-end:
- Fresh install, activation, login, logout, expiry and revocation.
- Owner/admin/member separation.
- Market search, market status, chart timeframes and stale-data blocking.
- News ingestion/status and event display.
- Research job through reviewed draft.
- Dataset import, backtest, save, reload and reproduce.
- Signal draft, validation, approval, member display and invalidation.
- Education publish/member access/tutor grounding.
- Journal create/edit/review/privacy.
- Push token registration, preferences and actual handset delivery.
- Theme persistence and restart.
- Offline, provider outage and recovery.

Release rules: no unresolved critical/high security issue; all required checks pass on release commit; no critical test skipped or hidden; physical Android verification recorded; unsupported markets visibly labelled; rollback documented; owner approves release. This blueprint does not authorise live trading, payments or public distribution.

## 8. Execution order

Do not skip a P0 blocker to build a new feature.
1. Baseline repository, database, functions, secret configuration (never secret values), CI and deployments.
2. Security closure: grants, RLS, function permissions, auth protections, secret handling and audit.
3. Market-data reliability: mappings, cadence, sessions, freshness, status and stale-data exclusion.
4. News/event reliability: provider health, deduplication, provenance and calendar/holiday dependency assessment.
5. AI pipeline reliability: repeat three-stage flow, failure/retry tests, evidence provenance and quality gates.
6. Quantitative lab: backtest correctness, dataset lifecycle and persistent reproducibility.
7. Signals: deterministic validation, admin approval, member read-only access and outcome tracking.
8. Education and journal: member access, tutor grounding, privacy and review.
9. Notifications: token lifecycle, preferences, dispatch and physical-device receipt.
10. Licensing and owner/member end-to-end tests.
11. UI/platform quality: chart rendering, themes, accessibility, responsive and offline/error states.
12. Release verification: full CI, Android build, physical-device tests, security re-audit and release decision.

## 9. Definition of done

A line is COMPLETE only when code/configuration is present in canonical repo or deployed environment; required database/function changes are applied and documented; automated tests pass; applicable integration/end-to-end checks pass; security is reviewed; and FEATURE_STATUS.md records evidence, date, environment and limitations.

Statuses:
- COMPLETE: all applicable acceptance tests passed.
- IN PROGRESS: implementation or tests remain.
- BLOCKED EXTERNAL: requires user-controlled credential, physical device, provider subscription, approval or unavailable third-party service.
- NOT STARTED: no implementation yet.
- NOT APPLICABLE: written reason required.

A successful build is not proof of feature correctness. A provider request is not proof of fresh data. A queued job is not proof of AI completion. A push ticket is not proof of handset delivery.

## 10. Baseline facts to recheck

These are 2 January 2027 audit facts, not permanent guarantees:
- 66 instruments registered; 19 had stored candle rows (16 crypto, EURUSD, GBPUSD, XAUUSD).
- Configured crypto candle coverage exists; freshness/cadence need ongoing validation.
- Forex/gold stored data requires session-aware verification; weekend closure is not provider failure.
- Indices, stocks, energy/commodities had no validated live feeds.
- Order-flow was periodic Binance Spot and USD-M perpetual REST snapshots, not multi-venue streaming.
- RSS/GDELT ingestion existed but reliability/freshness needed testing.
- No verified economic calendar or official holiday provider was connected.
- One successful previous-provider three-stage research run exists; it produced a low-quality private draft from a narrow BTCUSDT sample. Repeatability remains outstanding.
- Deterministic backtest engine/tests exist; persistent reports and dataset lifecycle remain outstanding.
- Signal validation exists; publication/member display need end-to-end verification.
- Notification trigger permissions were hardened; no device token or confirmed handset delivery existed.
- Physical Android install, owner login and full member journey remain unverified.
- Supabase leaked-password protection was reported disabled and needs owner-side Auth review.
Recheck before relying on any baseline fact.

## 11. Progress log contract

For each execution session, record date/time, commit/deployment reference, exact work, tests and results, failures/remediation, blockers and updated feature-register references. FEATURE_STATUS.md records live evidence. Neither document may claim completion without test evidence.
