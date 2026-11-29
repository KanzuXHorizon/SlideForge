# SlideForge Product Polish & Design Engineering Plan

- **Baseline Commit**: `c24f584e9cd7ea5271cbb618e25631a7b27d2b09`
- **Environment**: Windows 11 x64 (`win32`), Node `v22.23.0`, pnpm `10.29.2`, Chromium `151.0.7922.34`
- **Audit Command**: `node scripts/polish-audit.mjs --tag baseline` (`artifacts/polish/baseline/audit.json`)

## 1. Honest Baseline Findings (Observed from Full-Size 1920x1080 Renders & Code Audit)

| Area | Observed Defect / Gap | Root Cause | Evidence |
|---|---|---|---|
| **Theme System** | `themes-comparison.png` shows 3 identical slides across `academic-paper`, `seminar-navy`, and `clean-slate` | `compileSlide` hardcodes `#192c48` / `#f8fafc` and ignores `deck.theme`; only 3 stub theme records exist | `artifacts/polish/baseline/themes-comparison.png`, `packages/service/src/compile.ts` |
| **Chart Readability** | In `chart_column-en-US.png`, bar labels `42` and `-14` collide inside dark `#A83C08` bars (low contrast); no gridlines or unit ticks; oversized outer rounded border | `labelY` clamps inside `plot` rect over bars (`Math.max(plot.y + 20, by - 8)`) instead of reserving headroom above/below bars | `artifacts/polish/baseline/slides/chart_column-en-US.png`, `packages/visuals/src/charts.ts` |
| **KPI & Card Proportions** | `big-numbers-en-US.png` has 70% dead vertical space inside tall rounded cards, separating metric (`y+140`) from footer (`y+h-36`) | Cards stretch blindly to full `slot.height` with fixed top/bottom offsets | `artifacts/polish/baseline/slides/big-numbers-en-US.png`, `packages/visuals/src/widgets.ts` |
| **Cover & Visual Hierarchy** | `title-en-US.png` places a small title at top-left on flat navy with 75% empty space; every slide forces the identical top-left orange accent bar | `compileSlide` forces identical header bar and single cover geometry regardless of theme/content | `artifacts/polish/baseline/slides/title-en-US.png`, `packages/layout/src/index.ts` |
| **Gallery Fixtures** | 168/168 baseline renders start with `Sample:` / `Mẫu:` and generic `Measured academic layout...` copy | `packages/templates/src/fixtures.ts` uses synthetic `Sample: <id>` boilerplate | `artifacts/polish/baseline/audit.json` |
| **Studio UX** | No searchable template gallery with theme switcher, no command palette (`Ctrl+K`), no direct canvas click/drag/inline selection, no Design Critique / Story Audit / Presentation Preflight panels, no Import Workflow picker | `apps/studio/src/` exposes raw form controls in a single stacked inspector without progressive disclosure | `apps/studio/src/editor.tsx`, `apps/studio/src/template-panel.tsx` |
| **RAW Import Fidelity** | `readRawDeck` extracts flat `title`/`body`/`rows` + `reference` blob, leaving `slide.template` as default `standard`, ignoring theme colors on render, and lacking explicit `preserve-design` / `smart-redesign` / `visual-reference` modes | `packages/importer/src/raw.ts` was scoped only to baseline semantic extraction | `packages/importer/src/raw.ts` |

## 2. Prioritized Polish Backlog

