# NORTHBRIDGE AI MARKET ECOSYSTEM

**Markets. Intelligence. Discipline.**

A private, Android-first financial market intelligence application with four integrated departments:

1. Market Intelligence
2. Automated Trading & Signals
3. Fundamental News & Quantitative Research
4. Administrator-controlled Education Centre

Access is controlled through owner-issued activation licences. There is no public registration or ordinary end-user login.

## Master blueprint and completion contract

See [docs/MASTER_BLUEPRINT.md](docs/MASTER_BLUEPRINT.md) for the complete 11-workstream product scope, architecture, acceptance criteria, testing gates and execution order. [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md) remains the evidence-based live status register. A feature is complete only after its applicable tests and verification pass.

## Blueprint and availability

See [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md) for the audited product blueprint and feature-by-feature availability register. It distinguishes implemented, deployed, connected, tested and production-ready capabilities, and records known blockers and remaining work. Status labels are evidence-based and must be updated after each material release.

## Project status

**Mobile and desktop foundation:** Expo SDK 58 app scaffold and platform-specific session storage are committed. GitHub Actions run [#54](https://github.com/kelly8392/Northbridge-ai/actions/runs/52858689193) passed TypeScript, all 11 engine tests and the desktop web export. The first Vercel deployment reached READY and remains protected by team SSO. Android APK builds are manually controlled through GitHub Actions.

**Market data foundation:** Supabase instrument registry, provider mapping, OHLCV candle storage, feed-health and Order Flow tables are deployed with RLS. A Vault-authenticated Supabase Cron job runs every 15 minutes, ingesting BTCUSDT Spot candles, separate Binance Spot and USD-M perpetual Order Flow snapshots, and official Federal Reserve, ECB and Bank of England RSS releases. The licence-gated `get-market-overview` endpoint exposes the stored market data.

**Quantitative Research:** A deterministic OHLCV backtest core now models next-bar entries, stop/target exits, position sizing, spread, slippage, commission and key performance metrics. Six backtest tests pass. The engine is integrated into the Research screen's analyst-annotated MSNR Quant Lab. CSV imports are validated and can be saved to a private, activation-device-bound dataset library (up to 20,000 candles per dataset). Backtest run reports are still session-only.

**Signal risk controls:** Active BUY/SELL signals are validated against the full entry zone, stop-loss, TP1/TP2 and a conservative minimum 1:2 TP1 risk/reward. The admin workspace calculates the ratio and rejects invalid active signals; the member screen flags invalid legacy signals.

**Owner and member foundation:** Northbridge Source licensing, member dashboard, department routes, signals/news readers and administrator publishing workspace are committed. Physical-device activation and owner-login testing remain pending.

## Operating principles

- Signal access works without connecting a broker.
- Broker connection is optional.
- Connecting an account does not authorise trades.
- Automated execution requires explicit user enablement and risk limits.
- Education content can only be published by authorised administrators.
- The owner controls activation-code issuance and revocation.
- Never commit API keys, broker credentials, service-role keys or other secrets.
- Never present placeholder data as live market data or simulated performance as real results.

## Planned technology

- Mobile: React Native + Expo + TypeScript
- Backend: Supabase Edge Functions
- Database and storage: Supabase
- Source control: GitHub
- Market data, AI and broker integrations: selected and validated provider by provider

The mobile application targets the stable Expo SDK 58 line. Expo SDK 59 is in beta as of the project start date and is not selected for the initial production foundation.

## Repository layout

- `app/` — Expo Router screens, including the member departments, private `/source` owner console and `/admin` workspace
- `docs/` — product, architecture and delivery documentation
- `assets/` — application artwork and static assets (to be added)
- `services/` — future backend service contracts and integration notes
- `lib/` — mobile activation, owner authentication and public market-content client

## Getting started

Use Node.js 22.13 or later.

```bash
npm install
npx expo start
```

If the local Expo environment reports package alignment issues, run:

```bash
npx expo install --fix
npx expo-doctor
```

## Current limitations

- The app has not yet been installed and tested on a physical Android device. A cloud APK build is in progress; a successful cloud build still requires physical-phone verification.
- Scheduled ingestion is verified and producing BTCUSDT Spot candles, Binance Spot/perpetual Order Flow snapshots and official institutional news records. It is a 15-minute REST snapshot pipeline, not a WebSocket stream. Gold/Forex broker feeds, other crypto symbols, other venues and a broad licensed financial-news provider remain unconfigured. The Ollama endpoint used by Research, the Education AI tutor and member journal AI review still needs to be configured.
- Signals are published by administrators and are view-only. Broker linking and automated execution are not implemented.
- Quant Lab currently supports CSV import, server-validated persistent datasets, reload from the device-bound library and deterministic MSNR backtesting. Provider-sourced historical data, dataset deletion/versioning, and persistent backtest reports remain outstanding.
- Education currently accepts hosted resource links. Direct PDF/video uploads require Supabase Storage integration.
- The owner console and admin workspace have not yet been tested through a successful physical-device owner login. EAS profiles are configured; the latest Android APK build must still complete and be installed on a physical device.
- Activation attempts are limited to 5 per hashed device and 20 per hashed source IP per 15 minutes. Device limits are enforced transactionally. Alerting, concurrency testing and physical-device end-to-end security testing remain required before public distribution.
- Never add a Supabase secret key to this repository or the mobile app. The publishable key is intentionally public; privileged access remains server-side.
