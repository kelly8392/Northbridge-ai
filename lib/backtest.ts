export type Candle = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type TradeSide = "long" | "short";
export type ExitReason = "stop_loss" | "take_profit" | "end_of_data";

export type BacktestSignal = {
  side: TradeSide;
  stopLoss: number;
  takeProfit: number;
  rationale?: string;
  entryZone?: { low: number; high: number };
};

export type BacktestConfig = {
  initialCapital: number;
  riskPercent: number;
  spread: number;
  slippage: number;
  commissionPerUnit: number;
};

export type ClosedTrade = {
  side: TradeSide;
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  units: number;
  grossPnl: number;
  fees: number;
  netPnl: number;
  rMultiple: number;
  exitReason: ExitReason;
  rationale?: string;
};

export type BacktestMetrics = {
  initialCapital: number;
  endingCapital: number;
  netPnl: number;
  returnPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRatePercent: number;
  profitFactor: number | null;
  expectancy: number;
  averageR: number;
  maxDrawdownPercent: number;
};

export type BacktestResult = {
  metrics: BacktestMetrics;
  trades: ClosedTrade[];
  skippedSignals: number;
  assumptions: string[];
};

export type StrategyEvaluator = (
  candles: readonly Candle[],
  signalBarIndex: number,
) => BacktestSignal | null;

const EPSILON = 1e-10;

function assertFinitePositive(value: number, name: string, allowZero = false) {
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    throw new Error(`${name} must be a finite ${allowZero ? "non-negative" : "positive"} number.`);
  }
}

function validateCandles(candles: readonly Candle[]) {
  if (candles.length < 2) throw new Error("At least two candles are required.");
  let previousTime = -Infinity;

  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i];
    const values = [candle.open, candle.high, candle.low, candle.close];
    if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
      throw new Error(`Candle ${i} contains an invalid OHLC price.`);
    }
    if (candle.high + EPSILON < Math.max(candle.open, candle.close, candle.low)
      || candle.low - EPSILON > Math.min(candle.open, candle.close, candle.high)) {
      throw new Error(`Candle ${i} has inconsistent OHLC values.`);
    }
    if (candle.volume !== undefined && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
      throw new Error(`Candle ${i} has invalid volume.`);
    }
    const time = Date.parse(candle.time);
    if (!Number.isFinite(time) || time <= previousTime) {
      throw new Error("Candles must have valid, strictly ascending timestamps.");
    }
    previousTime = time;
  }
}

function validSignal(signal: BacktestSignal, signalClose: number): boolean {
  if (!signal || !["long", "short"].includes(signal.side)) return false;
  if (![signal.stopLoss, signal.takeProfit].every((value) => Number.isFinite(value) && value > 0)) return false;
  return signal.side === "long"
    ? signal.stopLoss < signalClose && signal.takeProfit > signalClose
    : signal.stopLoss > signalClose && signal.takeProfit < signalClose;
}

