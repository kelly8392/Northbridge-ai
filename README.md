# NORTHBRIDGE AI MARKET ECOSYSTEM

**Markets. Intelligence. Discipline.**

A private, cross-platform financial market intelligence application for Windows PC and Android, with four integrated departments:

1. Market Intelligence
2. Automated Trading & Signals
3. Fundamental News & Quantitative Research
4. Administrator-controlled Education Centre

Access is controlled through owner-issued activation licences. There is no public registration or ordinary end-user login.

## Project status

**Milestone 1: Repository and mobile foundation — scaffold committed; device verification pending.**

**Milestone 2: Backend foundation — Supabase project, core database tables, row-level security, device activation/session validation functions, and licence-management function are deployed.** The owner allowlist still requires the owner's Supabase Auth user UUID, and the private owner-console interface is not yet built.

This repository is the source of truth for the project. Live market data, AI agents, news providers, quantitative execution engines and broker integrations remain future milestones.

## Operating principles

- Signal access works without connecting a broker.
- Broker connection is optional.
- Connecting an account does not authorise trades.
- Automated execution requires explicit user enablement and risk limits.
- Education content can only be published by authorised administrators.
- The owner controls activation-code issuance and revocation.
- Never commit API keys, broker credentials, service-role keys or other secrets.
- Never present placeholder data as live market data or simulated performance as real results.

## Client applications

- **Android:** React Native + Expo + TypeScript. The Android build is intended to be distributed as an installable APK.
- **Windows:** Electron + TypeScript. The Windows build targets both a guided NSIS installer (.exe) and a portable executable suitable for ZIP distribution.
- Both clients share the same Supabase backend, activation codes, licence scopes and device-binding rules. A licence must allow enough devices for the owner's intended phone + PC use.

## Planned technology

- Mobile: React Native + Expo + TypeScript
- Desktop: Electron + TypeScript
- Backend: Supabase Edge Functions
- Database and storage: Supabase
- Source control and build pipeline: GitHub Actions
- Market data, AI and broker integrations: selected and validated provider by provider

The mobile application targets the stable Expo SDK 58 line. Expo SDK 59 is in beta as of the project start date and is not selected for the initial production foundation.

## Repository layout

- `app/` — Expo Router screens
- `docs/` — product, architecture and delivery documentation
- `assets/` — application artwork and static assets (to be added)
- `services/` — future backend service contracts and integration notes
- `lib/` — mobile activation and backend client logic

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

## Build outputs

The GitHub Actions workflow `.github/workflows/build-clients.yml` is configured to build a Windows installer/portable package and an Android debug APK. These are CI build artifacts, not yet signed public releases. They must pass CI and device testing before distribution.

## Current limitations

- Mobile activation now calls the deployed activation endpoint and stores the returned session token using Expo SecureStore. This has not yet been tested on a physical Android device.
- The Windows desktop client is a new foundation on branch `platforms/desktop-windows`; its Windows build has not yet been run or verified.
- The owner-management Edge Function is deployed, but owner access is deny-by-default until an authorised owner Auth user is added to `public.owner_admins`.
- A private owner-console UI, market feeds, AI analysis, news ingestion, quantitative backtesting and broker execution are not yet implemented.
- Never add a Supabase secret key to this repository or the mobile app. The publishable key is intentionally public; database access remains locked behind server-side functions and RLS.
