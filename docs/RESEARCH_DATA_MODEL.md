# Northbridge Research Data Model

## Database objects

The initial Research authority schema is deployed in Supabase project `mjvtlknqesdwcuhyqxte`. Its exact applied migration versions are tracked under `supabase/migrations/` in the repository.

| Table | Responsibility |
|---|---|
| `research_methodologies` | Methodology identifiers, domain ownership, versions, specifications and lifecycle status. |
| `research_records` | Shared research outputs, subject, domain, thesis, evidence, uncertainty, limitations, invalidation conditions, quality and review state. |
| `research_sources` | Source and dataset provenance attached to each research record. |
| `research_jobs` | Queue/lifecycle metadata for future asynchronous research tasks. |

The initial registry includes the Alchemist/MSNR analyst-annotated methodology and draft templates for technical, fundamental, quantitative, market-intelligence, strategy and risk research. Draft templates are not validated strategies or automatic detectors.

## Record lifecycle

`draft → in_review → approved → published → invalidated` (or rejected during review)

A draft is created by the owner. The owner submits it for review, records an approval or rejection, and only an approved record can be published. Publication requires source-attributed supporting evidence. Published records may have an expiry timestamp.

The lifecycle is intentionally conservative. Creating a record does not make it visible to members.

## Access boundary

- RLS is enabled on all four Research tables.
- Direct table grants to `anon` and `authenticated` are revoked; verification returned zero client grants.
- `service_role` is granted server-side access only.
- `manage-research` requires a valid Supabase Auth user in the `owner_admins` allowlist.
- `list-research` validates the Northbridge device session, device binding, licence status, expiry and module scope before returning published records.
- Domain visibility is filtered by licence scope. The full ecosystem scope can read all six domains; narrower scopes receive only their relevant research domains.
- Do not add broad client grants or permissive RLS policies to suppress the advisor's no-policy informational warning. The current access design is server-mediated and the zero-grant check is part of its security boundary.

## Current endpoint behaviour

### `manage-research` (JWT required)

Actions:
- `create`: validates domain, methodology, evidence and source references; creates a private draft and its source rows.
- `submit_for_review`: moves a draft to review.
- `review`: approves or rejects a record awaiting review and records reviewer identity/time.
- `publish`: publishes an approved record only when its supporting and counter-evidence are source-attributed.
- `invalidate`: removes a published record from member research feeds, records the owner reason and causes linked signals to display a warning.

Every action writes an audit event. This endpoint is owner-only; member clients cannot create or publish research.

### `list-research` (Northbridge device session required)

Returns published, non-expired records for the domains allowed by the activated licence, including source attribution, evidence, uncertainty, limitations, quality rationale and invalidation conditions.

### Signal-to-Research linkage

Published signals may carry a nullable `research_record_id`. The owner publishing endpoint verifies that the referenced record is published, current and in a trade-relevant domain; if the research record names an instrument, it must match the signal instrument. The member signal feed returns the linked Research summary, which is displayed with the signal.

### `get-market-overview` (Northbridge device session required)

The Market Intelligence endpoint now includes published Research outputs alongside its instrument watchlist. Full-ecosystem licences can see all six research domains; Market Intelligence-only licences receive technical, market-intelligence and risk outputs. The Market Intelligence client displays these outputs with methodology, evidence, sources and invalidation context.

## Known gaps

- The `research_jobs` table is a schema foundation; no worker/queue processor is connected yet.
- No external market/news provider ingestion is connected to this Research schema.
- The owner workspace can draft, review and publish a record, but there is not yet a full multi-user analyst review queue.
- No outcome-tracking, forecast scoring, research version-diff or automatic methodology evaluation service exists yet.
- The Research API has been deployed, but end-to-end calls using a real owner session and activated member device still need physical integration testing.


## Order Flow research domain

Order Flow is a first-class research domain. The initial adapter is explicitly Binance Spot BTCUSDT and records exchange aggregated trades plus timestamped REST order-book snapshots. The buyer-is-maker flag is used as an aggressor-side proxy; it is not an exchange-provided universal buyer/seller identity. Trade data is stored by venue, market type, symbol and venue trade ID. Book snapshots preserve bid/ask arrays and exchange sequence ID. The member view reports buy/sell volume, delta, cumulative delta over the returned sample, best bid/ask, spread and footprint buckets. A REST snapshot is a point-in-time book, not a historical order-book stream. No consolidated Forex/Gold order book is inferred.

## Research job processing

The `research_jobs` table now includes attempt counters, maximum attempts, priority, retry schedule, worker lease timestamps/identity, last error and update time. The `claim_research_job(text)` database function atomically claims one eligible job with `FOR UPDATE SKIP LOCKED`; only the Supabase `service_role` can execute it. Expired worker leases can be reclaimed, and jobs at their retry limit are marked failed.

### `process-research-jobs` (JWT required)

- Owner allowlist is checked before processing.
- Checks for `OLLAMA_BASE_URL` before claiming a job, so missing configuration does not consume an attempt.
- Supports `generate_research_draft` jobs with 1–20 HTTPS source excerpts and a 40,000-character aggregate excerpt limit.
- Uses the selected, versioned methodology and structured JSON output.
- Validates all evidence source keys against the supplied source list.
- Creates a private `draft` Research record and provenance rows only. It never approves or publishes.
- Failures are retried with bounded exponential backoff; after the configured attempt limit, the job becomes failed.
- The owner Admin workspace can queue a job and manually process the next job. A scheduled trigger is not yet configured.

Required Supabase Edge Function secret for generation: `OLLAMA_BASE_URL`, set to a reachable HTTPS Ollama endpoint. Optional `OLLAMA_MODEL` selects an installed model (default `qwen2.5:7b`); optional `OLLAMA_API_KEY` supplies a bearer token for an authenticated reverse proxy. Do not put these values in client code or GitHub source.

## Current operational limits

- The Ollama endpoint is not yet configured in the deployed environment, so the new integration has not been verified end to end.
- Source excerpts are currently supplied by an owner. Automated web/news ingestion and specialist research agents remain future work.
- Owner approval remains a separate human action; the worker cannot publish its own output.


## Multi-agent Research orchestration

Each `generate_research_draft` job runs three sequential, auditable agents:

1. `evidence_extractor` identifies source-backed facts and observations with exact source keys.
2. `adversarial_reviewer` identifies contrary evidence, uncertainty, limitations and invalidation conditions.
3. `research_synthesizer` produces the thesis and quality assessment without adding new facts.

Outputs are stored in `research_agent_runs` with model, input hash, status, output and error details. Completed stages are reused on retry when the model is unchanged, avoiding unnecessary repeat calls. The final record combines source-linked evidence from the extractor and counter-evidence from the reviewer. The worker creates drafts only; an owner must review and publish.

The default model is `qwen2.5:7b`. The current worker orchestrates eleven research-agent roles using Ollama's native `/api/chat` endpoint and JSON-schema structured output. Configure `OLLAMA_BASE_URL` and `OLLAMA_MODEL` as Supabase Edge Function secrets; optionally configure `OLLAMA_API_KEY` when the endpoint is protected by an authenticated reverse proxy. Do not store endpoint credentials in the app, GitHub source or chat. The new Ollama integration still requires deployment and a complete live eleven-agent validation run.
