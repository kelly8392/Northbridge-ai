export type SignalDraft = {
  direction: "buy" | "sell" | "neutral" | string;
  entryMin: number | string | null;
  entryMax: number | string | null;
  stopLoss: number | string | null;
  takeProfit1: number | string | null;
  takeProfit2?: number | string | null;
};

export type SignalValidation = {
  valid: boolean;
  errors: string[];
  calculatedRiskReward: number | null;
};

function numberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function validateSignalDraft(draft: SignalDraft, requirePublish = false): SignalValidation {
  const errors: string[] = [];
  const entryMin = numberOrNull(draft.entryMin);
  const entryMax = numberOrNull(draft.entryMax);
  const stopLoss = numberOrNull(draft.stopLoss);
  const takeProfit1 = numberOrNull(draft.takeProfit1);
  const takeProfit2 = numberOrNull(draft.takeProfit2);

  const supplied = [draft.entryMin, draft.entryMax, draft.stopLoss, draft.takeProfit1, draft.takeProfit2];
  if (supplied.some((value) => value !== null && value !== undefined && value !== "" && numberOrNull(value) === null)) {
    errors.push("All supplied price levels must be valid numbers.");
  }
  for (const [name, value] of [["Entry minimum", entryMin], ["Entry maximum", entryMax], ["Stop-loss", stopLoss], ["Take-profit 1", takeProfit1], ["Take-profit 2", takeProfit2]] as const) {
    if (value !== null && value <= 0) errors.push(`${name} must be greater than zero.`);
  }

  if (entryMin !== null && entryMax !== null && entryMin > entryMax) {
    errors.push("Entry minimum cannot exceed entry maximum.");
  }

  if (!requirePublish) return { valid: errors.length === 0, errors, calculatedRiskReward: null };

  if (draft.direction !== "buy" && draft.direction !== "sell") {
    errors.push("Only BUY or SELL signals can be published as actionable trade ideas.");
  }
  if (entryMin === null || entryMax === null || stopLoss === null || takeProfit1 === null) {
    errors.push("An active signal requires entry minimum, entry maximum, stop-loss and take-profit 1.");
  }
  if (errors.length) return { valid: false, errors, calculatedRiskReward: null };

  let risk: number;
  let reward: number;
  if (draft.direction === "buy") {
    if (stopLoss! >= entryMin!) errors.push("For a BUY signal, stop-loss must be below the entire entry zone.");
    if (takeProfit1! <= entryMax!) errors.push("For a BUY signal, TP1 must be above the entire entry zone.");
    if (takeProfit2 !== null && takeProfit2 <= takeProfit1!) errors.push("For a BUY signal, TP2 must be above TP1.");
    risk = entryMax! - stopLoss!;
    reward = takeProfit1! - entryMax!;
  } else {
    if (stopLoss! <= entryMax!) errors.push("For a SELL signal, stop-loss must be above the entire entry zone.");
    if (takeProfit1! >= entryMin!) errors.push("For a SELL signal, TP1 must be below the entire entry zone.");
    if (takeProfit2 !== null && takeProfit2 >= takeProfit1!) errors.push("For a SELL signal, TP2 must be below TP1.");
    risk = stopLoss! - entryMin!;
    reward = entryMin! - takeProfit1!;
  }

  const calculatedRiskReward = risk > 0 && reward > 0 ? reward / risk : null;
  if (calculatedRiskReward === null) {
    errors.push("The entry, stop-loss and TP1 do not form a valid risk/reward structure.");
  } else if (calculatedRiskReward + 1e-9 < 2) {
    errors.push(`The conservative TP1 risk/reward is 1:${calculatedRiskReward.toFixed(2)}; active signals require at least 1:2.`);
  }

  return { valid: errors.length === 0, errors, calculatedRiskReward };
}
