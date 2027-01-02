# Northbridge Research Architecture

## Mandate

Northbridge Research is the ecosystem-wide intelligence authority. It is not limited to the Quantitative Research Lab, and it is not synonymous with MSNR.

Research discovers, tests, validates and records intelligence. The other Northbridge departments consume appropriately validated research outputs. Research does not directly bypass the execution and risk boundaries.

## Research domains

1. **Technical Research** — price action, market structure, support/resistance, trend, momentum, volatility, liquidity and technical frameworks. Alchemist/MSNR is a first-class methodology here, alongside other explicitly configured and testable methods.
2. **Fundamental Research** — macroeconomics, central-bank policy, economic releases, geopolitical developments, company/sector events and source-attributed news.
3. **Quantitative Research** — datasets, statistical analysis, hypothesis testing, backtesting, forward testing, robustness, optimisation and performance attribution.
4. **Market Intelligence Research** — multi-asset scanning, cross-market relationships, correlations, market regimes, sessions, volatility and opportunity discovery.
5. **Strategy Research** — strategy hypotheses, rule specifications, versioning, comparison, validation and deployment recommendations.
6. **Risk Research** — exposure, position sizing, drawdown, tail scenarios, liquidity and execution-risk modelling.

These are research capabilities, not six separate top-level product departments. Their outputs share common data, provenance, evaluation and governance standards.

## Methodology governance

- MSNR/Alchemist is one specialised technical methodology, not a universal rule set for all research.
- Preserve the user's established MSNR concepts: higher-timeframe storyline, OCL, A-shaped resistance, V-shaped support, fresh/unfresh levels, SBR/RBS, structure, confirmation, entry zone, invalidation and targets.
- Do not invent proprietary definitions or silently replace MSNR with generic indicator systems.
- Other methodologies may be researched and compared, but each must have an explicit specification, version, assumptions and test evidence.
- A methodology is not promoted because an AI agent prefers it. Promotion requires reproducible validation and transparent performance evidence.

## Central research pipeline

1. **Observe** — ingest licensed market prices, historical candles, news, economic events and other approved datasets.
2. **Validate data** — check source, timestamps, completeness, ordering, anomalies, freshness and licensing constraints.
3. **Form hypotheses** — record the market question, methodology, instrument universe, timeframe, assumptions and expected evidence.
4. **Analyse** — run the appropriate technical, fundamental, quantitative, market-intelligence or risk analysis.
5. **Test** — use historical simulation, out-of-sample data, forward testing and robustness checks where appropriate.
6. **Review** — apply independent quality and risk checks; flag disagreement, missing evidence and uncertainty.
7. **Publish** — store versioned research outputs with sources, timestamps, confidence/quality labels, limitations and invalidation conditions.
8. **Learn** — compare forecasts and setups with outcomes; preserve an auditable history and update evaluations.

## Research output contract

Every publishable output should include, where relevant:

- Unique research ID, status and methodology/version.
- Instrument or subject, scope and timeframe.
- Source references, source timestamps and data-freshness status.
- Observation separated from interpretation and hypothesis.
- Supporting evidence and contradictory evidence.
- Bias/scenario and conditions under which it applies.
- Key levels, entry zone, invalidation and targets only when the output is a trade setup.
- Risk assessment, quality rating and uncertainty.
- Test evidence and performance statistics where a strategy is involved.
- Expiry/review time and explicit invalidation conditions.
- Agent/model identity and human review state where applicable.

Research must never fabricate prices, news, source citations, test results or confidence. Unknown and unavailable values remain explicitly unknown.

## How the departments consume research

- **Market Intelligence** displays current market conditions and approved research findings, with links back to evidence and freshness.
- **Signals & optional Automated Trading** may turn an approved trade setup into a signal. A signal must pass its own schema and risk validation. Broker connection never implies permission to execute.
- **Education Centre** converts approved, reviewed research into lessons and learning material. Only authorised administrators publish educational content.
- **Northbridge Source** controls licences, permissions and administrative governance; it does not alter research evidence.

Research can inform any department, but department-specific access controls remain in force.

## Agent responsibilities and controls

The Chief Intelligence Agent coordinates tasks but does not overrule specialist evidence or independent risk controls. Specialist agents should have narrow tool permissions and structured input/output contracts. The Risk Manager remains an independent gate for trade-related outputs and execution. The Execution Agent acts only on separately authorised instructions.

All agent decisions, source references, prompts/configuration versions, tool calls and published outputs should be auditable. Agents must disclose missing data and conflicts instead of filling gaps with plausible-sounding inventions.

## Platform architecture

- Android and desktop web are two clients of one Northbridge ecosystem.
- Both clients use the same authenticated backend, data model, permission system and research services.
- Research computation and privileged provider credentials run server-side, never inside a client bundle.
- Use provider adapters so data vendors and AI/model providers can be changed without rewriting research logic.
- Persist research jobs, datasets, strategy versions, test runs, published outputs and outcome records.
- Use asynchronous workers for scans, ingestion, long-running backtests and scheduled evaluations.
- Keep live execution behind a separate server-side risk gateway and explicit user opt-in.

## Current implementation boundary

The repository now includes a methodology-neutral research record contract and validator, a six-domain Research command view, an owner draft/review/publish workflow, a member published-research view, and Supabase tables/endpoints for methodologies, records, sources and research jobs. A deterministic OHLCV backtest core, historical CSV parsing and an analyst-annotated MSNR evaluator remain specialist foundations. These pieces are foundations, not a complete central research authority.

Not yet established by those foundations: live provider ingestion, automatic full-Alchemist/MSNR detection, multi-agent orchestration, broad fundamental/news ingestion, cross-asset scanning, strategy optimisation, persisted research jobs or live execution.

A screen or documented interface is not proof that its underlying capability is operational. Each capability must be implemented, tested and verified before it is presented as live.


## AI model runtime

The research worker, Education AI tutor and member journal AI review use Ollama's native `/api/chat` API with JSON-schema structured output. Configure `OLLAMA_BASE_URL` to a network-reachable HTTPS Ollama endpoint and `OLLAMA_MODEL` to a model installed on that server. `OLLAMA_API_KEY` is optional and is intended for an authenticated reverse proxy. A Supabase-hosted Edge Function cannot reach an Ollama process bound only to a user's device or to its own localhost. Keep the endpoint behind TLS and access controls. See [OLLAMA_SETUP.md](./OLLAMA_SETUP.md) for deployment requirements.

AI output remains advisory research material. Market data ingestion, deterministic calculations, signal validation, risk controls and execution permissions remain independent of the model runtime.
