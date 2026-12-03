---
name: slice-engineering
description: Implements and verifies a scoped vertical slice across contracts, service, UI, and tests. Use when executing planned slices in PLANS.md without scope drift.
---
# slice-engineering
Use when the described domain is current; read relevant contracts from repository root: PLANS.md; docs/REPOSITORY.md; spec/requirements.json.

Workflow: Select one unresolved ID; reproduce; assertions first; inspect boundary/ADR; implement only cohesive slice; run actual targeted test and integration; review diff; record evidence/checkpoint.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No speculative refactors; no fake tests; no scope deletion. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
