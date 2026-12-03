---
name: localization-review
description: Builds and tests en-US/vi-VN UI localization and semantic slide translation workflows. Use when editing packages/i18n, translation segments, or bilingual layout reflow.
---
# localization-review
Use when the described domain is current; read relevant contracts from repository root: docs/LOCALIZATION.md.

Workflow: Verify dictionary coverage, segment IDs/source hashes, protected tokens, manual/fixture adapter, approval/stale, locale reflow, glyphs and export.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: Never fake neural translation or translate numeric IDs/citations. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
