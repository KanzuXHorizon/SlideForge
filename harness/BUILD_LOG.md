# Build log
Starter kit created and preflight is runnable. Application NOT implemented; all release gates pending. Record actual commands/exits/commit/evidence in chronological order. No expected results counted as pass.

## Manual editor checkpoint

- Starter baseline `cf19af1`. Private fixture directory ignored and excluded from the index. Node 22.23.0 and pnpm 10.29.2 on Windows.
- `node scripts/preflight.mjs` and `node scripts/audit-kit.mjs` exited 0. These validate starter contracts. The local preflight checked the three original archive hashes.
- `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` and `pnpm test` exited 0. HTTP integration includes actual process restart. `pnpm test:e2e` exited 0 on Chromium after browser startup issues were fixed and a Windows Edge run passed during implementation.
- `pnpm audit --prod` exited 0. Full audit found one moderate dev-only minimatch advisory. The SQLite Node 22 runtime emits its experimental API warning.
- See `harness/reviews/manual-slice.md` for screenshot hashes, reviewed behavior and limits. CI is configured for Windows and Linux, and the Linux job has not run. The application still has no release candidate. Resume with `pnpm test` and `pnpm test:e2e`.
## Storage recovery checkpoint

- The clean Windows checkout at `5b76413` passed `pnpm install --frozen-lockfile`, lint, typecheck, architecture, integration and Chromium. The checkout was clean after verification.
- `pnpm test` exited 0 with four tests, including legacy migration, history after reopen, foreign database isolation and CLI WAL backup/recovery. `pnpm test:e2e` exited 0 with editor Undo and Redo across reload. See `harness/reviews/storage-recovery.md`.
- Next implement secure ZIP intake, native format and semantic RAW adapters. G1 is open. Linux and full product gates are still pending.
## Native archive and ZIP intake checkpoint

- `pnpm build`, `pnpm test:import` (five tests), `pnpm lint`, `pnpm test:architecture` and `pnpm audit --prod` exited 0. The native CLI roundtrip and all three originals passed the checks described in `harness/reviews/native-archive.md`.
- Next map ordered semantic content and source assets from RAW, with private thumbnail comparisons and native roundtrip. G1 stays open.
## Private RAW reconstruction checkpoint

- `pnpm test:import` exited 0 with eight tests. All 18 private slides imported in order with supported text, notes, data and images, and roundtripped natively. `pnpm test:raw-visual` exited 0 with 18 measured browser comparisons. See `harness/reviews/raw-import.md`.
- The browser journey verified saved speaker notes and the audience response. Native export preserves validated asset bytes. Original geometry and full semantic component editing remain open.
## Measured text checkpoint

- `pnpm test` exited 0 with 15 tests including measured Inter layout and negative collisions. `pnpm test:e2e` exited 0 and exercised real font loading and glyph bounds at 1920×1080. `pnpm test:import` exited 0 with eight tests, and `pnpm test:raw-visual` exited 0 with refreshed private comparisons. See `harness/reviews/measured-layout.md`.
- The WSL Linux x64 checkout at `6965943` passed frozen install and eight public integration tests. Full Linux browser and clean release remain open.
## Deterministic motion checkpoint

- `pnpm test:motion` exited 0 with five targeted tests. `pnpm build`, `pnpm typecheck` and `pnpm test:e2e` exited 0. The Playwright journey saved motion, reloaded, sought to explicit samples, and captured three 1080p frames. See `harness/reviews/motion-slice.md`.
- Motion preview operates in the editor. Full transitions, performer timeline controls, and presenter/offline/PPTX playback are pending.
## First-wave templates, slide management, presenter and MCP checkpoint

- `pnpm test:visual`, `pnpm test:e2e`, `pnpm test:presenter` and `pnpm test:mcp` executed actual browsers, HTTP and stdio traffic. Results include the six-template gallery, 200-slide stress journey, two-window privacy/reconnect and three protocol/host tests. `pnpm lint`, `pnpm test:architecture` and `pnpm audit --prod` exited 0.
- Older WSL checkout Chromium passed after resolving local browser libraries. See `harness/reviews/editor-presenter-mcp.md` for scope, measurements, asset hashes, and remaining mandatory work.
## Localization, offline generation and export interoperability checkpoint

- `pnpm test:i18n`, `pnpm eval`, `pnpm test:export`, `pnpm test:a11y`, and the targeted Office import test ran on Windows. Export evidence includes the browser’s offline file and Office 16.0 opening the PPTX and finding one native chart. The rendered sample disclosed a chart label rounding issue and the writer now specifies the visible label precision.
- `pnpm bench` ran 30 measurements after five warmups. See `harness/reviews/localization-agent-exports.md` for scoped performance and gaps.
- Replaced PptxGenJS's vulnerable transitive image-size with tested 2.2.0 override. `pnpm audit --prod` exited 0. Acceptance coverage remains pending until complete journeys are verified.
## Full 73+11 catalog, visuals compiler, quality diagnostics, and 50 motion presets checkpoint

- Implemented `packages/visuals`, `packages/quality`, all 73 reference + 11 academic extension templates in `packages/templates`, and all 50 motion presets + stage reducer in `packages/motion`.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test` (22/22), `pnpm test:visual` (`text-layout` 5/5, `templates` 5/5, Playwright 2/2), and `pnpm test:motion` (6/6) all exited 0 on Windows.
- Inspected `artifacts/visual/catalog-en.png`, `artifacts/visual/catalog-vi.png`, and `artifacts/motion/presets-contact.png`. See `harness/reviews/catalog-visuals-motion.md` for hashes and verified scope (`LAY-01`, `LAY-02`, `DES-01`, `VIS-01`..`VIS-03`, `MOT-01`..`MOT-03`).
- Next: Phase 2 (G4 Studio workflows, G5/G6 MCP full toolset & 30-scenario agent eval, G7 export/import parity, G8 hardening/bench, and G9 clean-checkout release verification).
## 49-tool MCP server, 67-op parity, and 32-scenario agent eval checkpoint

- Extended `packages/contracts`, `packages/model`, `packages/service`, `packages/agent`, and `packages/mcp` to cover all 67 operations in `spec/action-parity.json` and all 49 tools, 6 resource templates, and 5 prompts in `spec/mcp-tools.json`.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test` (22/22), `pnpm test:mcp` (4/4), and `pnpm eval` (6/6 + Playwright 1/1) exited 0 on Windows.
- `artifacts/eval/offline-eval.json` recorded 20/20 routine (100%), 12/12 adversarial, and 0 unauthorized actions. See `harness/reviews/mcp-parity-agent.md`.
- Next: Phase 3 (G4 Studio journeys, G7 exports & PPTX timing/import, G8 security/bench/hygiene, and G9 clean-checkout `pnpm verify` + `pnpm release:verify`).
## Final release verification checkpoint

