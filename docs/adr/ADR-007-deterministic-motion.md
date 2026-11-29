# ADR-007: Deterministic motion

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Pure evaluator with timeline/stages/keyframes and explicit logical time; optional WAAPI acceleration.

Alternatives rejected for v1: CSS-only implicit animation, wall-clock screenshot.

Consequences: Seek/replay/export consistent, more model work.

Validation: MOT-01..06 and frame parity.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
