# Quantitative Research Engine — Initial Core

## Implemented

The repository contains a deterministic OHLCV backtest core in `lib/backtest.ts`.

It accepts:
- Chronologically ordered OHLCV candles.
- A strategy evaluator that emits a long/short signal, stop-loss and take-profit after a completed candle.
- Initial capital, risk percentage, spread, slippage and per-unit commission assumptions.

The engine returns:
- Closed trade records and exit reasons.
- Net P/L, return, win rate, profit factor, expectancy and average R.
- Maximum closed-equity drawdown.
- Invalid-signal counts.
- An explicit list of modelling assumptions.

## Execution rules

- A signal is evaluated after the signal candle closes.
- Entry is filled at the next candle open, adjusted for half-spread and slippage.
- Position size is based on the configured percentage of current equity divided by the entry-to-stop distance.
- One position is open at a time.
- If stop-loss and take-profit are both touched within one candle, stop-loss is assumed first.
- The entry candle is checked for stop/target hits after the next-open fill.
- Commission is charged on entry and exit.

## Not modelled yet

This is a calculation core, not a finished Quant Lab product. It does not yet include:
- CSV upload, dataset management or historical data ingestion.
- A visual strategy builder or user-facing backtest interface.
- The user's full Alchemist/MSNR rule set. The strategy evaluator is deliberately injectable; no unconfirmed OCL, SBR/RBS or structure rules are invented.
- Partial exits, pyramiding, multi-position portfolios, swaps/funding, margin, leverage liquidation, variable spreads or broker-specific fill logic.
- Walk-forward testing, Monte Carlo, optimisation, regime analysis or overfitting diagnostics.
- Persistent storage of runs and reports.

## Validation

Tests are maintained in `lib/backtest.test.mjs` and run with `npm run test:backtest`. The CI pipeline runs these tests before web export and Android APK build.

## Safety

A backtest is only as reliable as its data and execution assumptions. Results must be labelled historical simulations, not forecasts or guarantees. Live order execution is outside this module and remains disabled.
