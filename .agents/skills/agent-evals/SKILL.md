---
name: agent-evals
description: Builds and diagnoses offline agent generation, thinking, and repair evaluations. Use when writing, debugging, or scoring agent evals in packages/agent or tests/eval.
---
# agent-evals
Use when the described domain is current; read relevant contracts from repository root: docs/AGENT_RUNTIME.md; docs/EVALUATION.md.

Workflow: Pre-register scenarios and decisions; replay traces; validate tool output; classify failures; bounded repair; verify real artifact; compare held-out regression, record outcomes.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No self-score only, fabricated autonomy or paid call without auth. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
