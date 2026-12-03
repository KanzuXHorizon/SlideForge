---
name: smart-layout
description: Implement smart templates, layout and semantic scene.
---
# smart-layout
Use when the described domain is current; read relevant contracts from repository root: docs/ARCHITECTURE.md; docs/CONTRACTS.md; docs/TEMPLATES.md.

Workflow: Choose semantic fit and variants (`artDirection`, hero/split/bento/open-metaphor primitives, content-hugged heights); preserve IDs and user locks, measure actual font; compile scene; measure geometry (`contentCoverage`, `bottomVoidRatio`, `IMAGE_ASPECT_MISMATCH`); score rendered candidates via `evaluateDraftSlide`; render short/long/VI and max count; inspect geometry and full-res screenshot; repair with reflow or split, not tiny text.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No pixel-only hack or per-fixture exception. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
