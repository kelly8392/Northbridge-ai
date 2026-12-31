# Quantitative Research Engine — Initial Core

## Implemented foundations

The repository contains a deterministic OHLCV backtest core in `lib/backtest.ts`, historical CSV validation in `lib/historical-data.ts`, and an analyst-annotated Alchemist/MSNR evaluator in `lib/msnr.ts`.

The current Quant Lab screen in `app/research.tsx` supports:
- Pasting and parsing historical OHLCV CSV data in the current screen session.
- Reviewing candle count, date range and price summary.
- Annotating MSNR setups with level type, timeframe, freshness, higher-timeframe storyline, market structure and confirmation.
- Configuring initial capital, risk percentage, spread, slippage and commission.
- Running the deterministic backtest and inspecting summary metrics and individual trade outcomes.

Historical CSV datasets can now be saved to a private, device-bound Quant Lab library and loaded again after a restart. Persistent imports are limited to 20,000 candles per dataset. The API validates OHLCV values and timestamp order on the server, stores data in ordered 250-candle chunks, and verifies the stored candle count when loading. The database is not directly exposed to client roles; access is mediated by the Northbridge activation session and Quant Lab licence scope. Backtest runs and their trade-by-trade reports are still session-only and are not yet persisted.

## Backtest inputs and outputs

Inputs:
- Chronologically ordered OHLCV candles.
- A strategy evaluator that emits a long/short signal, stop-loss and take-profit after a completed candle.
- Optional entry zone; the adjusted simulated fill must fall inside it.
- Initial capital, risk percentage, spread, slippage and per-unit commission assumptions.

Outputs:
- Closed trade records and exit reasons.
- Net P/L, return, ending equity, win rate, profit factor, expectancy and average R.
- Maximum closed-equity drawdown.
- Invalid-signal and skipped-signal counts.
- An explicit list of modelling assumptions.

## Execution rules

- A signal is evaluated after the signal candle closes.
- Entry is filled at the next candle open, adjusted for half-spread and slippage.
- If an entry zone is supplied, the adjusted fill must be inside that zone or the setup is skipped.
- Position size is based on the configured percentage of current equity divided by the entry-to-stop distance.
- One position is open at a time.
- If stop-loss and take-profit are both touched within one candle, stop-loss is assumed first.
- The entry candle is checked for stop/target hits after the next-open fill.
- Commission is charged on entry and exit.

## MSNR boundary

The evaluator accepts explicitly annotated MSNR setups. It preserves:
- Open-Close Level (OCL), A-shaped resistance, V-shaped support, SBR, RBS or other analyst-selected level type.
- Fresh/unfresh classification and the level's timeframe.
- Higher-timeframe storyline, market-structure observation and entry confirmation.
- Entry zone, stop-loss and TP1, with conservative TP1 reward-to-risk of at least 1:2.

It does **not** automatically detect OCL, A/V formations, freshness, SBR/RBS or the complete Alchemist methodology from raw candles. Those rules must be explicitly defined and validated against labelled examples before automation is claimed.

## Historical CSV validation

The CSV parser supports common time/date and OHLCV column aliases, quoted fields, Unix seconds/milliseconds and ISO timestamps. It validates positive prices, non-negative volume, chronological ordering, duplicate timestamps, OHLC consistency and configurable row limits. It returns parsed candles and warnings; it does not fetch market data from a provider.

## Not modelled yet

- Provider-driven historical ingestion, licensed live/historical market-data adapters, dataset deletion/versioning and durable backtest-run reports.
- A visual strategy builder or general multi-method strategy registry.
- Partial exits, pyramiding, multi-position portfolios, swaps/funding, margin, leverage liquidation, variable spreads or broker-specific fill logic.
- Walk-forward testing, Monte Carlo, optimisation, regime analysis or comprehensive overfitting diagnostics.
- Persisted research jobs, runs, reports, review workflows or outcome tracking.
- Automatic full-Alchemist/MSNR pattern detection.
- Broker integration or live order execution.

## Validation

Backtest, historical-data, MSNR and shared research-contract tests live in `lib/*.test.mjs` and run with `npm run test:engines`. CI also runs TypeScript validation and the desktop web export.

## Safety and interpretation

A backtest is only as reliable as its data and execution assumptions. Results must be labelled historical simulations, not forecasts or guarantees. Disclose skipped setups, missing data, fees and modelling assumptions. Live order execution is outside this module and remains disabled.


## Persistence verification — 31 December 2026

A temporary Quant Lab test licence and device session were created, used to save 50 BTCUSDT 1-minute candles through the deployed Edge Function, and then used to reload the dataset. The API returned HTTP 200 for save and load, returned all 50 candles, and passed the stored SHA-256 content-fingerprint check. The temporary dataset, chunks, licence, device, session and HTTP response records were deleted after the test.

This verifies the server-side persistence path and device/licence scoping. It does not replace a physical Android/desktop UI test with a real customer licence.
