# Northbridge Paper Trading

## Current simulation scope

- One paper account is created per activated device.
- Starting virtual balance: USD 10,000.
- Initial instrument: Binance BTCUSDT Spot only.
- Entry price: last closed 1H candle from the configured Binance Spot feed.
- The current price must be inside the published signal entry zone.
- The signal must be active, unexpired and have valid levels with at least 1:2 conservative TP1 risk/reward.
- Default risk: 1% of paper balance.
- Maximum risk per position: 2%.
- Maximum aggregate open risk: 5%.
- Duplicate use of the same signal in one paper account is blocked.

## Exits and accounting

- Closed 1H candles after the entry candle are checked on member refresh.
- If SL and TP1 are touched in the same candle, the simulation assumes SL first.
- SL closes at the stop; TP1 closes the full paper position.
- A member may manually close at the latest closed 1H candle price.
- Gross P/L is recorded. Fees and slippage are not yet modelled.
- TP2 is stored with the position but partial TP1/TP2 scaling is not implemented.

## Security boundary

Paper accounts and positions have RLS enabled and no direct anon/authenticated table grants. Database open/close functions are invoker functions callable only by service_role. The Edge Function validates the Northbridge device session and licence scope.

This is a simulation, not broker execution. No real orders are transmitted. It has not yet passed full end-to-end or physical-device testing. Live execution remains disabled.
