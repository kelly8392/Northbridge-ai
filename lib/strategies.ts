import type { Candle, StrategyEvaluator } from "./backtest";

export type SmaCrossoverConfig = {
  fastPeriod: number;
  slowPeriod: number;
  stopPercent: number;
  rewardRisk: number;
};

function averageClose(candles: readonly Candle[], endIndex: number, period: number): number {
  let total = 0;
  for (let i = endIndex - period + 1; i <= endIndex; i += 1) total += candles[i].close;
  return total / period;
}

/**
 * A transparent baseline strategy for validating the backtest pipeline.
 * It is not an AI signal and makes no claim of profitability.
 */
export function createSmaCrossoverEvaluator(config: SmaCrossoverConfig): StrategyEvaluator {
  const { fastPeriod, slowPeriod, stopPercent, rewardRisk } = config;
  if (!Number.isInteger(fastPeriod) || fastPeriod < 2) throw new Error("Fast SMA period must be an integer of at least 2.");
  if (!Number.isInteger(slowPeriod) || slowPeriod <= fastPeriod) throw new Error("Slow SMA period must be an integer greater than the fast period.");
  if (!Number.isFinite(stopPercent) || stopPercent <= 0 || stopPercent > 50) throw new Error("Stop distance must be greater than 0% and no more than 50%.");
  if (!Number.isFinite(rewardRisk) || rewardRisk < 0.5 || rewardRisk > 20) throw new Error("Reward/risk must be between 0.5R and 20R.");

  return (candles, signalBarIndex) => {
    const requiredIndex = signalBarIndex - slowPeriod;
    if (requiredIndex < 0) return null;
    const previousFast = averageClose(candles, signalBarIndex - 1, fastPeriod);
    const previousSlow = averageClose(candles, signalBarIndex - 1, slowPeriod);
    const currentFast = averageClose(candles, signalBarIndex, fastPeriod);
    const currentSlow = averageClose(candles, signalBarIndex, slowPeriod);
    const close = candles[signalBarIndex].close;
    const distance = close * (stopPercent / 100);

    if (previousFast <= previousSlow && currentFast > currentSlow) {
      return { side: "long", stopLoss: close - distance, takeProfit: close + distance * rewardRisk, rationale: `SMA bullish crossover (${fastPeriod}/${slowPeriod})` };
    }
    if (previousFast >= previousSlow && currentFast < currentSlow) {
      return { side: "short", stopLoss: close + distance, takeProfit: close - distance * rewardRisk, rationale: `SMA bearish crossover (${fastPeriod}/${slowPeriod})` };
    }
    return null;
  };
}
