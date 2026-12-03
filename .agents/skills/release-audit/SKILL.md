---
name: release-audit
description: Verifies release readiness with fresh execution evidence, visual audits, and clean-checkout checks. Use when running release gates, check-evidence, or release-audit scripts.
---
# release-audit
Use when the described domain is current; read relevant contracts from repository root: docs/QUALITY.md; docs/EVALUATION.md; prompts/RELEASE.md.

Workflow: Run clean checkout full suite and evidence checker; inspect screenshots, outputs, private scan and exact commit; review blockers; require all mandatory IDs passing.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: Do not claim release from incomplete tests or unverified external support. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
