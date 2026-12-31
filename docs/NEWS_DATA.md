# Northbridge Fundamental News Data

## Initial source: GDELT DOC 2.0

Northbridge has an owner-triggered Edge Function that searches GDELT DOC 2.0 for three topic groups: macro/central-bank data, Gold/Forex/currencies, and Crypto. It requests the most recent 24 hours and stores article metadata only.

Stored fields include headline, publisher domain, original article URL, publication time, source language, source country, GDELT provider tone, topic tags and ingestion time. Duplicate article URLs are keyed by a SHA-256 identifier. The function records ingestion-run status and audit events.

GDELT's official terms permit commercial use and redistribution of GDELT datasets without a fee, provided Northbridge includes attribution and a link to the GDELT Project: https://www.gdeltproject.org/. See the official [GDELT terms](https://gdeltproject.org/about.html) and [DOC API guide](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/).

## Important limits

- GDELT supplies indexed headlines and links; Northbridge does not republish article bodies.
- Provider tone is not a verified market-impact classification or trading signal.
- The current sync is manually triggered by an owner. It is not a scheduled, continuous news service.
- The feed is not an economic calendar. Actual, forecast, previous, event time and official release impact still require a dedicated calendar source.
- Article URLs lead to third-party publishers. Users should read the original publisher for full context.

## Next steps

- Add scheduled ingestion and freshness monitoring.
- Add an economic calendar from a provider whose commercial display rights are confirmed.
- Add AI summaries only after retrieving source material under permitted terms and retaining source attribution.
- Separate facts, analysis, hypotheses and potential market scenarios.
