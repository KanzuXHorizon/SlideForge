# ADR-001: Local-first monolith

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Node/SQLite single user, local app data and portable backups; localhost only.

Alternatives rejected for v1: Cloud microservices, hosted DB.

Consequences: Fewer costs/network failures; no collaborative sync in v1.

Validation: G1,G8: backup/restore, offline, no external network.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
