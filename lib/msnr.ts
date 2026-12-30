import type { BacktestSignal, Candle, StrategyEvaluator } from "./backtest";

/**
 * Northbridge MSNR setup contract.
 * Setups are explicitly annotated from the Alchemist/MSNR process. This module
 * validates and translates those annotations; it does not invent OCL or
 * structure-detection rules from raw candles.
 */
export type MsnrLevelKind =
  | "ocl"
  | "a_resistance"
  | "v_support"
  | "sbr"
  | "rbs"
  | "other";

export type MsnrSetup = {
  signalTime: string;
  side: "long" | "short";
  entryZone: { low: number; high: number };
  stopLoss: number;
  takeProfit1: number;
  level: {
    kind: MsnrLevelKind;
    timeframe: string;
    freshness: "fresh" | "unfresh";
    price?: number;
    label?: string;
  };
  context: {
    higherTimeframeStoryline: string;
    marketStructure: string;
    confirmation: string;
  };
};

export type MsnrValidation = {
  valid: boolean;
  errors: string[];
  conservativeRewardRisk: number | null;
};

const positive = (n: number) => Number.isFinite(n) && n > 0;

export function validateMsnrSetup(setup: MsnrSetup, minimumRewardRisk = 2): MsnrValidation {
  const errors: string[] = [];
  if (!setup || typeof setup !== "object") {
    return { valid: false, errors: ["An MSNR setup is required."], conservativeRewardRisk: null };
  }

  if (!Number.isFinite(Date.parse(setup.signalTime))) errors.push("Signal time must be a valid timestamp.");
  if (setup.side !== "long" && setup.side !== "short") errors.push("Direction must be long or short.");

  const low = setup.entryZone?.low;
  const high = setup.entryZone?.high;
  if (!positive(low) || !positive(high) || low > high) errors.push("Entry zone must contain valid prices with low no greater than high.");
  if (!positive(setup.stopLoss)) errors.push("Stop loss must be a positive price.");
  if (!positive(setup.takeProfit1)) errors.push("Take-profit 1 must be a positive price.");

  const levelKinds: MsnrLevelKind[] = ["ocl", "a_resistance", "v_support", "sbr", "rbs", "other"];
  if (!setup.level || !levelKinds.includes(setup.level.kind)) errors.push("A recognised MSNR level type is required.");
  if (!setup.level?.timeframe?.trim()) errors.push("The timeframe of the reference level is required.");
  if (!setup.level?.freshness || !["fresh", "unfresh"].includes(setup.level.freshness)) errors.push("Level freshness must be identified as fresh or unfresh.");
  if (setup.level?.price !== undefined && !positive(setup.level.price)) errors.push("Reference level price must be positive.");

  if (!setup.context?.higherTimeframeStoryline?.trim()) errors.push("Higher-timeframe storyline is required.");
  if (!setup.context?.marketStructure?.trim()) errors.push("Market-structure observation is required.");
  if (!setup.context?.confirmation?.trim()) errors.push("Entry confirmation is required.");

  let rr: number | null = null;
  if (setup.side === "long" && positive(low) && positive(high) && positive(setup.stopLoss) && positive(setup.takeProfit1) && low <= high) {
    if (setup.stopLoss >= low) errors.push("For a long setup, stop loss must be below the entry zone.");
    if (setup.takeProfit1 <= high) errors.push("For a long setup, TP1 must be above the entry zone.");
    const risk = high - setup.stopLoss;
    if (risk > 0) rr = (setup.takeProfit1 - high) / risk;
  } else if (setup.side === "short" && positive(low) && positive(high) && positive(setup.stopLoss) && positive(setup.takeProfit1) && low <= high) {
    if (setup.stopLoss <= high) errors.push("For a short setup, stop loss must be above the entry zone.");
    if (setup.takeProfit1 >= low) errors.push("For a short setup, TP1 must be below the entry zone.");
    const risk = setup.stopLoss - low;
    if (risk > 0) rr = (low - setup.takeProfit1) / risk;
  }

  if (rr !== null && (!Number.isFinite(rr) || rr < minimumRewardRisk)) {
    errors.push(`Conservative TP1 reward-to-risk must be at least 1:${minimumRewardRisk}.`);
  }
  return { valid: errors.length === 0, errors, conservativeRewardRisk: rr };
}

/**
 * Backtest evaluator for analyst-annotated MSNR setups.
 * Signal is emitted after the matching candle closes; the shared backtest
 * engine fills at the next candle open.
 */
export function createMsnrEvaluator(setups: readonly MsnrSetup[], minimumRewardRisk = 2): StrategyEvaluator {
  const byTime = new Map<number, MsnrSetup>();
  for (const setup of setups) {
    const time = Date.parse(setup.signalTime);
    if (!Number.isFinite(time)) throw new Error("Every MSNR setup must have a valid signal timestamp.");
    if (byTime.has(time)) throw new Error("Only one MSNR setup may be assigned to a signal candle.");
    const validation = validateMsnrSetup(setup, minimumRewardRisk);
    if (!validation.valid) throw new Error(`Invalid MSNR setup at ${setup.signalTime}: ${validation.errors.join(" ")}`);
    byTime.set(time, setup);
  }

  return (candles: readonly Candle[], signalBarIndex: number): BacktestSignal | null => {
    const candle = candles[signalBarIndex];
    if (!candle) return null;
    const setup = byTime.get(Date.parse(candle.time));
    if (!setup) return null;
    return {
      side: setup.side,
      stopLoss: setup.stopLoss,
      takeProfit: setup.takeProfit1,
      entryZone: setup.entryZone,
      rationale: [
        `MSNR ${setup.level.kind.toUpperCase()} (${setup.level.freshness}) on ${setup.level.timeframe}`,
        `HTF: ${setup.context.higherTimeframeStoryline}`,
        `Structure: ${setup.context.marketStructure}`,
        `Confirmation: ${setup.context.confirmation}`,
      ].join(" | "),
    };
  };
}
