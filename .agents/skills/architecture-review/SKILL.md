---
name: architecture-review
description: Review dependency boundaries and code quality before merge.
---
# architecture-review
Use when the described domain is current; read relevant contracts from repository root: docs/REPOSITORY.md; docs/adr/.

Workflow: Trace imports and data flows, look for duplicated state/layout, circular/deep imports, unsafe any, god modules, unnecessary abstraction, stale revision and unhandled errors; run graph/lint/typecheck; report file/line and blocking findings; repair then rerun.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: Do not treat line count alone as defect; avoid rewriting working modules. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
