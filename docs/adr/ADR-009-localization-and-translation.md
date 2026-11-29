# ADR-009: Localization and translation

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Locale variants by stable segment ID/source hash; protected tokens, manual offline editor + optional provider.

Alternatives rejected for v1: Destructive string replacement or fake offline machine translation.

Consequences: Preserves data and human approval; provider quality conditional.

Validation: G4 locale and protected tokens, G7 export.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
