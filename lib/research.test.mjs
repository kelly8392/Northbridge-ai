import test from "node:test";
import assert from "node:assert/strict";
import { validateResearchRecord } from "./research.ts";

const baseRecord = () => ({
  id: "research-001",
  domain: "technical",
  status: "draft",
  subject: { type: "instrument", name: "Gold", symbol: "XAUUSD" },
  timeframe: "4H",
  methodology: { id: "alchemist-msnr", version: "annotated-v1" },
  createdAt: "2026-12-31T00:00:00.000Z",
  observedAt: "2026-12-31T00:00:00.000Z",
  thesis: "Price is approaching a previously annotated support area.",
  evidence: [{ id: "e1", kind: "observation", statement: "The annotated level has not yet been invalidated.", sourceIds: ["s1"] }],
  counterEvidence: [],
  sources: [{ id: "s1", publisher: "Northbridge historical dataset", retrievedAt: "2026-12-31T00:00:00.000Z", datasetVersion: "dataset-v1" }],
  uncertainty: ["No live feed is attached to this record."],
  limitations: ["The level was annotated by an analyst; it was not detected automatically."],
  invalidationConditions: ["Invalidate if the stated support condition fails."],
  quality: { label: "moderate", rationale: "Evidence is explicit but manually annotated." },
});

test("accepts a well-formed draft research record", () => {
  assert.deepEqual(validateResearchRecord(baseRecord()), { valid: true, errors: [] });
});

test("rejects missing evidence and methodology version", () => {
  const record = baseRecord();
  record.evidence = [];
  record.methodology.version = "";
  const result = validateResearchRecord(record);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("Methodology ID and version")));
  assert.ok(result.errors.some((error) => error.includes("supporting evidence")));
});

test("rejects evidence that points to an unknown source", () => {
  const record = baseRecord();
  record.evidence[0].sourceIds = ["missing-source"];
  const result = validateResearchRecord(record);
  assert.ok(result.errors.some((error) => error.includes("unknown source")));
});

test("published research requires review and attributable evidence", () => {
  const record = baseRecord();
  record.status = "published";
  const result = validateResearchRecord(record);
  assert.ok(result.errors.some((error) => error.includes("recorded reviewer")));
  record.review = { reviewerId: "analyst-1", reviewedAt: "2026-12-31T01:00:00.000Z" };
  record.evidence[0].sourceIds = [];
  const second = validateResearchRecord(record);
  assert.ok(second.errors.some((error) => error.includes("cite at least one source")));
});

test("rejects duplicate IDs and malformed source URLs", () => {
  const record = baseRecord();
  record.sources.push({ id: "s1", publisher: "Duplicate", retrievedAt: "2026-12-31T00:00:00.000Z", url: "javascript:alert(1)" });
  const result = validateResearchRecord(record);
  assert.ok(result.errors.some((error) => error.includes("Duplicate source ID")));
  assert.ok(result.errors.some((error) => error.includes("HTTP or HTTPS")));
});

test("supports non-technical research domains without changing MSNR contracts", () => {
  const record = baseRecord();
  record.domain = "fundamental";
  record.methodology = { id: "macro-event-impact", version: "v1" };
  record.evidence[0] = { id: "e1", kind: "verified_fact", statement: "A published economic release was recorded.", sourceIds: ["s1"] };
  assert.equal(validateResearchRecord(record).valid, true);
});

test("rejects null evidence entries without throwing", () => {
  const record = baseRecord();
  record.status = "published";
  record.review = { reviewerId: "analyst-1", reviewedAt: "2026-12-31T01:00:00.000Z" };
  record.evidence = [null];
  const result = validateResearchRecord(record);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});