- Added OOXML `<p:timing>` sequence emission in `packages/exporter/src/pptx.ts` (`MOT-06`), fixed strict-mode link selector in `tests/e2e/manual-slice.spec.mjs`, and added EN/VI Studio screenshot capture in `tests/e2e/accessibility.spec.mjs`.
- Ran `pnpm test:import` (10/10), `pnpm test:raw-visual` (1/1), `pnpm test:export` (1/1 + 3/3), `pnpm test:e2e` (2/2), `pnpm test:presenter` (1/1), `pnpm test:i18n` (2/2 + 1/1), `pnpm test:a11y` (1/1), `pnpm test:security` (12/12), `pnpm test:release-hygiene` (1/1), `pnpm audit --prod` (0 vulnerabilities), `pnpm bench` (warm compile p50 5.62 ms / p95 9.98 ms, capture p50 72.29 ms / p95 99.05 ms), and `pnpm demo` (6/12/20 samples).
- Inspected `artifacts/ui/studio-en.png` and `artifacts/ui/studio-vi.png`. Recorded full audit in `harness/reviews/final-release-audit.md` and populated all 49 requirements in `harness/verified-scope.json`.

## Design overhaul preflight checkpoint

- Windows preflight and starter kit audit passed. The two new quality assertions failed against the old score-based implementation and passed after the change.
- Build, typecheck, lint, architecture, visual, Studio E2E, localization and MCP regression checks passed. Reviewed English and Vietnamese browser captures, fixed the thumbnail caption's vertical clipping and checked it again.
- Scope and screenshot hashes are in `harness/reviews/design-overhaul-preflight.md`. The next slice addresses unlabeled chart gridlines through the shared chart compiler.

## Cartesian chart axis checkpoint

- Column, line and area charts now position data and tick labels on a shared vertical scale. A mixed-sign VI fixture verifies one label per gridline, a visible zero baseline, symmetrical bars and preservation of missing values.
- Build, typecheck, lint, architecture, visual, export and Studio browser checks passed. Inspected the EN grouped columns and VI line render at 1920×1080. See `harness/reviews/design-overhaul-chart-axis.md` for hashes and current limitations.

## Waterfall chart checkpoint

- The scene now shows true cumulative connectors, signed changes and a calculated final balance. Empty datasets produce no fabricated steps. The EN and VI 1920×1080 views were inspected.
- Visual, export, motion, typecheck, lint and architecture tests passed. See `harness/reviews/design-overhaul-waterfall.md`. Next reproduce flowchart branching and missing connector direction.

## Directed flowchart checkpoint

- Reproduced a missing edge label on an explicit branching graph. Added role-based node geometry, ranked layout, connector arrowheads and labels. Checked EN and VI rendered slides and verified a saved graph through the SDK and SVG resource.
- Build, typecheck, lint, architecture, visual, export and MCP passed. See `harness/reviews/design-overhaul-flowchart.md`. Next expose focused Studio editing on the same diagram command.

## Studio flowchart editing checkpoint

- Reproduced the absent flowchart editor in Playwright. Added node and edge fields to the existing slide form and saved through `updateDiagram`. Browser evidence covers a labeled branch, reopen, undo/redo and a concurrent revision conflict with draft text retained.
- Typecheck, lint, architecture, text-layout, browser, localization and MCP passed. Inspected EN and VI authoring, including visible keyboard focus. See `harness/reviews/design-overhaul-flowchart-studio.md`. Next address complete Venn labels and unsupported intersection semantics.

## Set diagrams checkpoint

- Removed inferred intersections and preserved entire names and descriptions using measured wrapping. Declared two-set memberships use labeled schematic circles. Unspecified or more complex relationships use the set and membership list.
- Verified Studio save and reload, typed MCP actions, set diagnostics and native PPTX primitives. Inspected both 1920×1080 language renders. See `harness/reviews/design-overhaul-sets.md`. Next address KPI formatting and bounded empty space.

## KPI layout checkpoint

- KPI cards now start near the header, size to their content and align numeric baselines. The renderer formats authored values without adding sample statistics to an empty slide. Visual and export suites passed. Inspected both language renders.
- Evidence and remaining work are in `harness/reviews/design-overhaul-kpi.md`. Next fit bilingual text to the content area and remove invented translations.

## Bilingual composition checkpoint

- Replaced full-height panels and fallback copy with measured author-supplied text columns. Added Studio editing and a finding for incomplete pairs.
- Verified both EN/VI browser renders, visual regressions, six Studio journeys, localization, export and MCP. See `harness/reviews/design-overhaul-bilingual.md`. Next emphasize real line-chart endpoints and keep missing values visible as gaps.

## Line chart annotation checkpoint

- Line and area charts support editable endpoint labels, a named reference and focus series through the shared chart-style command. Verified EN/VI renders, missing values, Studio persistence and real MCP transport.
- Visual, Studio, export and protocol suites passed. See `harness/reviews/design-overhaul-line-labels.md`. Next improve title-cover hierarchy and preserve all supporting groups.

## Title-cover composition checkpoint

- Measured the headline, body and supporting groups. The title cover keeps the fourth group and reflows artwork into a separate region. Retested a short cover, a long Vietnamese cover, and real artwork in Chromium.
- Visual, motion, RAW comparisons and export passed. See `harness/reviews/design-overhaul-covers.md`. Next add editable waterfall subtotals and verify cumulative truth.

## Waterfall subtotals and totals checkpoint

- Added typed `opening`, `change`, `subtotal`, and `total` waterfall stages across contracts, visuals, Studio authoring, PPTX export, and EN/VI localization.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test:text-layout` (18/18), `pnpm test:mcp` (4/4), `pnpm test:export` (2/2 + 3/3), `pnpm test:e2e` (8/8), and `node scripts/polish-audit.mjs --tag waterfall-subtotals` (168/168) all exited 0.
- Inspected 1920×1080 EN/VI waterfall PNG renders; see `harness/reviews/design-overhaul-waterfall-subtotals.md`. Next upgrade multi-font typography and 6-theme differentiation.

## Multi-font typography and 6-theme checkpoint

- Added OFL-1.1 `@fontsource/lora` and `@fontsource/jetbrains-mono` with verified Vietnamese subsets, multi-font `fontkit` measurement, per-scene `@font-face` embedding, distinct 6-theme header chrome, and theme typography/plot tokens.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test:visual` (20/20 + 6/6 + 3/3), `pnpm test:export` (2/2 + 3/3), `pnpm audit --prod` (0), and `node scripts/polish-audit.mjs --tag theme-typography` (168/168) all exited 0.
- Inspected 1920×1080 EN/VI PNG renders; see `harness/reviews/design-overhaul-themes.md`. Next upgrade open vs framed chart grammar and complete VI localization in visuals.

## Open/framed chart grammar and VI visual localization checkpoint

