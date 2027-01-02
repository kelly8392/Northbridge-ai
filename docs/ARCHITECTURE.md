# Northbridge Architecture

> **Implementation status:** This document describes the target architecture and boundaries. Do not assume every component is connected or production-ready. See the [Feature Availability Register](FEATURE_STATUS.md) for the current verified implementation state and blockers.

## Product boundaries

Northbridge is one private market-intelligence ecosystem with four user-facing departments:

1. Market Intelligence
2. Signals & optional Automated Trading
3. Research & Fundamental Intelligence
4. Administrator-controlled Education Centre

**Northbridge Research is the central intelligence authority across all four departments.** It is a shared platform capability, not a fifth user-facing department and not merely an MSNR backtesting screen. Its remit includes technical, fundamental, quantitative, market-intelligence, strategy and risk research. See [Research Architecture](RESEARCH_ARCHITECTURE.md).

A single backend, data model and permission system supports both Android and desktop web clients. Northbridge Source is a private owner console for activation, licence issuance, device management and revocation.

## Initial architecture

- **Android client:** React Native, Expo SDK 58, TypeScript and Expo Router.
- **Desktop web client:** Expo web / React Native Web with responsive desktop layouts; same backend and shared application domain.
- **API:** Python / FastAPI for the planned research and orchestration services, alongside existing Supabase Edge Functions.
- **Database:** Supabase PostgreSQL.
- **File storage:** Supabase Storage or an equivalent private object store.
- **AI orchestration:** server-side agent services with explicit tool permissions.
- **Research services:** shared ingestion, data validation, analysis, backtesting, evaluation and publication pipeline.
- **Market data:** provider adapters for live and historical feeds.
- **Execution:** broker/exchange adapters behind explicit user consent and an independent risk gateway.

## Research authority

Research discovers, tests, validates and records intelligence for the ecosystem. Its specialist domains are technical, fundamental, quantitative, market intelligence, strategy and risk research. MSNR/Alchemist is one methodology within Technical Research. Other methods may be studied only with explicit specifications, versioning and validation.

Research outputs must preserve provenance, timestamps, freshness, evidence, uncertainty, limitations and invalidation conditions. Market Intelligence, Signals and Education consume approved outputs through permission-checked interfaces. Research cannot bypass the independent risk gateway or authorise live trading.

## Access model

There is no public end-user registration or ordinary user login.

The owner authenticates to the private Northbridge Source console. The owner issues signed licences for one or more modules. A device redeems a one-time activation code, and the backend binds the resulting licence to that device.

Module identifiers:
- NB-APP-001 — Market Intelligence.
- NB-APP-002 — Signals & Automated Trading.
- NB-APP-003 — Research & Fundamental Intelligence.
- NB-APP-004 — Education Centre.

The identifiers are labels, not secrets. Security depends on high-entropy codes, server-side validation, signed licences, device binding, rate limits and revocation.

## Trading safety boundary

Signal generation does not require a broker connection. Broker connection is optional. Account connection alone never enables execution. Live execution requires a separate explicit opt-in, user-defined risk limits, secure credential handling and independent server-side risk checks.

The first implementation must use paper trading. No live order placement is enabled in the foundation build.

## Education publishing boundary

Only an authenticated and authorised administrator can create, edit, publish or delete educational content. App recipients can view and download only content permitted by the administrator.

## Data security

- Never ship Supabase service-role keys or broker secrets in the Android or web client.
- Keep privileged operations on the backend.
- Apply least-privilege database policies.
- Keep private storage buckets private.
- Record licence, administrator, research publication and execution actions in audit logs.
- Validate all external market data and identify stale or missing feeds.
- Separate AI-generated interpretation from verified source facts.

## Delivery approach

Build and verify the shared Android/desktop foundation, owner licensing and secure access first. Then build shared data infrastructure and the central Research pipeline. Integrate validated outputs into Market Intelligence, Signals and Education. Add paper execution only after the risk gateway and failure-mode tests are complete. Live execution remains a separate, later release gate.
