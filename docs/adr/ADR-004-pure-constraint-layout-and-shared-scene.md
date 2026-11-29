# ADR-004: Pure constraint layout and shared scene

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Resolve semantic intent to one scene graph, deterministic font metrics and bounds; consume for render/hit/export.

Alternatives rejected for v1: Agent generates HTML coordinates, multiple independent renderers.

Consequences: Reliability and consistency; font/viewer differences explicit.

Validation: G2 visual/geometry, G7 export.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
