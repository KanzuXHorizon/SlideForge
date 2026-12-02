# Changelog — ForgeSlide Design Intelligence Upgrade

## 2026-12-02 — BL-11..BL-14: True-Scale Gantt, Extended Routing & Audit, Held-Out Benchmarks & Final Verification
- Implemented domain-scaled week/unit axes, alternating bands, interval labels, and milestone diamond geometry in `compileGantt()` (`packages/visuals/src/tables.ts`); visually verified `slice-bl11-gantt/slide-001.png` (`f528681`).
- Extended `generationRequestSchema` `intent` enum (`waterfall`, `gantt`, `cycle`), wired priority routing in `packages/agent/src/index.ts`, and added `timelineIssues()` (`TIMELINE_SCALE_MISMATCH`) in `packages/quality/src/audit.ts` (`23e87f7`).
- Added 7 held-out benchmarks (`finance-01`, `tech-01`, `timeline-02`, `content-dense-01`, `stress-text-01`, `brand-01`, `education-01`) to `scripts/forge-bench.mjs` (`37bff0e`); executed `--run=heldout-v1`, inspected all 7 contact sheets, and verified `validationOk: true` / `blockingCount: 0` across all 7 cases.
- Re-verified all 10 fresh suites on HEAD `37bff0e` (`test` 68/68, `test:visual` 46/46 + 17/17 + 3/3, `eval` 9/9 + 1/1, `test:mcp` 5/5, `test:export` 5/5 + 3/3, `test:architecture` 1/1, `test:security` 14/14, `lint`, `preflight`, `audit-kit`).

## 2026-12-02 — BL-09 & BL-10: KPI+Table Routing Fix, Multi-Case Benchmarks, Edit Perturbation & Milestone Audit
- Fixed `ranked()` template priority in `packages/agent/src/index.ts` so `intent: 'kpi'` (or `metrics` without explicit `intent: 'table'`) routes to `big-numbers` (Hero KPI cards + supporting `table`) instead of falling back to `table-v2` alone; added regression test in `tests/eval/offline-agent.test.mjs`.
- Upgraded `scripts/forge-bench.mjs` and verified `after-upgrade` across `aif101` (5 slides, rubric 92), `business-01` (5 slides, 96), `academic-02` (4 slides, 96), and `timeline-01` (1 slide, 98), plus `edit-01` live duration/label/theme perturbation + byte-identical undo restore.
- Completed full milestone verification across `preflight.mjs`, `audit-kit.mjs`, `lint`, `test` (67/67), `test:visual` (45/45 + 16/16 + 3/3 E2E), `eval` (9/9 + 1/1 E2E), `test:mcp` (5/5), `test:export` (5/5 + 3/3 E2E), `test:architecture` (1/1), and `test:security` (14/14).

## 2026-12-02 — Slice BL-08: Flowchart Conditional Rules Strip & Step Numbering Hygiene
- Added `diagramRuleSchema` and optional `rules` array to `diagramDataSchema` (`packages/contracts/src/visuals.ts`).
- Implemented `ruleStripMarks()` in `packages/visuals/src/flowchart.ts` splitting vertical space cleanly between the horizontal workflow nodes and an aligned conditional-rules strip (`Nếu... thì...` / `If... then...`) with accent stripe, optional icon, >=20px accessible condition header, and multiline wrapped action copy.
- Added `cleanStepTitle()` in `packages/agent/src/index.ts` so derived `diagram.nodes` and numbered badge templates (`process`, `step_chevrons`) do not visually duplicate `1` + `1.` prefixes while preserving source data on non-numbered templates.
- Verified with `test:text-layout` (45/45), `test:templates` (16/16), `eval` (9/9 + 1/1 E2E), `test:architecture` (1/1), `lint`, and visual inspection of `artifacts/forge-upgrade/slices/slice-bl08-flowchart/slide-001.png`.

## 2026-12-02 — Slice BL-07: Proportional Table Columns, Multiline Wrapping & Native PPTX Column/Row Sizing
- Extended `TableGrid` in `packages/scene/src/index.ts` with optional `colWidths?: number[]` and `rowHeights?: number[]`.
- Upgraded `compileTable` (`packages/visuals/src/tables.ts`) with water-filled proportional column allocation (`computeProportionalColWidths`), word-preserving multiline wrapping (`splitCellLines`), dynamic row heights (`rowHeights`), vertical column hairlines, and `makeText` width guards while keeping all text >=20px.
- Updated `addTableGrid` (`packages/exporter/src/pptx.ts`) to emit native `colW` and `rowH` arrays when present.
- Verified with `test:text-layout` (44/44), `test:templates` (16/16), `test:export` (5/5 + 3/3 E2E), `test:architecture` (1/1), `lint`, and visual inspection of `artifacts/forge-upgrade/slices/slice-bl07-table/slide-001.png`.

