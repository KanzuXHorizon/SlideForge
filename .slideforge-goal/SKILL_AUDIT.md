# Agent Skill Audit

## Baseline Findings (`skills/slideforge/` & `packages/mcp/src/resources.ts`)
- `skills/slideforge/` contains 9 subdirectories (`academic-research`, `deck-audit`, `deck-planning`, `motion-design`, `repair-slide`, `slide-design`, `smart-layout-review`, `translation-review`, `visual-review`).
- Every `SKILL.md` is an 8-line generic stub without workflow stages, design rules, schema examples, icon/diagram/chart selection logic, anti-patterns, or visual inspection steps.
- `packages/mcp/src/resources.ts` serves `slideforge://skills/{name}` from a hardcoded 3-entry map (`academic-deck`, `slide-review`, `motion-timeline`), each 1 sentence long.
- `.agents/skills/` contains 14 repository engineering skills (`smart-layout`, `mcp-contracts`, `data-visualization`, etc.) for building SlideForge, but zero presentation-authoring skill (`slide-authoring/`).

## Remediation Plan
1. Create the full 16-entry `slide-authoring/` skill hierarchy in `skills/slideforge/slide-authoring/` and `.agents/skills/slide-authoring/`.
2. Dynamically serve `slide-authoring` and all sub-guides/examples through `slideforge://skills/{name}` while keeping legacy aliases.
3. Update the 9 stub `skills/slideforge/*/SKILL.md` files to route cleanly to `slide-authoring/` without contradictions.
4. Enforce schema-to-doc consistency via `tests/unit/skill-contracts.test.mjs` and test real effectiveness with a fresh uncoached subagent.
