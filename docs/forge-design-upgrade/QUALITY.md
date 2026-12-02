# Quality Rubric & Gates Tracking

Follows `Z:\SlideForge\.slideforge-goal\ForgeSlide_Antigravity_Upgrade_Kit\benchmarks\QUALITY_RUBRIC.md`.

## Hard Gates
- **HG-1 (Source & Count Fidelity)**: Exact slide count, required facts, exact titles where mandated, requested language, brand colors, locks preserved; baseline/target distinct from achieved results.
- **HG-2 (Geometry & Legibility)**: Zero unintended overflow, clipping, overlap, out-of-canvas marks, broken glyphs/assets; projector-legible font sizes; actual token-pair contrast >=4.5:1 normal / >=3:1 large.
- **HG-3 (Semantic Visual Truth)**: Correct chart values/units/zero-baseline bars, graph edge endpoints, and proportional timeline scales (or explicit ordered-not-to-scale indicator).
- **HG-4 (Editability & Export Integrity)**: Save/load, undo/redo, native PPTX objects/tables/charts/notes valid; unverified target runtime playback marked `UNVERIFIED`.
- **HG-5 (Security & Hygiene)**: No private names/fixtures uploaded externally; SVG/asset sanitization intact; `pnpm test:architecture` & `pnpm test:security` pass.

## Run Evaluations
*(Self-scores and heuristic rubric outputs are labeled provisional when no independent human reviewer is present.)*

### Run `aif101-before-run-20261202` (Public `generateOffline` Baseline)
- **Artifacts**: `artifacts/forge-upgrade/aif101/before-run/` (`contact-sheet.png` SHA-256 `70f36940a4fa3d7ead7b38992c6e9104b67adfcd9266049b54c43d8986e3d29f`, `deck.pdf` `fda06ff63db85223b351d754b0fcc396c88e1ea6cf20d2e9f1c01c3019652531`, `deck.pptx` `f5310d2e594c75e55d7e3cf1f5f6dc19fe81c60995b5c22e4bf5c24881bb253c`)
- **Automated Preflight**: `ready: true`, `blockingCount: 0`, `warningCount: 5` (`CARD_MONOCULTURE`, 4x `DENSE_PROJECTION_COPY`), `rubric.total: 80` (heuristic).
- **Hard Gate Verdict**: **FAIL**
  - **HG-1 FAIL**: Produced **6 slides** instead of requested **5** (unconditional `cover` slide prepended). Ignored brand palette (`#FFFFFF`, `#1B365D`, `#F37021`).
  - **HG-2 PARTIAL**: Validator passed (`0` clipping/contrast errors), but visual inspection of PNGs showed ~60% dead vertical space inside Slide 2 top bento card (`Giọng văn khô / lố trend`), duplicate step prefixes (`1` badge + `1. ` title) and trailing `>` arrow on Slide 4/6 `process`, and an orphan 5th card on Slide 6.
  - **HG-3 FAIL**: Slide 6 (`Phân vai 5 thành viên`) rendered as 4+1 `process` cards instead of a proportional 6-minute timeline (`1p/2p/1p/1p/1p` + `3p Q&A`); Slide 5 (`Rủi ro Demo`) rendered as unequal bento instead of a 4-row risk table; Slide 3 (`Baseline`) buried `120 -> <=45`, `>=4/5`, `0 lỗi` in prose.
  - **HG-4 PARTIAL**: PNG, PDF, PPTX exported cleanly; desktop PowerPoint playback/render `UNVERIFIED`.

### Slice A Verification (`slice-a-timeline`)
- Rendered `artifacts/forge-upgrade/slices/slice-a-timeline/slide-001..003.png` (note: check deck was exported with `locale: 'vi-VN'`, so the English workshop test slide showed Vietnamese summary/disclosure strings — EN summary & disclosure strings are separately asserted in `tests/unit/templates.test.mjs`).
- Visual inspection of `slide-001.png` caught identical fills on adjacent `1p` and `2p` bars; fixed with brand-aligned tonal alternation + unique-longest accent highlighting and `24px` side-panel bullets.

### Run `aif101-after-bl06-20261202` (After Slice BL-06)
- **Artifacts**: `artifacts/forge-upgrade/aif101/after-bl06/` (`contact-sheet.png` `2a010c468e0ffc5365c6c80a7e4144e479e5ff9f48671faa847e82e0cbc0cec7`, `deck.pdf` `d3488e4e...`, `deck.pptx` `8a2b515c...`)
- **Automated Preflight**: `slideCount: 5` (matches requested 5), `templateDiversity: 1.0`, `CARD_MONOCULTURE` cleared, heuristic rubric `84` (up from `80`).
- **Visual Inspection Findings (Next Slices)**:
  - Slide 1 (`cards`): balanced 2x2 grid (eliminated bento dead-space).
  - Slide 2 (`dashboard`): KPIs still buried in prose -> **Slice B (BL-02)**.
  - Slide 3 (`process`): still shows duplicate step prefixes + trailing `>` chevron -> **BL-08**.
  - Slide 4 (`table-v2`): equal-width columns truncate column 3 (`Phương án`) -> **BL-07**.
  - Slide 5 (`timeline`): proportional `1p/2p/1p/1p/1p` track rendered cleanly with `0..6p` ticks.

### Slice B Verification (`slice-b-kpi`)
- Rendered `artifacts/forge-upgrade/slices/slice-b-kpi/slide-001.png` (`big-numbers` with 3 target KPI cards + supporting comparison table + `sourceLabel` fixed-variables strip).
- Visual inspection caught `4 /5` unit spacing and fixed `formatMeasure` in `packages/visuals/src/shared.ts` for `/` unit prefixes (`≥ 4/5`).

### Slice C & BL-07 Visual Checks (`slice-c-brand`, `slice-bl07-table`)
- `artifacts/forge-upgrade/slices/slice-c-brand/slide-001.png`: Verified crisp `#F37021` + `#FFFFFF` accent hierarchy, zero `#CCFBF1` mint leakage, readable `accentAccessible` text fills, and stable 3-zone footer under `split-right`.
- `artifacts/forge-upgrade/slices/slice-bl07-table/slide-001.png` & `table.pptx`: Visually verified 3-column Vietnamese risk table allocates ~4x width to the action column (`Hành động ứng phó cụ thể`) over the short risk column (`Rủi ro`), wraps cleanly without `...` truncation, keeps subtle orange `highlightRow`, and preserves footer + source strip.
- `artifacts/forge-upgrade/slices/slice-bl08-flowchart/slide-001.png`: Visually verified 4-stage `flow_chart` with emphasized `Human Filter Gate` (`status: 'active'`, solid accent icon halo + top stripe) and 3 aligned conditional rule cards (`Nếu thiếu 5W1H`, `Nếu giọng khô / sáo`, `Nếu trích sai nguồn`) cleanly positioned beneath the flow track with zero truncation or collision.