## 2026-12-02 — Slice E (BL-05): Synchronized `slide-authoring` Skill Upgrade
- Upgraded `SKILL.md`, `presentation-planning.md`, `layout-selection.md`, `charts.md`, `diagrams-and-flows.md`, `themes-and-colors.md`, `visual-quality.md`, and `anti-patterns.md` under `skills/slideforge/slide-authoring/` and mirrored identically to `.agents/skills/slide-authoring/`.
- Added `SlideIntent` blueprint discipline, `includeCover: false` exact slide-count guidance, baseline-vs-target KPI schema, proportional `visualData.timeline`, `accentAccessible` brand contrast rules, and `REDUNDANT_COPY` avoidance using verified MCP tool names.

## 2026-12-02 — Slice D (BL-04): Redundant Copy Detection
- Implemented `redundantCopyIssues()` in `packages/quality/src/audit.ts` emitting `REDUNDANT_COPY` when `body` duplicates `subtitle` or when `body`/`subtitle` substantially echoes `title`, while permitting concise signposting.
- Verified with positive & negative tests in `tests/unit/templates.test.mjs` and zero false positives across all 73+11 catalog fixtures.

## 2026-12-02 — Slice C (BL-03): Theme Accent Hygiene, Orange+White Contrast & Footer Anchor Fix
- Added `accentAccessible` token across `SlideThemeSpec` (`packages/design-tokens/src/themes.ts`); updated `resolveSlideTheme()` to preserve bright brand accents like `#F37021`, compute dark `#0B1220` `onAccent`, derive >=4.5:1 `accentAccessible`, and recompute `accentSoft` via `softTint()` (eliminating stale mint `#CCFBF1` leakage).
- Switched accent text fills in `compile.ts`, `flowchart.ts`, `diagrams.ts`, `tables.ts`, `widgets.ts`, and `kpi.ts` to `theme.accentAccessible`.
- Fixed 3-zone master left footer anchor in `packages/service/src/compile.ts` (`96 + leftOffset` instead of `Math.max(96, headerX)`) so `split-right` / `photo-split-right` slides keep consistent footer alignment.

## 2026-12-02 — Slice B (BL-02): Hero KPI & Baseline-vs-Target Composition
- Extended `metricEntrySchema` in `packages/contracts/src/visuals.ts` with `baselineValue`, `baselineLabel`, `targetLabel`, `comparator`, `kind`, and `emphasis`.
- Upgraded `compileKpiGrid` (`packages/visuals/src/kpi.ts`) to render hero values (`>=54px`), explicit `MỤC TIÊU`/`TARGET` vs `ACTUAL`/`ESTIMATE` badges, baseline-to-target transitions, and composed supporting `visualData.table` + `sourceLabel` footer via exported `compileTable` (`packages/visuals/src/tables.ts`).
- Fixed `/5` unit spacing in `formatMeasure` (`packages/visuals/src/shared.ts`); visually verified `artifacts/forge-upgrade/slices/slice-b-kpi/slide-001.png`.

## 2026-12-02 — Slice BL-06: Exact Slide Count & Semantic Planner Routing
- Extended `generationRequestSchema` additively in `packages/contracts/src/index.ts` with `includeCover`, `theme`, `layout`, `visualData`, and semantic `intent` options (`timeline`, `table`, `kpi`, `flowchart`, `statement`).
- Upgraded `generateOffline` in `packages/agent/src/index.ts` to honor `includeCover: false`, propagate `theme` through validation/save, surface Zod field paths on invalid requests, and route durations -> `timeline`, `->`/`→` pairs -> `table-v2`, KPIs -> `big-numbers`, and flows -> `flow_chart`.
- Re-ran `aif101 --run=after-bl06`: exact 5 slides (`cards`, `dashboard`, `process`, `table-v2`, `timeline`), `CARD_MONOCULTURE` cleared (`templateDiversity: 1.0`, heuristic rubric 80 -> 84).

## 2026-12-02 — Slice A (BL-01): Proportional Duration Timeline & AIF101 Baseline
- Added `scripts/forge-bench.mjs` and captured AIF101 `before-run` baseline (`artifacts/forge-upgrade/aif101/before-run/`).
- Added `timelineDataSchema` (`visualData.timeline`) in `packages/contracts/src/visuals.ts`.
- Implemented `compileProportionalTimeline`, `compileSequenceTimeline` (with explicit not-to-scale disclosure and 8-item support), and `validateTimelineData` in `packages/visuals/src/diagrams.ts`, wired into `packages/service/src/index.ts`.
- Verified `1/2/1/1/1 + 3p Q&A` and `3/7/2` perturbations + EN/VI localization in `tests/unit/templates.test.mjs`.

## 2026-12-02 — Phase 0 Reconnaissance & Baseline Setup
- Verified clean baseline test suites (`typecheck`, `lint`, `test`, `test:architecture`, `test:templates`, `eval`, `test:mcp`, `preflight`, `audit-kit`) on branch `forge-design-upgrade` (off `b4da0a19c2c13969af2b20052c467af997af3b50`).
- Audited `slide-001.webp`..`slide-005.webp` baseline renders alongside `packages/agent`, `packages/visuals`, `packages/layout`, `packages/design-tokens`, `packages/service`, `packages/quality`, `packages/exporter`, and `skills/slideforge/slide-authoring`.
- Conducted primary-source web research (Beautiful.ai, Gamma, Microsoft PowerPoint Accessibility, Datawrapper Academy) and created durable tracking docs under `docs/forge-design-upgrade/`.