- Added optional `container: 'open' | 'framed'` chart grammar via shared `plotBox()`, `tabularNums` on numeric chart/KPI/table marks, complete `vi-VN` fallback localization across `packages/visuals`, and `UNTRANSLATED_VISUAL_BOILERPLATE` negative audit diagnostics.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test:visual` (22/22 + 6/6 + 3/3), `pnpm test:i18n` (2/2 + 1/1), `pnpm test:export` (2/2 + 3/3), and `node scripts/polish-audit.mjs --tag charts-vi-l10n` (168/168) all exited 0.
- Inspected 1920×1080 VI chart PNG renders; see `harness/reviews/design-overhaul-charts-vi.md`. Next build the offline iconography engine and semantic diagram node variants.

## Offline iconography and semantic diagram engine checkpoint

- Installed ISC-licensed `lucide-static` (2,151 icons), created `packages/visuals/src/icons.ts` with EN/VI search and scaled vector mark emission, and upgraded `flowchart.ts` & `diagrams.ts` (`compileArchitecture`) with semantic node roles, database cylinders, decision diamonds, and labeled elbow routing.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test:visual` (24/24 + 6/6 + 3/3), `pnpm test:export` (2/2 + 3/3), `pnpm test:mcp` (4/4), `pnpm audit --prod` (0), and `node scripts/polish-audit.mjs --tag icons-diagrams` (168/168) all exited 0.
- Inspected 1920×1080 EN/VI flowchart and architecture PNG renders; see `harness/reviews/design-overhaul-icons-diagrams.md`. Next polish the Studio workspace and inspector UI.

## Studio workspace and inspector UI checkpoint

- Refined `apps/studio/src/studio.css` with separated `--ui-*` tokens, elevated 16:9 stage backdrop, grouped inspector cards, pill save status, 212px slide rail with single-line Vietnamese controls, and non-clipped thumbnail captions.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test:e2e` (8/8), `pnpm test:a11y` (1/1, 0 Axe violations), `pnpm test:presenter` (1/1), and `pnpm test:i18n` (2/2 + 1/1) all exited 0.
- Inspected 1280×720 EN/VI Studio screenshots; see `harness/reviews/design-overhaul-studio-ui.md`. Next run full `pnpm verify` regression.
- Verified `/goal` presentation engine overhaul (`Brand Kit`, `Slide Master`, `bento`/`open-metaphor`/`priority-focus`/`visual-before-after`/`compare-clean`/`manifesto`/`photo-*`, Dumbbell chart, `table-v2` highlights & summary row, anti-slop 100-pt rubric, `spec/capability-manifest.json`, mirrored `slide-authoring` skill + 14 golden recipes, `vi-VN` `table-v2`/`architecture` fixture localization, `polish:audit` 168/168, 10-deck benchmark corpus `96.4/100`, Microsoft PowerPoint 16.0 COM verification, 2 uncoached fresh-agent evals `100/100` EN & `97/100` VI, and full verification suite). Ready for commit & clean-checkout `pnpm verify`.

## 30 November 2026 · FPT and Beautiful.ai benchmark

- Inspected all six supplied renders and the revised deck. Reimported the revised native file, reproduced six byte-identical SVGs, verified the original speaker notes, confirmed six 16:9 PDF pages, and inspected editable text and notes in PPTX. PowerPoint 16.0 exported all six slides at 1920×1080. The compared renders show slight font differences.
- Added measurable reflow and comparison capacities, explicit chart draft diagnostics, correct preflight findings, and Studio layout and brand fixes. An initial 378-case sweep found 70 unchanged choices and three word cloud geometry failures. See `harness/reviews/fpt-and-beautiful-ai.md`.
- Latest workspace build, typecheck, lint and five focused template regressions exited 0. The earlier workspace verification included a 180-second test-runner timeout and a stale compiled catalog during the visual suite. The manual edit journey passed in isolation and its test server startup, fetches and teardown now have explicit bounds.
- To verify the checkpoint with a clean repository, prepare `codex/fpt-parity-review` in the local ignored worktree and run `pnpm verify` there. The private fixture files stay local and ignored.
- The final catalog sweep exited 0 on 308 variant/locale pairs after adding a truncation check and correcting narrow diagram labels. Reviewed the nine-family Vietnamese contact sheet at `artifacts/less-is-more-fpt-reviewed/diagram-variant-contact-sheet.png`.

## 30 November 2026 · MCP snapshot and preview checkpoint

- Reproduced the locale error through the pinned MCP SDK client. A Vietnamese render and a source-locale render returned the same URI at the same revision. Added explicit locale frame handles, snapshot-consistent validation, and a bounded SVG draft preview through the existing typed command tool.
- The workspace build, typecheck and lint exited 0. `pnpm test:mcp` passed five tests, including historical validation, actual localized resource reads, and a draft SVG retrieved from the existing artifact resource. The dry run preserved the current revision and excluded private speaker cues. The manual edit journey also passed in isolation after adding bounded server startup and shutdown.
- The earlier isolated checkpoint reported 48/49 requirements. Its first cold build exceeded the aggregate runner's 180-second command limit, and its first manual-slice server startup exceeded the test's five-second bound. The next checkpoint keeps the verifier limit and checks the full suite again on the same isolated checkout.

## 30 November 2026 · Deep engine, diagram, anti-slop, agent, export, Studio & skill upgrade checkpoint

- Refined `minimal-swiss` (`#F7F6F3` editorial surfaces, `#D6D2C9` hairlines), `academic-professional` series palette, `mixHex`/`softTint` custom icon halos with contrast protection, `priority-focus` row spacing, `compare-neutral` equal top rules, and `manifesto` closing dashes.
- Overhauled vector diagrams (`gears`, `puzzle`, `cycle_diagram`, `step_circular`, `pyramid`, `funnel`, `target`, `connection_diagram`, `timeline`) with meshing cogwheels, cubic Bézier jigsaw tabs/sockets, tangent arrowheads, tonal shading, and leader lines; fixed PPTX trapezoid vector export and arrowhead rotation angles.
- Added anti-slop diagnostics (`EXCESSIVE_LETTER_SPACING`, dead-space `UNDERUSED_PANEL`, `BIASED_COMPARISON_ACCENT`), diversified `generateOffline` & `repairSlideOffline`, added Studio `/api/preview`, `/api/icons`, Live Layout Alternatives Preview, Brand Kit & Slide Master editor, and Lucide/badge/emphasis controls, and synchronized `slide-authoring` skill guides and `spec/capability-manifest.json`.
- Verified `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test`, `pnpm test:visual` (3/3), `pnpm test:templates` (12/12), `pnpm test:motion` (6/6), `pnpm test:mcp` (5/5), `pnpm eval` (8/8 + E2E), `pnpm test:export` (3/3), `pnpm test:e2e` (9/9), `pnpm test:i18n` (2/2 + 1/1), `pnpm test:a11y` (1/1), `pnpm test:presenter` (1/1), `pnpm test:security` (14/14), `pnpm polish:audit` (168/168), `node scripts/audit-layout-variants.mjs` (`{"cases":308,"unchanged":0,"failed":0,"boundaries":8}`), and `tests/unit/skill-contracts.test.mjs` (4/4).
- Visually inspected `artifacts/less-is-more-fpt-reviewed/slide-01..06.png`, `before-after.png`, and `diagram-variant-contact-sheet.png` after final edits (`review-fpt.mjs` exit 0, `validated: true, ready: true, warnings: 0`).

