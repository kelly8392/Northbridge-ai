# Northbridge Architecture

## Product boundaries

The mobile application contains four departments:

1. Market Intelligence
2. Signals & optional Automated Trading
3. Fundamental News & Quantitative Research
4. Administrator-controlled Education Centre

A single backend supports the application. Northbridge Source is a private owner console for activation, licence issuance, device management and revocation.

## Initial architecture

- **Android client:** React Native, Expo SDK 58, TypeScript and Expo Router.
- **API:** Python / FastAPI.
- **Database:** Supabase PostgreSQL.
- **File storage:** Supabase Storage or an equivalent private object store.
- **AI orchestration:** server-side agent services with explicit tool permissions.
- **Market data:** provider adapters for live and historical feeds.
- **Execution:** broker/exchange adapters behind explicit user consent and an independent risk gateway.

## Access model

There is no public end-user registration or ordinary user login.

The owner authenticates to the private Northbridge Source console. The owner issues signed licences for one or more modules. A device redeems a one-time activation code, and the backend binds the resulting licence to that device.

Module identifiers:
- NB-APP-001 — Market Intelligence
- NB-APP-002 — Signals & Automated Trading
- NB-APP-003 — Fundamental News & Quantitative Research
- NB-APP-004 — Education Centre

The identifiers are labels, not secrets. Security depends on high-entropy codes, server-side validation, signed licences, device binding, rate limits and revocation.

## Trading safety boundary

Signal generation does not require a broker connection. Broker connection is optional. Account connection alone never enables execution. Live execution requires a separate explicit opt-in, user-defined risk limits, secure credential handling and independent server-side risk checks.

The first implementation must use paper trading. No live order placement is enabled in the foundation build.

## Education publishing boundary

Only an authenticated and authorised administrator can create, edit, publish or delete educational content. App recipients can view and download only content permitted by the administrator.

## Data security

- Never ship Supabase service-role keys or broker secrets in the mobile app.
- Keep privileged operations on the backend.
- Apply least-privilege database policies.
- Keep private storage buckets private.
- Record licence, administrator and execution actions in audit logs.
- Validate all external market data and identify stale or missing feeds.
- Separate AI-generated interpretation from verified source facts.

## Delivery approach

Build the mobile shell first, then owner licensing, then market-data and signal services, then research/news, education publishing and finally optional paper/live execution after validation.
