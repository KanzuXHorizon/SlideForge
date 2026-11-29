# ADR-018: Quality-first performance

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Cache by semantic hash/revision/theme/font/locale/time; bounded render workers; measure rather than guess.

Alternatives rejected for v1: Premature distributed system, stale cache.

Consequences: Responsive simple slides; benchmark and memory limits.

Validation: G8 p95/frame/memory benchmarks.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
