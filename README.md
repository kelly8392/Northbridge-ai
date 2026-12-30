# NORTHBRIDGE AI MARKET ECOSYSTEM

**Markets. Intelligence. Discipline.**

A private, Android-first financial market intelligence application with four integrated departments:

1. Market Intelligence
2. Automated Trading & Signals
3. Fundamental News & Quantitative Research
4. Administrator-controlled Education Centre

Access is controlled through owner-issued activation licences. There is no public registration or ordinary end-user login.

## Project status

**Mobile and desktop foundation:** Expo SDK 58 app scaffold and platform-specific session storage are committed. GitHub Actions run [#39](https://github.com/kelly8392/Northbridge-ai/actions/runs/52857919186) passed TypeScript, all six backtest tests and the desktop web export. The initial Vercel deployment reached READY and remains protected by team SSO; the latest source commit is rebuilding. The Android APK workflow now runs automatically when app or engine code changes.

**Market data foundation:** Supabase instrument registry, provider mapping, OHLCV candle storage and feed-health tables are deployed with RLS. The licence-gated `get-market-overview` endpoint is deployed. No live provider is configured yet, so the app correctly shows no fabricated prices.

**Quantitative Research:** An initial deterministic OHLCV backtest calculation core has been added with explicit spread, slippage, commission, position sizing, conservative same-candle handling and metrics. Six automated tests pass. The engine is not yet connected to a historical-data importer or Quant Lab screen.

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
- Live market prices, chart scanning, AI analysis and news ingestion are not yet connected to external data providers. Market overview currently reads only validated candles already ingested into Supabase.
- Signals are published by administrators and are view-only. Broker linking and automated execution are not implemented.
- The Quantitative Research Lab UI and historical data import remain to be built. A generic backtest calculation core exists but is not yet integrated into the app or fed by historical datasets.
- Education currently accepts hosted resource links. Direct PDF/video uploads require Supabase Storage integration.
- The owner console and admin workspace have not yet been tested through a successful physical-device owner login. EAS profiles are configured, but an Android APK/AAB has not yet been built.
- Activation-code rate limiting and transactional enforcement of simultaneous device limits must be completed before public distribution.
- Never add a Supabase secret key to this repository or the mobile app. The publishable key is intentionally public; privileged access remains server-side.
