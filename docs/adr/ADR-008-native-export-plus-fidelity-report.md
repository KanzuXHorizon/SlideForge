# ADR-008: Native export plus fidelity report

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Native PPTX shape/text/chart/table mapping; verified basic PresentationML timing subset; full HTML motion, per-effect explicit fallback.

Alternatives rejected for v1: Full-slide screenshots, false promise of complete PPTX motion.

Consequences: Editable output, advanced effects may degrade; no silent downgrade.

Validation: G7 OOXML and playback report.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
