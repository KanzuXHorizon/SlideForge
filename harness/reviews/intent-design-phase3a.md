# Phase 3A Review — Intent Contracts, Color Intelligence, Composition Primitives & Corpus Comparison

- **Date**: 2026-12-03
- **Baseline commit**: `0213ac2`
- **Artifacts**:
  - `artifacts/intent-design-corpus/baseline/`
  - `artifacts/intent-design-corpus/phase3a/`

## Implemented Changes in Phase 3A

1. **Art-Direction Contracts (`packages/contracts/src/presentation.ts`, `packages/contracts/src/index.ts`)**:
   - Added `presentationGenreSchema`, `colorStrategySchema`, `densityModeSchema`, and `artDirectionSchema` (`ArtDirection`).
   - Added optional `artDirection` field on `generationRequestSchema` and `deckSchema`.
2. **Semantic Color Intelligence (`packages/design-tokens/src/color-intelligence.ts`, `packages/design-tokens/src/index.ts`)**:
   - Added `deriveTonalRamp(theme, count)`, `seriesRoleColor(theme, index, focusSeriesIndex?)`, and `artDirectionForGenre(genre)`.
   - After independent critique caught Step 4 (`4. Hoàn thiện`) flipping from white to black text on `keynote-launch-vi` Slide 2, hardened `deriveTonalRamp` with uniform white-text contrast gating (`wcagContrastRatio >= 5.2` across every step, preventing mid-ramp polarity flips).
3. **Content-Aware Composition Primitives (`packages/visuals/src/kpi.ts`, `widgets.ts`, `diagrams.ts`, `charts.ts`)**:
   - Added `compileHeroSingleKpi` for `action-number` single-metric slides and enlarged spacious `big-numbers` card text sizes; after critique review, refined hero sizing and promoted standalone context notes to foreground `theme.ink` (`30px` weight `600`).
   - Upgraded `research-method` (top `KEY FINDING` / `KẾT QUẢ CHÍNH` banner -> 3-column Question/Method/Sample -> aligned `2/3` Limitation + `1/3` Source footer tracks matching the 3-column grid above).
   - Upgraded `user_testimonial` and `code` containers to hug content height rather than stretching fixed full-height boxes; upgraded `citation-list` wrapping and divider rhythm.
   - Wired `compileChevrons` to `deriveTonalRamp` and `compileLineOrArea` to `seriesRoleColor`; refined `compare-clean` card sizing and badge dimensions.

## Verification & Corpus Evidence

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture`: passed (0).
- `pnpm test`: 76/76 passed (including new `design-tokens` tonal-ramp white-contrast and `visuals` composition tests).
- `node scripts/benchmark-corpus.mjs --tag=phase3a --ppt`: exited 0 across all 6 corpus decks (`OK|16.0|4..5` in PowerPoint 16.0 COM).
- `node scripts/audit-layout-variants.mjs`: exited 0 (`308` cases, `0` failed, `8` boundaries).

## Direct Visual Inspection & Independent Fresh-Context Critique

Inspected all 6 `phase3a` `contact-sheet.png` and `comparison.png` renders plus full-resolution `ppt/Slide*.PNG` renders, along with an independent fresh-context `research` critique (`9d2822ab`):

- **Verified Improvements**:
  - `keynote-launch-vi` Slide 2 chevrons moved from 4 conflicting rainbow hues to a unified dark-to-teal tonal progression with consistent `#FFFFFF` icons and text across all 4 steps.
  - `scientific-research-vi` Slide 2 elevated `KẾT QUẢ CHÍNH` and aligned the bottom Limitation/Source footer directly to the `2/3` + `1/3` grid tracks of Question/Method/Sample.
  - `editorial-story-en` Slide 3 and `technical-architecture-en` Slide 3 eliminated huge empty dark interior voids in quote and code boxes.
  - Note on serif fonts: direct inspection of full-res `ppt/Slide1.PNG` on `executive-finance-en` and `editorial-story-en` confirmed embedded `SlideForge Serif` (`Lora`) **does** render cleanly with serifs in PowerPoint 16.0 COM (downsampled `comparison.png` thumbnails blurred thin serifs at preview scale).
- **Remaining Targets Carried into Phase 3B**:
  1. **PPTX Native Chart Parity (`technical-architecture-en` Slide 4)**: native PPTX column/bar chart places the legend at right instead of canonical top-left, omits chart subtitle/card container, and changes Y-axis tick intervals (`0..9` vs `0..8`).
  2. **Vertical Utilization & Dead-Canvas Reduction**: sparse closing/quote/table/flowchart/KPI slides (`executive-finance-en` Slides 2/4/5, `scientific-research-vi` Slides 3/4/5, `editorial-story-en` Slide 4, `keynote-launch-vi` Slide 4, `classroom-workshop-en` Slides 1/5) pass automated checks (`rubricTotal = 94..96`, `blockingCount = 0`) despite 45–75% empty canvas.
  3. **Art-Direction Pipeline, Deck Choreography, Render-Based Selection & Calibrated Quality Warnings**: wire `planArtDirection`, choreography/transitions, geometry metrics (`contentCoverage`, `bottomVoidRatio`, `IMAGE_ASPECT_MISMATCH`, `BOTTOM_VOID_IMBALANCE`), and multi-candidate render evaluation in `packages/service` and `packages/agent`.