| Priority | Slice | Scope & Modules | Measurable Acceptance |
|---|---|---|---|
| **P0** | **6-Theme & 14-Role Design System** | `packages/design-tokens` (`themes.ts`, `typography.ts`, `index.ts`) | 6 distinct themes (`academic-professional`, `editorial-premium`, `modern-technology`, `scientific-research`, `minimal-swiss`, `dark-professional`) with distinct header/surface/radius/series tokens + 14 typography roles; all WCAG AA contrast tests pass |
| **P0** | **Theme-Aware Smart Composition & Visuals** | `packages/layout`, `packages/visuals`, `packages/service/src/compile.ts`, `packages/templates/src/fixtures.ts` | Zero `Sample:`/`Mẫu:` gallery boilerplate; 6 distinct theme renders in `themes-comparison.png`; fix chart bar label headroom & gridlines; eliminate dead space in KPI/cover/diagram cards; support editorial split, asymmetric, and impact compositions |
| **P0** | **Studio UX, Gallery, Canvas & Theme Switcher** | `apps/studio` (`editor.tsx`, `template-panel.tsx`, `theme-panel.tsx`, `command-palette.tsx`, `studio.css`) | Searchable visual template gallery, live 6-theme switcher, `Ctrl+K` command palette, canvas click-to-select & direct drag/edit controls, progressive disclosure, EN/VI + Axe WCAG AA clean |
| **P1** | **Design Intelligence, Story Audit & Preflight** | `packages/quality` (`critique.ts`, `preflight.ts`), `packages/service`, `packages/mcp`, `apps/studio` | Actionable visual critique + one-click variant repair, before/after SVG diff, story/repetition audit, presentation preflight (fonts/contrast/notes/export readiness) |
| **P1** | **Beautiful.ai RAW 3-Workflow Import** | `packages/importer/src/raw.ts`, `packages/service`, `apps/studio/src/import-panel.tsx`, `packages/mcp` | Support `preserve-design`, `smart-redesign`, and `visual-reference` modes; map `template_id` (`title`, `textlist`, `chart_line`, `step_chevrons`, `textBoxGrid`, `textgrid_vertical_icons`, `dashboard`), `SmartItem[]`, `visualData`, theme colors, and notes; verify editability across all 18 slides |
| **P2** | **Motion, Presenter, Export & Final Audit** | `packages/exporter`, `packages/motion`, `scripts/polish-audit.mjs`, `harness/reviews/` | Verify `<p:timing>`/`<p:transition>`/HTML replay/presenter/a11y/MCP parity, capture before/after polish comparisons, and pass `pnpm verify` + `pnpm release:verify` on clean commit |

## 3. Decision Ledger
- **D-01**: Keep UI chrome tokens (`uiTokens.light`, `uiTokens.dark`) separate from slide theme tokens (`slideThemes`) inside `@slideforge/design-tokens` while sharing contrast utilities.
- **D-02**: Extend `themeSchema` in `@slideforge/contracts` with optional `headerStyle`, `surfaceStyle`, `radius`, `ink`, `muted`, `series` (keeping `{ id, name, accent?, background? }` backwards-compatible for existing MCP/API callers).
- **D-03**: Preserve every existing test assertion and requirement threshold while upgrading visual quality and UX.

## 4. Phase Checkpoints
- **Phase A (Baseline + 6-Theme Design System)** — commit `fa54488`: Created `scripts/polish-audit.mjs`, captured baseline audit, built 6 distinct `slideThemes` and 14 `typographyRoles` in `@slideforge/design-tokens`.
- **Phase B (Theme-Aware Composition, Fixtures, Preflight Audit)** — verified cleanly:
  - `packages/visuals` (`shared.ts`, `charts.ts`, `diagrams.ts`, `tables.ts`, `widgets.ts`, `index.ts`): full `SlideThemeSpec` propagation, `surfaceStyle` (`bordered`/`elevated`/`open`/`swiss-sharp`), dynamic `contrastTextFor`, fixed chart bar headroom & gridlines, centered/capped KPI cards, and refined editorial cover geometry.
  - `packages/layout` + `packages/service`: `split-left` / `split-right` layout compositions, 6 distinct `headerStyle` chrome primitives, live `linkedStats` KPI pills, and `deck.theme` propagation across preview/quality/export.
  - `packages/templates/src/fixtures.ts`: replaced all 168 generic `Sample:`/`Mẫu:` copy strings with realistic EN/VI domain content (`genericSampleTitles: 0`).
  - `packages/quality/src/audit.ts` + `apps/server`: added `critiqueSlideDesign`, `auditDeckPreflight`, `/api/themes`, `/api/decks/:id/preflight`, `/api/decks/:id/slides/:slideId/critique`.
  - Measured results (`polish-audit --tag phase-b` + `pnpm test` + `pnpm test:visual`): `84/84` distinct EN SVGs, `168/168` EN+VI quality passes (`0` failures), `504/504` cross-theme template quality checks passing (`6` themes × `84` templates).
- **Phase C (RAW 3-Workflow Import + Studio UX Upgrade)** — verified cleanly:
  - `packages/importer/src/raw.ts` + `packages/service` + `apps/server`: implemented `RawImportMode = 'preserve-design' | 'smart-redesign' | 'visual-reference'` (thumbnail recovery in `visual-reference`, smart template/SmartItem/visualData redesign in `smart-redesign`, isolated idempotency fingerprints) and verified in `tests/integration/archive.test.mjs`.
  - `apps/studio` + `packages/i18n`: added live 6-theme switcher & layout variant panel (`theme-panel.tsx`), searchable categorized template gallery (`template-panel.tsx`), design critique & deck preflight panel (`preflight-panel.tsx`), `Ctrl+K` command palette (`command-palette.tsx`), RAW workflow selector (`import-panel.tsx`), and canvas coordinate inspection (`editor.tsx`).
  - `tests/e2e/studio-polish.spec.mjs` + `tests/e2e/accessibility.spec.mjs` + `pnpm test:mcp` + `pnpm test:export` + `pnpm test:import` + `pnpm test:i18n`: all passing (`0` Axe WCAG AA violations, full 67-op MCP parity passing).
