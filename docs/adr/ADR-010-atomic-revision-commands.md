# ADR-010: Atomic revision commands

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Service CAS/idempotency, draft acceptance transaction, undo/redo and leases.

Alternatives rejected for v1: UI direct DB writes, optimistic overwrite.

Consequences: Avoids lost work; explicit conflict resolution.

Validation: G1/G5/G6 conflict, cancellation, replay.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
