# ADR-019: Clean-room interoperability

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Private ZIP read-only adapter with unknown-field report; independent native format, no proprietary renderer/source/branding.

Alternatives rejected for v1: Reverse-engineering or copying closed-source implementation.

Consequences: Legal/maintenance clarity; exact vendor pixel fidelity unpromised.

Validation: G1 raw corpus import, G9 fidelity report.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