## 30 November 2026 · Beautiful.ai-reference skill optimization & deck-preflight enforcement

- Added `skills/slideforge/slide-authoring/slide-editing.md` (surgical context-first editing, locked element preservation, schema inspection without authoring computed caches, `preview_commands` draft checks, safe slide splitting/combining, recoverable `trash_slide`/`restore_slide`, and clearing `slidePlaceholder` drafts).
- Refined `SKILL.md` (Quick Task Routing), `presentation-planning.md` (`slidePlaceholder` deck skeleton, ~1/3 body template proportion cap, 6–12 slide pacing, unique non-logo photography, backup-first deck adaptation), `design-principles.md` (1–2 accents per slide, shorten-before-squeezing, styling consistency), `layout-selection.md` (12-col/30% narrative tray ratio, full-width escape for wide tables, composition variation on template reuse), `component-catalog.md` (90-template family inventory + source-only rule), `visual-quality.md` (7-point render checklist + bounded max 3 repair iterations + static-render-vs-motion caveat), `export-fidelity.md` (PPTX motion verification caveat), `anti-patterns.md`, and sub-skills `skills/slideforge/{deck-planning,slide-design,repair-slide,visual-review,deck-audit,motion-design}/SKILL.md`; mirrored `slide-authoring` identically to `.agents/skills/slide-authoring/` and updated MCP `resources.ts` / `tools-read.ts` (`17` skill guides in `spec/capability-manifest.json`).
- Enforced three deck-level preflight checks in `packages/quality/src/audit.ts` (`UNRESOLVED_PLACEHOLDER_SLIDE`, `DOMINANT_TEMPLATE_OVERUSE` >1/3 same `template:layout` on >=6-slide decks, `DUPLICATE_NON_LOGO_IMAGE` excluding brand logos) and added unit tests in `tests/unit/templates.test.mjs` and `tests/unit/skill-contracts.test.mjs`.
- Verified `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` (1/1), targeted `node --test` across `skill-contracts`, `templates`, `mcp/protocol`, and `eval/offline-agent` (30/30), `node scripts/preflight.mjs` (PASS), `node scripts/audit-kit.mjs` (PASS), `pnpm polish:audit` (168/168), `node scripts/audit-layout-variants.mjs` (`{"cases":308,"unchanged":0,"failed":0,"boundaries":8}`), and `node artifacts/review-fpt.mjs` (`validated: true, ready: true, warnings: 0`).

## 30 November 2026 · Worktree consolidation, independent review fixes & clean release checkpoint

- Removed extra worktrees (`artifacts/checkouts/linux`, `artifacts/checkouts/manual`, `artifacts/worktrees/fpt-parity-review`), pruned worktree refs, merged `codex/fpt-parity-review` into `main` (`-s ours`, commit `9c6869f`), and deleted the merged branch so only the single clean `Z:/SlideForge` `[main]` worktree remains.
- Gitignored user-placed local reference archive `fixtures/public/beautiful-ai-agent-reference*` while keeping files intact on disk.
- Independent skeptical review across `89ef1e0..HEAD` flagged 0 P0 findings and 4 P1 findings; resolved all four:
  1. `packages/visuals/src/diagrams.ts`: expanded `cycle_diagram`/`step_circular` arc `bounds` across elliptical quadrant extrema so PPTX SVG exports never clip curved arc segments.
  2. `packages/exporter/src/pptx.ts`: emitted `opacity` and `stroke-dasharray` in `vectorMarkSvg` so `chart_area` polygons preserve translucent fills in PPTX SVG clusters.
  3. `packages/service/src/index.ts`: passed `resolveSlideTheme(deck.theme).displayFont`, `deck.sourceLocale`, `deck.theme`, and `this.slideContext(deck, slide)` into `validateBatchEdits` and `checkDraftSlide` layout checks.
  4. `harness/state.json` & `.gitignore`: refreshed stale `lastVerifiedCommit`/`nextAction` and committed `.gitignore` cleanly.
  - Also resolved P2 dynamic pill width sizing for `before-after` and `compare-neutral` badges and fixed `t.name`/`t.label` property reads in `scripts/generate-capability-manifest.mjs`.
- Next: run targeted build/tests and clean-checkout `pnpm release:verify` on the consolidated commit.

## 30 November 2026 · Studio viewport and focus benchmark

- Baseline `2ca2096` cropped 106 px from the slide at 1920×720. The targeted viewport regression reproduced the issue with exit 1. The updated layout fits all six sampled viewport/appearance combinations with zero page overflow.
- Added system appearance tokens and keyboard-operated focus mode. The 1280×720 preview expands from 668 to 1060 px while preserving unsaved inspector edits.
- Build, lint and typecheck exited 0. The accessibility browser suite passed 2/2. See [measurements, screenshot hashes and rubric](reviews/studio-focus-benchmark.md).
- Clean `pnpm release:verify` exited 0 at `98eda3183e4de0f9fb840f38bcb929f5a3d2a2a5` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0. The 30-sample engine benchmark recorded compile p50/p95 3.81/7.27 ms and render plus capture p50/p95 66.95/71.50 ms.

## 30 November 2026 · Insert local images in Studio

- Added bounded local image ingest and revision-checked insertion through the existing asset service and element command. Restored the image after reload, then verified undo, redo and localized labels in Chromium.
- The targeted Playwright test reproduced the absent picker before implementation and passed after the change. Build, lint, typecheck and architecture checks passed. See the [image flow and screenshot](reviews/studio-focus-benchmark.md).
- Clean `pnpm release:verify` exited 0 at `ed737e1be198309baedc9575bc750ff15c45f140` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 30 November 2026 · Image editing and selected-slide preview

- Crop, reset, replacement and alt text use existing revision-checked commands. Studio browser coverage exercised keyboard focus, validation, undo, redo and reload. The SDK confirmed semantic updates and typed rejection of invalid crop and missing assets.
- SVG alt markup and PPTX editable crop/alt attributes passed format assertions. The selected-slide preview benchmark renders the same target output in 18.87 ms p95 versus 285.20 ms p95 for the full 24-slide render projection. See the [image editing review](reviews/studio-image-editing.md).
- Clean `pnpm release:verify` exited 0 at `bf3fed18ea31add22ea3fa2a2806bdaf299c14c1` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 30 November 2026 · Copy slides between presentations