- **Phase D (Final Audit & Clean Release Verification)**:
  - `node scripts/polish-audit.mjs --tag final` (`artifacts/polish/final/audit.json`): `84/84` templates audited, `168/168` EN+VI quality passes (`0` failures), `84/84` distinct EN SVG hashes, `0` generic `Sample:`/`Mẫu:` titles, `6` differentiated themes (`academic-professional`, `editorial-premium`, `modern-technology`, `scientific-research`, `minimal-swiss`, `dark-professional`), min font size `20px` (avg `28.7px`).
  - Verified full `pnpm verify` (`pass: 49, fail: 0, pending: 0` on clean checkout) and running final `pnpm release:verify`.

## 5. Design engine overhaul

The broader overhaul starts from `b0d4e1e`. The previous release checks establish the regression baseline. The new acceptance criteria require negative fixtures, editable journeys and reviewed renders across domains and themes.

| Objective section | Acceptance evidence | State |
| --- | --- | --- |
| 0. Operating contract | Plan, decisions, evidence and local checkpoint | Active |
| 1. Quality assessment | Categorized findings, negative fixtures, and Studio status separated from visual review | Score removed and targeted findings verified. Asset/glyph coverage, data truth, diagram rendering and broader usability review remain open. |
| 2. Visual defects | Reproduce each observed defect against the shared engine and inspect corrected renders | Rail captions, Cartesian gridlines, cumulative waterfall connectors, flowchart branches, Venn clipping, KPI formatting, bilingual spacing, line endpoints and title-cover composition addressed. Waterfall subtotals, direction in other diagram families and broader Studio UX remain open. |
| 3. Visual language | Licensed typography, measured wrapping and locale coverage, spacing and role-based styling | Baseline has Inter metrics and role tokens. Verify font pairing, inline emphasis, academic type and broader visual examples. |
| 4. Adaptive composition | Content-aware variant selection and reflow across intent, density, themes and locales with all source data, locks and motion preserved | Existing split modes verified. Candidate ranking, semantic roles, richer variants and component overrides remain open. |
| 5. Theme system | Multi-family renders reviewed for each theme, plus editable brand profiles and semantic/data palettes | Six existing themes. Review distinct composition and type across slide families and close profile and palette gaps. |
| 6. Visualization engine | Data truth, labeled scales, missing gaps, cumulative waterfalls, accessible and editable charts through Studio and MCP | Column, line, area and waterfall plots share measured, locale-aware vertical axes. Waterfalls connect running amounts and distinguish signed changes from opening and final values. Explicit subtotals, chart settings and native PowerPoint waterfall fidelity are open. |
| 7. Diagram engine | Editable graphs with truthful directed routing, named decision outcomes, complete labels and motion | Flowcharts use role-based nodes and labeled orthogonal connectors. Studio and MCP source edits verified. Set names and details wrap fully, and explicit overlap is editable, with a list for memberships beyond the two-set schematic. Dense routes, other diagram families and individual motion targets remain open. |
| 8. Iconography | Verified offline licensing, stable IDs, localized search, preview and style editing | Audit existing registry and license coverage before adding a package. The attached goal text ends mid-list. |
| Release | Fresh full verification, visual and product review, preserved import/export, motion, presenter and protocol workflows | Pending broader overhaul. |

See [the preflight review](harness/reviews/design-overhaul-preflight.md), [the Cartesian chart review](harness/reviews/design-overhaul-chart-axis.md) and [the waterfall review](harness/reviews/design-overhaul-waterfall.md) for verified boundaries.

The [directed flowchart review](harness/reviews/design-overhaul-flowchart.md) records geometry and MCP persistence. The [Studio flowchart review](harness/reviews/design-overhaul-flowchart-studio.md) records browser authoring, revision conflicts and localized controls.

The [set diagram review](harness/reviews/design-overhaul-sets.md) records measured text preservation, declared membership, Studio and MCP edits, and editable PPTX primitives.

The [KPI review](harness/reviews/design-overhaul-kpi.md) records measured card content and locale formatting.

The [bilingual layout review](harness/reviews/design-overhaul-bilingual.md) records open measured typography, draft authoring and incomplete-content diagnostics.

The [line annotation review](harness/reviews/design-overhaul-line-labels.md) records endpoint labels, reference lines and preservation of missing values.

The [cover composition review](harness/reviews/design-overhaul-covers.md) records retained supporting groups, measured headline wrapping and separated artwork.
