# CAPABILITY_AUDIT

## Subsystem Maturity Baseline (Entering `/goal` Overhaul)
- **Theme & Tokens (`packages/design-tokens`)**: Implemented (6 distinct themes, 3 OFL-1.1 fonts, WCAG AA contrast) — Lacks Brand Kit / Logo / Master tokens.
- **Layout Engine (`packages/layout`)**: Functional for standard/split/groups — Lacks `manifesto`, `bento`, `open-metaphor`, `photo-full-bleed`, `photo-split-*`, `priority-focus`, `visual-before-after`.
- **Renderer (`packages/renderer`)**: Clean SVG output — Lacks `<linearGradient>` defs, `maskRadius`/`maskCircle` clipPaths, `fit: 'cover'` (`preserveAspectRatio="xMidYMid slice"`).
- **Brand / Master / Header / Footer (`packages/service`, `packages/contracts`)**: Missing — Only `visualData.footer` string and per-theme static top header chrome exist; causes header/footer monotony across slides.
- **Charts & Tables (`packages/visuals`)**: Strong Cartesian, Waterfall, Pie/Donut, Scatter, Boxplot, Histogram, Heatmap — Lacks Dumbbell comparison chart, table `highlightRow`/`summaryRow`, and chart/table `sourceLabel` rendering.
- **Quality & Anti-Slop (`packages/quality`)**: Checks collisions/contrast/floor/basic repeats — Lacks composition fingerprints, card-monoculture/monotonous-fingerprint/repetitive-subtitle-stack checks, and calibrated 100-point rubric.
- **PPTX Export (`packages/exporter`)**: Native shapes, charts, SVG icon embeds, triangle arrows, notes — Lacks gradient scrims, `fit: 'cover'` image sizing, rounded card accent inset polish, and real PowerPoint 16.0 COM visual verification (`COM_OK:16.0` detected!).
- **Skills (`skills/slideforge/slide-authoring`, `.agents/skills/slide-authoring`)**: 16-entry structure + 9 recipes — Needs `spec/capability-manifest.json` sync, `brand-and-masters.md`, new archetype docs & recipes, and fresh-agent testing on unseen prompts.

## v1-Improved Less Is More Critique (Root Causes)
1. **Header monotony**: All 5 slides share identical top-left title + accent bar + red `visualData.subtitle` + grey card/box rhythm.
2. **Slide 1 (`Less Is More`)**: Redundant "Example A" / "Example B" titles duplicate the `A` / `B` badges; lacks muted slate vs warm champagne accent distinction.
3. **Slide 2 (`Too much. Too fast.`)**: Uses 3 grey rectangular boxes instead of open unboxed visual metaphors (`open-metaphor`).
4. **Slide 3 (`One task at a time`)**: Uses linear `flow_chart` arrows between independent evening tasks (`Homework -> Messages -> English -> Review -> Pack bag`), implying a fixed mandatory order rather than "focus on one, set others aside" (`priority-focus`).
5. **Slide 4 (`Keep what matters`)**: Uses two wordy paragraphs describing simplification instead of visually demonstrating cluttered slide vs focused single-idea slide (`visual-before-after`).
6. **Slide 5 (`Do less. Do it better.`)**: Adds two bottom anchor cards ("When you study" / "When you present") that dilute the closing manifesto impact (`manifesto`).

## Post-Overhaul Maturity Matrix (Verified 2026-11-29)
- **Theme & Tokens (`packages/design-tokens`)**: `VERIFIED` — 6 invariant themes preserved (`design-tokens.test.mjs`) with accent/background/brand/master extensions on `themeSchema`.
- **Layout Engine (`packages/layout`)**: `VERIFIED` — Adaptive `bento` (3/4), `open-metaphor`, `priority-focus`, `visual-before-after`, `compare-clean`, `manifesto`, `photo-full-bleed`, and `photo-split-*` layouts compiled without safe-area violations.
- **Renderer (`packages/renderer`)**: `VERIFIED` — Emits `<defs>` `<linearGradient>` scrims, `<clipPath>` rounded/circle/crop masks, and `preserveAspectRatio="xMidYMid slice"` for `fit: 'cover'`.
- **Brand Kit & Slide Master (`packages/service`, `packages/contracts`)**: `VERIFIED` — Supports light/dark brand logos (`top-right`, `bottom-right`, `bottom-left`), progress bar, 3-zone footer, `suppressOn`, and per-slide `masterOverride`.
- **Charts, Diagrams & Tables (`packages/visuals`, `packages/templates`)**: `VERIFIED` — 2-series Dumbbell comparison chart (`compare_horizontal_bars`), table `highlightRow`/`summaryRow`/hairline rules, chart/table `sourceLabel`, and localized `vi-VN` `table-v2`/`architecture` fixtures (`polish:audit` 168/168).
- **Quality & Anti-Slop (`packages/quality`)**: `VERIFIED` — Computes `compositionFingerprints`, flags `MONOTONOUS_COMPOSITION_FINGERPRINT` / `CARD_MONOCULTURE` / `REPETITIVE_SUBTITLE_STACK`, and scores a calibrated 10-dimension 100-pt rubric.
- **PPTX Export & Viewer Parity (`packages/exporter`, `scripts/verify-pptx-powerpoint.mjs`)**: `VERIFIED` — Gradient scrims, `fit: 'cover'`, right-aligned text `padX`, and side-by-side PNG parity confirmed in Microsoft PowerPoint 16.0 COM.
- **Skills & Manifest (`skills/`, `.agents/skills/`, `spec/capability-manifest.json`)**: `VERIFIED` — 90 templates, 15 layout modes, 2,151 icons, 16 guides, and 14 golden JSON recipes synced and enforced by `pnpm test` (`skill-contracts.test.mjs`).

## Less Is More v2 Resolution
- Redesigned all 5 slides using 5 distinct archetypes (`compare-clean`, `open-metaphor`, `priority-focus`, `visual-before-after`, `manifesto`) while preserving verbatim speaker notes, private delivery cues, and `Nguyễn Thái Hảo | SE220990` footer (`95/100` rubric, 0 warnings; visually verified 3-way and in PowerPoint 16.0 COM).