- Added the Studio destination picker for selections of up to 50 slides, with keyboard focus restoration, explicit destination styling, and stale revision recovery. Browser evidence confirmed undo, alt text and embedded image media in PPTX. SDK coverage confirmed preview identity, stale source rejection, idempotency and a native backup restored into a new database.
- The targeted browser test passed 1/1, the SDK suite passed 5/5, and build, lint and typecheck exited 0. See [screenshots, rating and source research](reviews/studio-cross-deck-copy.md).
- Clean `pnpm release:verify` exited 0 at `3a9b7417a4e46b1925974ea65548880c08c8f3b2` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 30 November 2026 · Chart data import and exact editable export

- Added local CSV/TSV file and paste staging, with bilingual row validation and the existing dataset save path. A six-row chart remained intact through layout previews, split-left application and reload.
- Fixed zero-valued cells in the editable PPTX workbook and aligned native column orientation with the selected chart template. Browser and export checks passed. See the [chart review and task benchmark](reviews/studio-chart-import.md).
- Clean `pnpm release:verify` exited 0 at `804208d559c61522008d1ccefaf6b9d3e788629d` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 30 November 2026 · Named chart series and dense grouping

- Studio imports and edits named series using the canonical visual data command. Browser assertions verified the saved values, missing cells, and column workbook. In the 12×5 split-left scene, overlapping adjacent bars decreased from 10 to 0.
- The isolated PowerPoint 16.0 smoke opened the grouped column example and reported one editable chart. The inspected render, screenshot hashes and scope rating are in the [named chart series review](reviews/studio-chart-series.md).
- Clean `pnpm release:verify` exited 0 at `e15c663a5e359880d56ac8762dca72342ab8e6f4` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 30 November 2026 · Studio linked KPI authoring

- Added chart-based cell links and typed aggregates through the Studio inspector and MCP. Browser verified numeric recomputation, undo, missing values, removal and saved PPTX KPI text. The SDK compared the executed actions against all 69 registered operations. See the [KPI review, screenshots and benchmark](reviews/studio-linked-kpi.md).
- Clean `pnpm release:verify` exited 0 at `746a98cf5b095176eaa12da405b50e9b867ecf47` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 1 December 2026 · Linked Studio tables and native PPTX export

- Added manual editing and chart-linked tables through the shared `updateTable` command. Targeted browser, scene and MCP checks passed. PowerPoint 16.0 opened the browser fixture and reported one editable table. See the [review and benchmark](reviews/studio-linked-table.md).
- Clean `pnpm release:verify` exited 0 at `92e1692fa095dbfd70790488a84656d69c3962c1` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 1 December 2026 · Editable PowerPoint trend charts

- Exported an editable native line chart and an editable native area chart. Slide objects preserve authored annotations and unsupported area configurations. The [PowerPoint trend chart review](reviews/pptx-trend-charts.md) records four fixture outcomes and the two visually inspected Office renders.
- Clean `pnpm release:verify` exited 0 at `340a274a5200f12cdedb01e07df9e2f6164249a5` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## 1 December 2026 · Chart and flowchart design refresh

- Adopted D3 Scale and Dagre for axes and flowchart layout. The [visual review](reviews/chart-flowchart-refresh.md) records the before and after benchmark, gallery, and PowerPoint 16.0 comparison.
- Clean `pnpm release:verify` exited 0 at `5ff47b7442b818189d22513170d3d9971c9a6b67` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## Dense chart and flowchart legibility

- Added a twelve-color palette to Studio and native charts, matching line patterns in Studio, and wrapping inside connector lanes. See the [dense chart and flowchart review](reviews/dense-chart-flowchart.md) for visual and benchmark evidence.
- Clean `pnpm release:verify` exited 0 at `7046606a25117091979e84a2577494c3afe60909` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## Native line patterns and editorial benchmark

- Verified twelve native line patterns in the editable chart and resolved the repeated editorial image. The [visual comparison and benchmark](reviews/native-series-and-editorial.md) record the viewer result and ten-deck score.
- Clean `pnpm release:verify` exited 0 at `b4da0a19c2c13969af2b20052c467af997af3b50` with 49 pass, 0 fail and 0 pending. The evidence checker exited 0.

## Dense flowchart feedback routes

- Assigned separate horizontal lanes to intersecting connector spans and preserved dashed native line shapes in PowerPoint. The [feedback routing review](reviews/flowchart-feedback-routing.md) records the measured overlap and viewer check.

## 2 December 2026 · Recurring report refresh

- One deck-scoped CSV updates the demo chart, KPI and table. The Studio and MCP share the dry-run and revision transaction. A typed period comparison flags the legacy headline until the author reviews it.
- The [recurring report review](reviews/report-period-refresh.md) records targeted browser, service and PowerPoint checks. The participant pilot is pending.
- The Windows launch and Office rehearsal used the synthetic data. Studio E2E passed 15/15 after declaring the existing CSP script policy explicitly and generating fixtures ahead of the workers.
- Report preview now includes existing KPIs, linked tables and supported charts driven by the same changed rows. The review records the reproduced omission, named KPI values in Studio, and preservation of the saved data after closing preview.
- The preview service reuses one compiled scene for SVG and quality checks. The [PER-01 review](reviews/preview-single-scene.md) records the local 24-slide benchmark and the comparison with the saved deck's hashes and diagnostics.
- Added a native PowerPoint exit fade and a Windows playback smoke. The [MOT-06 review](reviews/powerpoint-native-fade.md) records the OOXML regression, recognized Office effects and slideshow click sequence for entry and exit.

## Studio UI/UX overhaul, benchmark, and accessibility polish