export function runBacktest(
  candles: readonly Candle[],
  evaluate: StrategyEvaluator,
  config: BacktestConfig,
): BacktestResult {
  validateCandles(candles);
  assertFinitePositive(config.initialCapital, "initialCapital");
  assertFinitePositive(config.riskPercent, "riskPercent");
  assertFinitePositive(config.spread, "spread", true);
  assertFinitePositive(config.slippage, "slippage", true);
  assertFinitePositive(config.commissionPerUnit, "commissionPerUnit", true);
  if (config.riskPercent > 100) throw new Error("riskPercent cannot exceed 100.");

  let equity = config.initialCapital;
  let peakEquity = equity;
  let maxDrawdown = 0;
  let openTrade: Omit<ClosedTrade, "exitTime" | "exitPrice" | "grossPnl" | "fees" | "netPnl" | "rMultiple" | "exitReason"> | null = null;
  let skippedSignals = 0;
  const trades: ClosedTrade[] = [];

  const closeTrade = (exitTime: string, rawExitPrice: number, exitReason: ExitReason) => {
    if (!openTrade) return;
    const direction = openTrade.side === "long" ? 1 : -1;
    const exitAdjustment = config.spread / 2 + config.slippage;
    const exitPrice = rawExitPrice - direction * exitAdjustment;
    const grossPnl = direction * (exitPrice - openTrade.entryPrice) * openTrade.units;
    const fees = config.commissionPerUnit * openTrade.units * 2;
    const netPnl = grossPnl - fees;
    const initialRisk = Math.abs(openTrade.entryPrice - openTrade.stopLoss) * openTrade.units;
    const rMultiple = initialRisk > 0 ? netPnl / initialRisk : 0;

    const trade: ClosedTrade = {
      ...openTrade,
      exitTime,
      exitPrice,
      grossPnl,
      fees,
      netPnl,
      rMultiple,
      exitReason,
    };
    trades.push(trade);
    equity += netPnl;
    peakEquity = Math.max(peakEquity, equity);
    if (peakEquity > 0) maxDrawdown = Math.max(maxDrawdown, (peakEquity - equity) / peakEquity);
    openTrade = null;
  };

  const checkExit = (candle: Candle) => {
    if (!openTrade) return null;
    const stopTouched = openTrade.side === "long"
      ? candle.low <= openTrade.stopLoss
      : candle.high >= openTrade.stopLoss;
    const targetTouched = openTrade.side === "long"
      ? candle.high >= openTrade.takeProfit
      : candle.low <= openTrade.takeProfit;

    // Conservative same-candle rule: when both levels are touched, assume the stop is hit first.
    if (stopTouched) return { price: openTrade.stopLoss, reason: "stop_loss" as const };
    if (targetTouched) return { price: openTrade.takeProfit, reason: "take_profit" as const };
    return null;
  };

  for (let i = 1; i < candles.length; i += 1) {
    const candle = candles[i];

    const existingExit = checkExit(candle);
    if (existingExit) {
      closeTrade(candle.time, existingExit.price, existingExit.reason);
      continue;
    }

    if (!openTrade) {
      const signal = evaluate(candles, i - 1);
      if (!signal) continue;
      if (!validSignal(signal, candles[i - 1].close)) {
        skippedSignals += 1;
        continue;
      }

      // Signals are evaluated after a completed bar and filled at the next bar's open.
      // An explicit entry zone is a hard filter: no fill is invented outside it.
      if (signal.entryZone && (candle.open < signal.entryZone.low || candle.open > signal.entryZone.high)) {
        skippedSignals += 1;
        continue;
      }
      const direction = signal.side === "long" ? 1 : -1;
      const entryPrice = candle.open + direction * (config.spread / 2 + config.slippage);
      const stopDistance = Math.abs(entryPrice - signal.stopLoss);
      const targetIsValid = signal.side === "long"
        ? signal.takeProfit > entryPrice
        : signal.takeProfit < entryPrice;
      const stopIsValid = signal.side === "long"
        ? signal.stopLoss < entryPrice
        : signal.stopLoss > entryPrice;

      if (!targetIsValid || !stopIsValid || stopDistance <= EPSILON) {
        skippedSignals += 1;
        continue;
      }

      const riskBudget = equity * (config.riskPercent / 100);
      const units = riskBudget / stopDistance;
      if (!Number.isFinite(units) || units <= 0) {
        skippedSignals += 1;
        continue;
      }

      openTrade = {
        side: signal.side,
        entryTime: candle.time,
        entryPrice,
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
        units,
        rationale: signal.rationale,
      };

      // The entry candle can hit a protective level after the next-open fill.
      const entryCandleExit = checkExit(candle);
      if (entryCandleExit) closeTrade(candle.time, entryCandleExit.price, entryCandleExit.reason);
    }
  }

  if (openTrade) {
    const last = candles[candles.length - 1];
    closeTrade(last.time, last.close, "end_of_data");
  }

  const wins = trades.filter((trade) => trade.netPnl > 0);
  const losses = trades.filter((trade) => trade.netPnl < 0);
  const grossWins = wins.reduce((sum, trade) => sum + trade.netPnl, 0);
  const grossLosses = Math.abs(losses.reduce((sum, trade) => sum + trade.netPnl, 0));
  const totalR = trades.reduce((sum, trade) => sum + trade.rMultiple, 0);

  return {
    metrics: {
      initialCapital: config.initialCapital,
      endingCapital: equity,
      netPnl: equity - config.initialCapital,
      returnPercent: ((equity - config.initialCapital) / config.initialCapital) * 100,
      totalTrades: trades.length,
      winningTrades: wins.length,
      losingTrades: losses.length,
      winRatePercent: trades.length ? (wins.length / trades.length) * 100 : 0,
      profitFactor: grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? null : 0,
      expectancy: trades.length ? trades.reduce((sum, trade) => sum + trade.netPnl, 0) / trades.length : 0,
      averageR: trades.length ? totalR / trades.length : 0,
      maxDrawdownPercent: maxDrawdown * 100,
    },
    trades,
    skippedSignals,
    assumptions: [
      "Signals are evaluated on completed candles and entered at the next candle open; when an entry zone is supplied, the next open must be inside that zone or the setup is skipped.",
      "Only one position is held at a time; pyramiding and partial exits are not modelled.",
      "If stop-loss and take-profit are both touched in one candle, stop-loss is assumed first.",
      "Spread and slippage are modelled as fixed price adjustments; commission is charged per unit on entry and exit.",
      "Position size is based on a fixed percentage of current equity and the entry-to-stop distance.",
      "Funding, swaps, margin, leverage liquidation, gaps beyond stop prices and broker-specific execution rules are not modelled.",
      "This engine evaluates supplied OHLCV data only; it does not generate or validate a trading strategy.",
    ],
  };
}
