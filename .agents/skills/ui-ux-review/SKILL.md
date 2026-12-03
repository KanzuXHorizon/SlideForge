---
name: ui-ux-review
description: Implements and reviews Studio workspace, inspector controls, and accessibility workflows. Use when editing apps/studio, design tokens, or Playwright UI/a11y specs.
---
# ui-ux-review
Use when the described domain is current; read relevant contracts from repository root: docs/UI_UX.md; spec/tokens.json.

Workflow: Use tokens/contextual inspector; run app; complete keyboard and pointer journey; screenshots 1280 and 1920 light/dark VI; check typography, spacing, focus, IME, errors; issue findings, fix and recheck.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No fake controls, arbitrary styles or screenshot-only app. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