- Upgraded Library (search, count badge, A–Z sort, card-styled outline/import/trash panels), Editor (single-row `360px` inspector nav with active section state and semantic `data-inspector-section` anchors, `scroll-padding-top`, framed `Chart data` card, sticky dirty save bar, canvas stage bar with `Alt+←/→`, global `Ctrl+Z`/`Ctrl+Shift+Z`/`Escape`), Command Palette (focus trap, imperative focus + restoration on close, shortcut footer), and Presenter (`←/→`, `B`/`W` screen toggles, `End of presentation` placeholder, boxed speaker notes).
- Added Chromium unsafe-port avoidance in `tests/e2e/studio-launch.mjs` and WCAG 2.2 AA `target-size` (`>= 28px` nav pills, `>= 26px` summary targets).
- `node scripts/preflight.mjs`, `node scripts/audit-kit.mjs`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test`, `pnpm test:e2e` (14/14), `pnpm test:a11y` (2/2), `pnpm test:presenter` (1/1), `pnpm test:i18n` (2/2 + 1/1), and `pnpm test:mcp` (5/5) all exited 0. See [the UI/UX overhaul review and benchmark](reviews/ui-ux-overhaul-benchmark.md) for measurements, rubric rating (81 -> 94/100), and screenshot hashes.

## 2 December 2026 · Codex MCP delivery

- Direct Codex MCP calls returned five inline Vietnamese PNG previews and three local export files. The files remained readable after the stdio process exited. `pnpm test:mcp` passed 6/6, including HTTP delivery without local filesystem output. See the [review and artifact hashes](reviews/codex-mcp-delivery.md).

## 3 December 2026 · Visual review of the Codex sample

- Re-authored and rendered the five-slide Vietnamese sample via MCP. PowerPoint exposed a chevron legibility problem, resolved in the sample by switching to step boxes and inspecting the next export. Added per-slide and target-viewer review to both copies of the authoring guide. See the [slide review](reviews/codex-slide-visual-review.md).
## 3 December 2026 · Intent-driven design baseline

PowerPoint rendered 350 slides from 83 distinct local decks. Independent review covered 14 source/Office pairs and the controlled chevron repair. See harness/reviews/intent-design-baseline.md for evidence, unresolved defects and restart instructions.

## 3 December 2026 · Worktree cleanup and verified pre-evolution baseline

- Removed leftover `Z:/SlideForge-verify-038bea0` worktree and `scripts/__pycache__`; added `__pycache__/` to `.gitignore`.
- Verified `node scripts/preflight.mjs`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), targeted export/skill/import suite (`office-fonts`, `chevron-geometry`, `formats`, `skill-contracts`, `pptx-import`: 16/16), and `pnpm test:mcp` (6/6) all exited 0 before committing the accumulated baseline (office font embedding, MCP delivery, PPTX reverse/copywriting skills, and design-audit reviews).

## 3 December 2026 · Phase 1 root-cause typography, layout, and PowerPoint parity fixes

- Reproduced canonical vs PowerPoint 16.0 COM renders and `office-metrics.json` across 6 decks into `artifacts/intent-design-phase1/before/`, then fixed:
  - Baseline-anchored `valign: 'top'` text placement (`packages/exporter/src/pptx.ts`), eliminating the `+10 px` Lora serif cover drift (`dy_top: 0 px, dy_bot: 0 px`) and centering `"A"`/`"B"` badges.
  - Table font/size parity (`SlideForge Sans` `13 pt`/`12 pt` via `TableGrid.headerSize`/`bodySize` in `packages/scene`, `packages/visuals/src/tables.ts`, `packages/exporter/src/pptx.ts`), and `opacity` preservation on `line` / 3–4-point `polygon` marks.
  - `user_testimonial` quote deduplication and side-visual `standard` split composition (`packages/layout/src/index.ts`), plus proportional `step_chevrons` sizing and notch clearance (`packages/visuals/src/diagrams.ts`).
- Added regression tests (`tests/export/phase1-fidelity.test.mjs`, `tests/unit/text-layout.test.mjs`), re-rendered `artifacts/intent-design-phase1/after/` with PowerPoint 16.0 COM, and completed an independent fresh-context visual critique in `harness/reviews/intent-design-phase1-fixes.md`.
- Verified `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture`, `pnpm test`, `pnpm test:visual`, and `pnpm test:export` all exited 0.

## 3 December 2026 · Phase 2 benchmark corpus & Phase 3A color intelligence and composition primitives

- Added `scripts/benchmark-corpus.mjs` (6-genre calibrated corpus with custom geometric SVG visuals and PowerPoint 16.0 COM comparison sheets) and captured `artifacts/intent-design-corpus/baseline/` and `phase3a/`.
- Added `artDirectionSchema` (`packages/contracts`), `deriveTonalRamp` / `seriesRoleColor` / `artDirectionForGenre` (`packages/design-tokens/src/color-intelligence.ts`), `compileHeroSingleKpi` (`packages/visuals/src/kpi.ts`), and upgraded `research-method`, `user_testimonial`, `code`, `citation-list`, `compileChevrons`, `compare-clean`, and `compileLineOrArea`.
- Re-tested and re-rendered `phase3a` after fixing independent fresh-context critique findings (`keynote-launch-vi` Slide 2 Step 4 tonal contrast polarity flip, Slide 3 hero KPI emphasis, and `scientific-research-vi` Slide 2 3-column track alignment).
- Verified `pnpm build`, `pnpm test` (76/76), `node scripts/benchmark-corpus.mjs --tag=phase3a --ppt` (all 6 decks `OK|16.0`), and `node scripts/audit-layout-variants.mjs` (`308` cases, `0` failed). See [Phase 3A review](reviews/intent-design-phase3a.md).

## 3 December 2026 · Phase 3B art-direction pipeline, choreography, render selection, and chart fidelity

- Switched waterfall change bars (`packages/visuals/src/charts.ts`) to semantic `theme.positive`/`theme.negative` roles and upgraded native PPTX chart emission (`packages/exporter/src/pptx.ts`) to use `legendPos: 't'` while preserving the outer chart card frame and top-right source attribution label.
- Added scene intrinsic image dimensions (`packages/scene`, `packages/service/src/compile.ts`), `measureSceneGeometry` + `BOTTOM_VOID_IMBALANCE` / `IMAGE_ASPECT_MISMATCH` calibrated warnings (`packages/quality`), and `Studio.resolveArtDirection` / `Studio.evaluateDraftSlide` (`packages/service`).
- Wired `planArtDirection`, genre-paced choreography transitions, visual-rhythm diversity scoring, and multi-candidate render-based selection into `generateOffline` and `repairSlideOffline` (`packages/agent`) alongside brief-thinking integration (`packages/agent/src/thinking.ts`).
- Verified `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1), `pnpm test` (77/77), `offline-agent.test.mjs` (10/10), `pnpm test:visual`, `pnpm test:export` (13/13 + 5/5 Playwright), `node scripts/benchmark-corpus.mjs --tag=phase3b --ppt` (6/6 `OK|16.0`), `node scripts/audit-layout-variants.mjs` (308/308 pass), and independent fresh-context visual review in [Phase 3B review](reviews/intent-design-phase3b.md).

## 3 December 2026 · Phase 4 skill synchronization and clean release verification

- Updated `skills/slideforge/{slide-authoring,slide-copywriting,deck-planning,slide-design,visual-review,repair-slide,deck-audit,motion-design}` and `.agents/skills/{slide-authoring,slide-copywriting,smart-layout,export-fidelity,data-visualization,motion-engineering}` with `artDirection` workflows, tonal color intelligence (`deriveTonalRamp`, `seriesRoleColor`, semantic waterfall roles), content-hugged/asymmetric composition primitives, render-based candidate evaluation (`evaluateDraftSlide`), genre-paced choreography transitions, `BOTTOM_VOID_IMBALANCE`/`IMAGE_ASPECT_MISMATCH` diagnostics, and full-res Canonical-vs-PowerPoint inspection rules.
- Verified `node --test tests/unit/skill-contracts.test.mjs` (4/4 pass), `node scripts/audit-kit.mjs` (PASS), and all 23 verification checks inside `pnpm verify` (`preflight`, `audit-kit`, `build`, `lint`, `typecheck`, `test`, `test:architecture`, `test:storage`, `test:import`, `test:visual`, `test:motion`, `test:e2e`, `test:presenter`, `test:a11y`, `test:i18n`, `test:mcp`, `eval`, `test:export`, `test:raw-visual`, `test:security`, `bench`, `test:release-hygiene`, `test:release-audit`) exited 0 before clean-commit `pnpm release:verify`.

