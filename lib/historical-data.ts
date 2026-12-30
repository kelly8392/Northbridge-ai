import type { Candle } from "./backtest";

export type CsvImportResult = {
  candles: Candle[];
  warnings: string[];
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      cells.push(value.trim());
      value = "";
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  cells.push(value.trim());
  return cells;
}

function parseTime(value: string, row: number): string {
  const raw = value.trim();
  if (!raw) throw new Error(`CSV row ${row}: timestamp is missing.`);
  // Support ISO timestamps and common Unix seconds/milliseconds exports.
  if (/^\\d{10}$/.test(raw)) {
    const date = new Date(Number(raw) * 1000);
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  if (/^\\d{13}$/.test(raw)) {
    const date = new Date(Number(raw));
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) throw new Error(`CSV row ${row}: timestamp "${raw}" is invalid.`);
  return new Date(time).toISOString();
}

function parsePrice(value: string, name: string, row: number): number {
  const normalized = value.trim().replace(/^"|"$/g, "");
  const number = Number(normalized);
  if (!normalized || !Number.isFinite(number) || number <= 0) {
    throw new Error(`CSV row ${row}: ${name} must be a positive number.`);
  }
  return number;
}

export function parseHistoricalCsv(csv: string, maxCandles = 100_000): CsvImportResult {
  if (typeof csv !== "string" || !csv.trim()) throw new Error("Paste a non-empty OHLCV CSV file.");
  if (!Number.isInteger(maxCandles) || maxCandles < 2 || maxCandles > 1_000_000) {
    throw new Error("maxCandles must be an integer between 2 and 1,000,000.");
  }

  const lines = csv.replace(/^\\uFEFF/, "").split(/\\r?\\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 3) throw new Error("CSV must contain a header and at least two candle rows.");
  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase().replace(/[ _-]/g, ""));
  const findColumn = (names: string[]) => headers.findIndex((header) => names.includes(header));
  const timeIndex = findColumn(["time", "date", "datetime", "timestamp", "opentime"]);
  const openIndex = findColumn(["open", "o"]);
  const highIndex = findColumn(["high", "h"]);
  const lowIndex = findColumn(["low", "l"]);
  const closeIndex = findColumn(["close", "c"]);
  const volumeIndex = findColumn(["volume", "vol", "tickvolume"]);

  if ([timeIndex, openIndex, highIndex, lowIndex, closeIndex].some((index) => index < 0)) {
    throw new Error("CSV headers must include time/date, open, high, low and close. Volume is optional.");
  }
  if (lines.length - 1 > maxCandles) {
    throw new Error(`CSV exceeds the ${maxCandles.toLocaleString()} candle import limit.`);
  }

  const candles: Candle[] = [];
  const warnings: string[] = [];
  let previousTime = -Infinity;

  for (let i = 1; i < lines.length; i += 1) {
    const rowNumber = i + 1;
    const cells = splitCsvLine(lines[i]);
    const requiredIndexes = [timeIndex, openIndex, highIndex, lowIndex, closeIndex];
    if (requiredIndexes.some((index) => index >= cells.length)) {
      throw new Error(`CSV row ${rowNumber}: one or more required columns are missing.`);
    }

    const time = parseTime(cells[timeIndex], rowNumber);
    const timeValue = Date.parse(time);
    if (timeValue <= previousTime) {
      throw new Error(`CSV row ${rowNumber}: timestamps must be strictly ascending with no duplicates.`);
    }
    previousTime = timeValue;

    const candle: Candle = {
      time,
      open: parsePrice(cells[openIndex], "open", rowNumber),
      high: parsePrice(cells[highIndex], "high", rowNumber),
      low: parsePrice(cells[lowIndex], "low", rowNumber),
      close: parsePrice(cells[closeIndex], "close", rowNumber),
    };
    if (volumeIndex >= 0 && cells[volumeIndex] !== undefined && cells[volumeIndex] !== "") {
      const volume = Number(cells[volumeIndex]);
      if (!Number.isFinite(volume) || volume < 0) {
        throw new Error(`CSV row ${rowNumber}: volume must be a non-negative number.`);
      }
      candle.volume = volume;
    } else if (volumeIndex >= 0) {
      warnings.push(`CSV row ${rowNumber}: volume is blank.`);
    }

    if (candle.high < Math.max(candle.open, candle.close, candle.low)
      || candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new Error(`CSV row ${rowNumber}: OHLC values are inconsistent.`);
    }
    candles.push(candle);
  }

  if (candles.length < 2) throw new Error("At least two valid candle rows are required.");
  return { candles, warnings };
}
