export type ResearchDomain =
  | "technical"
  | "fundamental"
  | "quantitative"
  | "market_intelligence"
  | "strategy"
  | "risk"
  | "order_flow";

export type ResearchStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "rejected"
  | "invalidated";

export type EvidenceKind = "verified_fact" | "observation" | "interpretation" | "hypothesis" | "test_result";

export type ResearchSource = {
  id: string;
  publisher: string;
  url?: string;
  publishedAt?: string;
  retrievedAt: string;
  datasetVersion?: string;
};

export type ResearchEvidence = {
  id: string;
  kind: EvidenceKind;
  statement: string;
  sourceIds: string[];
};

export type ResearchRecord = {
  id: string;
  domain: ResearchDomain;
  status: ResearchStatus;
  subject: { type: string; name: string; symbol?: string };
  timeframe?: string;
  methodology: { id: string; version: string };
  createdAt: string;
  observedAt: string;
  expiresAt?: string;
  thesis: string;
  evidence: ResearchEvidence[];
  counterEvidence: ResearchEvidence[];
  sources: ResearchSource[];
  uncertainty: string[];
  limitations: string[];
  invalidationConditions: string[];
  quality: { label: "low" | "moderate" | "high"; rationale: string };
  review?: { reviewerId: string; reviewedAt: string };
};

export type ResearchValidation = { valid: boolean; errors: string[] };

const domains: ResearchDomain[] = [
  "technical", "fundamental", "quantitative", "market_intelligence", "strategy", "risk", "order_flow",
];
const statuses: ResearchStatus[] = [
  "draft", "in_review", "approved", "published", "rejected", "invalidated",
];
const evidenceKinds: EvidenceKind[] = [
  "verified_fact", "observation", "interpretation", "hypothesis", "test_result",
];

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validTimestamp = (value: unknown): value is string =>
  nonEmpty(value) && Number.isFinite(Date.parse(value));

/**
 * Validates a shared research record regardless of its specialist domain.
 * It checks provenance and review state without pretending to judge whether
 * the underlying market thesis is correct.
 */
export function validateResearchRecord(record: ResearchRecord): ResearchValidation {
  const errors: string[] = [];
  if (!record || typeof record !== "object") {
    return { valid: false, errors: ["A research record is required."] };
  }

  if (!nonEmpty(record.id)) errors.push("Research record ID is required.");
  if (!domains.includes(record.domain)) errors.push("A supported research domain is required.");
  if (!statuses.includes(record.status)) errors.push("A supported research status is required.");
  if (!nonEmpty(record.subject?.type) || !nonEmpty(record.subject?.name)) {
    errors.push("Research subject type and name are required.");
  }
  if (!nonEmpty(record.methodology?.id) || !nonEmpty(record.methodology?.version)) {
    errors.push("Methodology ID and version are required.");
  }
  if (!validTimestamp(record.createdAt)) errors.push("Created-at must be a valid timestamp.");
  if (!validTimestamp(record.observedAt)) errors.push("Observed-at must be a valid timestamp.");
  if (record.expiresAt !== undefined && !validTimestamp(record.expiresAt)) {
    errors.push("Expiry must be a valid timestamp when supplied.");
  }
  if (!nonEmpty(record.thesis)) errors.push("A research thesis or finding is required.");

  const sources = Array.isArray(record.sources) ? record.sources : [];
  const sourceIds = new Set<string>();
  for (const source of sources) {
    if (!nonEmpty(source?.id) || !nonEmpty(source?.publisher)) {
      errors.push("Every source requires an ID and publisher.");
      continue;
    }
    if (sourceIds.has(source.id)) errors.push(`Duplicate source ID: ${source.id}.`);
    sourceIds.add(source.id);
    if (!validTimestamp(source.retrievedAt)) errors.push(`Source ${source.id} requires a valid retrieval timestamp.`);
    if (source.publishedAt !== undefined && !validTimestamp(source.publishedAt)) {
      errors.push(`Source ${source.id} has an invalid publication timestamp.`);
    }
    if (source.url !== undefined) {
      try {
        const parsed = new URL(source.url);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") errors.push(`Source ${source.id} URL must use HTTP or HTTPS.`);
      } catch {
        errors.push(`Source ${source.id} URL is invalid.`);
      }
    }
  }

  const evidenceIds = new Set<string>();
  const allEvidence = [
    ...(Array.isArray(record.evidence) ? record.evidence : []),
    ...(Array.isArray(record.counterEvidence) ? record.counterEvidence : []),
  ];
  for (const item of allEvidence) {
    if (!nonEmpty(item?.id) || !nonEmpty(item?.statement)) {
      errors.push("Every evidence item requires an ID and a statement.");
      continue;
    }
    if (evidenceIds.has(item.id)) errors.push(`Duplicate evidence ID: ${item.id}.`);
    evidenceIds.add(item.id);
    if (!evidenceKinds.includes(item.kind)) errors.push(`Evidence ${item.id} has an unsupported kind.`);
    if (!Array.isArray(item.sourceIds)) {
      errors.push(`Evidence ${item.id} must declare its source IDs.`);
    } else {
      for (const sourceId of item.sourceIds) {
        if (!sourceIds.has(sourceId)) errors.push(`Evidence ${item.id} references unknown source ${sourceId}.`);
      }
    }
  }

  if (!Array.isArray(record.evidence) || record.evidence.length === 0) {
    errors.push("At least one supporting evidence item is required.");
  }
  if (!Array.isArray(record.uncertainty)) errors.push("Uncertainty must be recorded as a list.");
  if (!Array.isArray(record.limitations)) errors.push("Limitations must be recorded as a list.");
  if (!Array.isArray(record.invalidationConditions) || record.invalidationConditions.length === 0) {
    errors.push("At least one invalidation or review condition is required.");
  }
  if (!record.quality || !["low", "moderate", "high"].includes(record.quality.label) || !nonEmpty(record.quality.rationale)) {
    errors.push("A quality label and rationale are required.");
  }

  if (record.status === "approved" || record.status === "published") {
    if (!record.review || !nonEmpty(record.review.reviewerId) || !validTimestamp(record.review.reviewedAt)) {
      errors.push("Approved and published research requires a recorded reviewer and review timestamp.");
    }
  }
  if (record.status === "published") {
    if (sources.length === 0) errors.push("Published research requires at least one attributable source or dataset.");
    if (allEvidence.length === 0 || allEvidence.some((item) => !Array.isArray(item?.sourceIds) || item.sourceIds.length === 0)) {
      errors.push("Every evidence item in published research must cite at least one source.");
    }
  }

  return { valid: errors.length === 0, errors };
}