## 3 December 2026 · DES-01 visible scene geometry

- Reproduced a false density score for off-slide and narrow edge marks. The shared quality evaluator now intersects bounds with the slide and uses half-open grid ranges.
- Verified build, text/layout tests (56/56), visual suite (17 template tests and 3 browser tests, alongside text/layout tests), and 308 layout variants. Inspected the Vietnamese catalog. Reviewed the diff in a separate implementation and review pass.
- Restart release validation with `pnpm release:verify` from the clean checkpoint.

## 3 December 2026 · Chart legend hierarchy

- Reproduced a redundant single-series key and an ignored explicit column visibility setting. Column and trend charts now use series count for the default and honor explicit visibility. Column plots gain 36 scene units above the data region when the legend is hidden.
- Build, targeted scene and PPTX tests (54/54), lint, dependency check, layout variant audit (308/308) and browser visual suite (3/3) exited 0. Inspected the English contact sheet for chart hierarchy and spacing. Reviewed the code diff in a separate pass.

## 3 December 2026 · Statement eyebrows

- DES-01 statement variants measure uppercase Vietnamese and English with the eyebrow size, line height, and weight tokens. A bounded text measure and the last eyebrow baseline determine the headline placement for wrapped labels. Existing short labels keep their headline position.
- Build, lint, architecture, `pnpm test:visual` (58 layout/token, 17 template, and 3 browser tests), and 308 variant cases passed. The six-deck `eyebrow-refinement` corpus rendered in PowerPoint 16.0. Inspected the English editorial comparison and Vietnamese keynote slide 4 at full resolution. The scientific corpus recorded one advisory. A separate self-review covered the diff and artifacts.

## 3 December 2026 · Numeric table alignment

- DES-01 and EXP-02 now share the inferred alignment for typed numeric columns through TableGrid. Explicit alignment takes precedence, mixed columns default to left, and zero counts as a value while missing cells do not determine the column type.
- Build, lint, targeted checks (56/56), PPTX property recheck (4/4), `pnpm test:visual` (59 layout/token, 17 template, 3 browser), and the 308-case variant audit passed. Reviewed the diff separately and inspected the full-size Vietnamese table in the PowerPoint render of `scientific-research-vi`, slide 4.

## 3 December 2026 · Reference slide balance

- DES-01 benchmark summaries now report warning/error codes with slide numbers and titles. The baseline surfaced one `BOTTOM_VOID_IMBALANCE` on the scientific reference slide (46% bottom void, 17% coverage). Reference lists now center their content panel in the available slot. The sparse negative test still exercises the unchanged warning rule.
- Build, lint, 308 variants, and the six-deck `reference-balance` PowerPoint 16.0 render passed. All six decks reported zero warnings. Inspected the Vietnamese PowerPoint reference slide at full resolution and reviewed the diff separately.

## 3 December 2026 · Grounded offline chart headlines

- A categorical survey brief reproduced a misleading line chart and a claim of growth between equal endpoints. Brief generation now reserves line candidates for recognized period labels, uses comparison charts for other labels, and identifies a unique category leader when its label is concise. Headlines format values for the output locale. Speaker notes retain category labels and values, and the chart no longer claims independent verification.
- Build, lint, and 16 offline/brief evaluations passed, including the locked acceptance fixtures. Verified generated PNG and PPTX exports with Vietnamese place names and visually reviewed the exported PNG. Added the existing brief evaluation suite to `pnpm eval`.

## 3 December 2026 · Published deck comparison and qualitative alternatives

- Rendered and inspected selected original Apple and Microsoft slides. Compared palette, hierarchy, spacing, information order, and data encoding against SlideForge outputs. See [published deck comparison](reviews/published-deck-comparison.md).
- Offline comparisons preserve the alternatives without placeholder benefits. Without a named pair, the planner uses a statement. Build, lint, and `pnpm eval` (17 Node evaluations and 1 browser test) passed.

## 3 December 2026 · Title-only manifesto

- DES-01 and EXP-02 use measured headline bounds to balance unsupported-by-body statements vertically in manifesto layout. The shared scene omits the accent rule for title-only slides. Reviewed the diff separately and inspected the Vietnamese canonical PNG and PowerPoint 16.0 render at 1920 × 1080.
- Build, lint, architecture, 308 layout variants, and `pnpm test:visual` (61 layout/token, 17 template, 3 browser) passed.

## 3 December 2026 · KPI target context

- DES-01 and EXP-02 preserve authored target names and status across KPI layouts, and narrow single-metric slots use the existing measured grid when details are present. Target names and deltas are joined without dangling separators. Visually checked the Vietnamese sample in PowerPoint 16.0 after a separate code review.
- Build, lint, 308 layout variants, visual suite (62 layout/token, 17 template, 3 browser), and the final targeted layout and PPTX suite (59 tests) passed. A direct narrow-slot regression also passed.

## 3 December 2026 · Financial benchmark reading order

- The synthetic portfolio's 79% is 190 divided by 240, rounded, and describes spending. The table supplies the 50 thousand USD balance. The summary now states the outcome, highlights the balance as the lead value, and distinguishes the separate partner-funded waterfall. Source figures and waterfall movements are preserved.
- The six-deck `finance-context` benchmark rendered in PowerPoint 16.0 with zero blockers or warnings. `run-benchmarks.mjs` rendered ten decks with validation and preflight passing. Lint passed. Reviewed the diff separately and visually inspected the PowerPoint summary and financial deck contact sheet.

## 3 December 2026 · Dense table row spacing

- DES-01 and EXP-02 allocate a minimum height from wrapped cell text and reduce discretionary padding before limiting visible rows. The row count stays visible in the footer, and the original table data stays in the deck. A narrow Vietnamese regression checks row borders and the visible-count disclosure.
- Build, lint, 308 variant cases, visual suite (63 layout/token, 17 template, 3 browser), and export suite (13 Node, 5 browser) passed. Inspected the six-column Vietnamese sample in PNG and PowerPoint 16.0. Reviewed the code diff separately.

## 3 December 2026 · Organization chart depth and label spacing

- DES-01 organization charts now use reporting tiers, correctly connect grandchildren, and wrap measured labels across two lines. A Vietnamese regression exercises six nodes and checks the actual connector endpoints. Legacy unlabeled hierarchies retain the first node as the parent when no parent links are supplied.
- Build, lint, 308 layout variants, and visual suite (64 layout/token, 17 template, 3 browser) passed. Inspected the exported sample in PowerPoint 16.0 and reviewed the diff separately. Native same-content SmartArt comparison was unavailable because COM returned no layouts.

## 3 December 2026 · Custom background contrast

