# Phase 3B Review — Art-Direction Pipeline, Render-Based Selection, Choreography & Chart Fidelity

- **Date**: 2026-12-03
- **Parent commit**: `a099f5f` (Phase 3A)
- **Artifacts**:
  - `artifacts/intent-design-corpus/baseline/`
  - `artifacts/intent-design-corpus/phase3a/`
  - `artifacts/intent-design-corpus/phase3b/`

## Implemented Changes in Phase 3B

1. **Waterfall Semantic Polarity & Native PPTX Chart Parity (`packages/visuals/src/charts.ts`, `packages/exporter/src/pptx.ts`)**:
   - Switched waterfall change bars in `compileWaterfall` to semantic `theme.positive` / `theme.negative` fills so increases render forest green (`#166534`) and decreases render terracotta (`#A83C08`) across both Canonical and PowerPoint 16.0 COM.
   - Added `legendPos: 't'` to native PPTX charts in `encodePptx`, and updated `filteredSceneMarks` to preserve the outer plot container rectangle and top-right source attribution text alongside native OOXML charts while shifting `chartPlot` down cleanly below the source line.
2. **Scene Geometry, Asset Aspect Tracking & Calibrated Quality Warnings (`packages/scene/src/index.ts`, `packages/service/src/compile.ts`, `packages/quality/src/{audit,index}.ts`)**:
   - Added optional `intrinsicWidth`/`intrinsicHeight` to `image` scene marks, propagated automatically from `deck.assets` and `localAssets` through `Studio.slideContext` -> `CompileContext.assetDimensions`.
   - Exported `measureSceneGeometry(scene)` (coarse `48x27` occupancy grid union `contentCoverage`, `whitespaceRatio`, `bottomVoidRatio`, and `imageAspectMismatches`) and `buildFingerprint(slide, scene)` from `@slideforge/quality`.
   - Added non-blocking `warning` diagnostics in `critiqueSlideDesign`:
     - `BOTTOM_VOID_IMBALANCE` on non-cover/non-statement/non-section slides when `bottomVoidRatio > 0.45 && contentCoverage < 0.28`.
     - `IMAGE_ASPECT_MISMATCH` when non-`cover`, non-logo image frames distort intrinsic asset ratio by `> 1.45x`.
3. **Service Art Direction & Render-Based Draft Evaluation (`packages/service/src/index.ts`)**:
   - Added `Studio.resolveArtDirection(genre)` (delegating to `artDirectionForGenre` + `resolveSlideTheme` without breaking `@slideforge/agent` workspace boundaries) and `Studio.evaluateDraftSlide(...)` scoring rendered scene candidates by blocking status, warning count, content coverage (`0.25..0.72`), and vertical balance.
4. **Art-Direction Pipeline, Choreography & Render-Based Candidate Selection (`packages/agent/src/index.ts`, `packages/agent/src/repair.ts`, integrated cleanly with `packages/agent/src/thinking.ts`)**:
   - Added deterministic `planArtDirection(outline, studio)` inferring genre and default theme when omitted and persisting `deck.artDirection`.
   - Added genre-paced deterministic `choreographedTransition` (`fade`, `push`, `wipe`, reduced-motion safe, omitted on cover) plus visual-rhythm diversity scoring against `recent` slides and explicit semantic intent preservation.
   - Upgraded `generateOffline` (evaluating up to 5 rendered candidates per slide via `evaluateDraftSlide`) and `repairSlideOffline` (evaluating `split-left`, `split-right`, `bento`, `open-metaphor`, and fallback templates via `evaluateDraftSlide` while preserving locks, copy, numeric rows, and source facts).

## Verification & Corpus Comparison

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1): exited 0.
- `pnpm test`: 77/77 passed.
- `tests/eval/offline-agent.test.mjs`: 10/10 passed.
- `tests/export/phase1-fidelity.test.mjs` & `pnpm test:export`: 13/13 + 5/5 Playwright passed.
- `pnpm test:visual`: exited 0.
- `node scripts/benchmark-corpus.mjs --tag=phase3b --ppt`: exited 0 (`6/6` decks valid, `blockingCount: 0`, PowerPoint 16.0 COM `OK|16.0`, `rubricTotal: 94..96`, and `BOTTOM_VOID_IMBALANCE` accurately surfaced on `scientific-research-vi` Slide 5 as `warningCount: 1`).
- `node scripts/audit-layout-variants.mjs`: exited 0 (`308` cases, `0` failed, `8` boundaries).

## Direct Visual Inspection & Independent Critique Findings (`17845853`)

- **`executive-finance-en` Slide 3 (Verified Fixed)**: Match (`+45 k USD`) renders forest green and Equipment/Fieldwork losses render burnt terracotta across both Canonical PNG and full-res `ppt/Slide3.PNG`.
- **`technical-architecture-en` Slide 4 (Verified Fixed)**: PowerPoint 16.0 COM (`ppt/Slide4.PNG`) now preserves the tinted rounded chart container, top-right `Local synthetic timing benchmark` source label, and top-centered `Compile p50` legend (`legendPos: 't'`), eliminating the horizontal bar squeeze seen in Phase 3A.
- **`editorial-story-en`, `scientific-research-vi`, `keynote-launch-vi`, `classroom-workshop-en`**: Full-res `ppt/Slide1.PNG` confirms embedded `SlideForge Serif`, crisp `vi-VN` diacritics, uniform white-text chevron tonal ramp on `keynote-launch-vi` Slide 2, and aligned 3-column tracks on `scientific-research-vi` Slide 2. Remaining minor optional refinements (left-aligning native chart legend / matching Y-axis major unit on `chart_column`, tightening compact middle KPI sub-note spacing) do not block functional fidelity or export parity.