- DES-01 and EXP-02 resolve color roles for custom background polarity while retaining the requested theme's type, layout and cover choices. A dark PowerPoint render revealed black editable data labels. The exporter now styles value labels with the same ink role as the theme.
- Build, lint, visual (65 layout/token, 17 template, 3 browser), export (13 Node, 5 browser), 308 variants and 160 theme/locale checks passed. Reviewed the diff separately and inspected the same Vietnamese data in light and dark PowerPoint 16.0 exports.

## 3 December 2026 · Clean design release checkpoint

- `pnpm release:verify` exited 0 on `892f3ad606b9ca3c63b3c777efb559c846f86758`, clean at start and finish. All 49 mandatory requirements passed and the verifier's evidence checker exited 0. The final report is `artifacts/verification/EVAL_REPORT.json`.
- Inspected the presenter host/audience screenshots and a fresh Vietnamese export. Added a same-content, directly authored PowerPoint shape control to the design review, checking all six values in the exported OOXML. Native chart insertion through COM was unavailable. The documentation checkpoint records the verified product commit separately.

## 3 December 2026 · Full template catalog review

- DES-01 quality coverage now includes all 90 templates in both locales and all six themes. Chromium generated and decoded 180 default slide renders in ten review sheets. Reviewed the EN and VI sheets and documented remaining spacing, overlap in template purpose, and empty-media coverage in [the catalog review](reviews/template-catalog-coverage.md).
- Reproduced the implicit Gantt 100-to-16 tick conversion and removed it. The 16-week sample now uses week values with equivalent proportions and localized labels. Added data to the standard preview, matching its stated chart purpose.
- Build, lint, 308 variants, 160 theme audit cases and visual suite (66 layout/token tests, 17 template tests, five browser tests) passed. Reviewed the diff separately.

## 4 December 2026 · MCP line chart and linked KPI composition

- Added KPI-led and final-point-annotated line charts, matched color roles and a before-save PNG preview on the existing MCP command. Inspected Vietnamese light and English dark previews, and re-exported the Vietnamese sample with PowerPoint 16.0 after fixing double wrapping. See the [chart and KPI composition review](reviews/chart-kpi-composition.md) for hashes and remaining limits.
- Local checkpoint on a working tree with existing changes. Build, lint, preflight and audit-kit passed. Final retests passed 101 unit and integration tests, 8 MCP protocol tests, 16 Studio browser tests, 17 security-suite tests, and a separate 31-test run covering architecture, skill contracts, motion, MCP, and office export. The package test opens exported PPTX and checks measured wrapping, unit and source text, and the editable shape fallback.
- The initial full verifier returned exit 1 and did not mark clean release evidence. The failed build, unit, motion, Studio E2E and security checks passed in later runs. No clean release checkpoint was attempted on top of the existing working changes. To reproduce the slice, run `pnpm build` and then `node --test --test-name-pattern='MCP compares KPI-led' tests/mcp/protocol.test.mjs`.

## 4 December 2026 · Cinematic motion foundations

- Fixed invalid click-stage choreography, reduced-motion activation and the opacity dip in full-page blends. The MCP server TypeScript build, 9-test motion suite and two-window presenter E2E passed. Chromium frame samples and the remaining shared-element work are recorded in the [cinematic transition review](reviews/cinematic-transitions.md).

## 4 December 2026 · Shared-element playback in Presenter and HTML

- Explicitly shared scene primitives now move across pages, with resize and solid-fill interpolation for plain shapes. Unmatched content fades through and Reduce Motion shows the incoming slide. See the [shared-element transition review](reviews/shared-element-transitions.md).
- Build, lint, dependency audit, export suite and two-window Presenter E2E passed. The focused export test also passed after the final accessibility and rewind changes. All 9 MCP protocol tests passed after the cinematic test fixture closed its stdio child before removing the database, correcting the Windows WAL cleanup failure.
- Reproduce the slice with `pnpm build` and `node --test --test-name-pattern='explicit shared shapes' tests/export/formats.test.mjs`. Keep multi-mark visual matches, active build compatibility and independent PowerPoint playback review open.

## 4 December 2026 · MCP-authored KPI transition and PowerPoint playback

- Linked KPI text now persists from a single-metric introduction to a chart endpoint. The same dataset value and unit can move as one editable object, while unequal display values fall back to a crossfade. The [MCP cinematic story review](reviews/mcp-kpi-cinematic-story.md) records the synthetic Vietnamese slides, the browser midpoint, and the PowerPoint 16.0 video.
- Build, lint, architecture, 9 MCP tests, 10 motion tests, 16 Node export tests and 5 export browser tests passed. This was a working-tree verification. Reproduce the focused check with `pnpm build` and `node --test --test-name-pattern='MCP compares KPI-led' tests/mcp/protocol.test.mjs`.

## 4 December 2026 · Editorial photo reframing and native cover crop

- MCP authored a Vietnamese Apollo 17 photo pair. Shared photo reframing in the player preserves source proportions, screen layering and attribution. Corrected editable PowerPoint cover sizing after an Office playback revealed that a full-width source was being stretched. Verified the native midpoint after repair with real PowerPoint 16.0 video and saved the comparison in the [editorial photo review](reviews/mcp-editorial-photo-story.md).
- Build, lint, architecture, 10 MCP tests, visual suite, 16 Node export tests, 5 export browser tests and the two-window Presenter check passed. This was a working-tree verification. Run `pnpm build` and `node --test --test-name-pattern='MCP photo cover' tests/mcp/protocol.test.mjs` to reproduce the focused path.

## 4 December 2026 · Illustration authoring guidance

- Added an Illustrated Explainer style-selection rule and an SVG/media/motion workflow to both slide-authoring mirrors. The guide keeps editable text separate, distinguishes an imported SVG asset from independently editable scene parts, and requires explicit PowerPoint fidelity evidence before claiming native animation. No engine/template implementation was needed for the illustrated reference direction.
- `node scripts/audit-kit.mjs` PASS (starter contracts only); `node scripts/preflight.mjs` PASS (starter-kit preflight only); `pnpm test:architecture` PASS (1/1). No rendered-slide or product-level export check was run for this documentation-only slice.

## 4 December 2026 · Preview command reliability

- The failed draft preview was caused by an authoring payload using `templateId` on `switchTemplate`; the canonical strict command requires `template: { id }`, with `setSlideLayout` as a separate operation. A valid canonical preview succeeded immediately, so no renderer/service defect was reproduced. MCP tool guidance and mirrored slide-editing instructions now show the canonical shape and prescribe schema-vs-render diagnosis before retries.
- Added a protocol regression proving `preview_commands` can render a template switch to PNG while leaving the saved revision unchanged. `pnpm build` PASS; `pnpm test:mcp` PASS (11/11); skill contracts PASS (5/5); `pnpm test:architecture` PASS (1/1); `pnpm lint` PASS; preflight PASS; audit-kit PASS. Final Vietnamese deck revision 5 validates with zero diagnostics and its exported PNG was visually inspected.
- This is a focused working-tree verification, not a full release checkpoint. Review record: [preview-command reliability](reviews/preview-command-reliability.md).
