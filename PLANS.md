# Living execution plan — G0–G9

> **Status**: G0–G9 are **verified complete** (`harness/state.json`). Retained as the historical gate specification and checkpoint log.

The initial manual path now runs in a real browser with SQLite persistence and a single SVG scene path. See `harness/tasks/manual-slice.md` and `harness/reviews/manual-slice.md` for the exact scope and remaining validation.

Storage recovery now exercises version migration, revision guard, persistent undo/redo and restore, and validated snapshots to a new file. Next is safe native and RAW archive intake.

Bounded ZIP intake, native roundtrip, ordered RAW reconstruction and private thumbnail comparison have Windows evidence. Remaining import gaps are in `harness/reviews/raw-import.md`. Start measured type and geometry while closing those gaps.

Smart text now uses local licensed Inter metrics, wrap/reflow, safe edge and text collision checks. Start the deterministic motion kernel and expand shared scene and layout fixtures.

The motion kernel now evaluates explicit frame times and renders persisted effects through the Studio scrubber. See `harness/reviews/motion-slice.md` for tested and remaining coverage.

Windows has partial real evidence for first-wave templates, 200-slide navigation, revision-pinned two-window presentation and official SDK MCP transports. See `harness/reviews/editor-presenter-mcp.md`. Next extend VI/EN editing, the deterministic agent and additional exports while retaining unclosed gates.

The Windows bilingual, outline generation and export/import journeys now run. See `harness/reviews/localization-agent-exports.md`.

**Phase 1 (G2/G3) complete**: All 73 reference templates + 11 academic extensions, `packages/visuals`, `packages/quality` diagnostics, and all 50 motion presets are implemented, tested across EN/VI (`pnpm test:visual`, `pnpm test:motion`, `pnpm test:architecture`), and visually inspected. See `harness/reviews/catalog-visuals-motion.md`.

**Phase 2 (G5/G6) complete**: All 67 operations in `spec/action-parity.json`, all 49 tools + 6 resource templates + 5 prompts in `spec/mcp-tools.json`, `repairSlideOffline`, and 32-scenario agent eval (20/20 routine, 12/12 adversarial, 0 unauthorized) passed (`pnpm test:mcp`, `pnpm eval`). See `harness/reviews/mcp-parity-agent.md`.

**Phase 3 (G0/G1/G4/G7/G8/G9) complete**: Added PPTX `<p:timing>` sequence, verified all Studio E2E/presenter/i18n/a11y/security/bench/demo suites, inspected EN/VI Studio screenshots, recorded full audit in `harness/reviews/final-release-audit.md`, and verified clean-checkout `pnpm verify` + `pnpm release:verify`.

Do not stop at scaffold. Each gate consists of small vertical slices, with explicit requirement IDs from `spec/requirements.json`, assertions, actual executed commands, evidence, review and checkpoint. Read domain specs only as needed. Use `prompts/SLICE.md` and `prompts/REVIEW.md`. Update this living plan with actual progress, discovery, decisions and outcomes; preserve required scope. A gate is verified only when requirements assigned to it have fresh passing evidence, no unresolved mandatory blocker. Later integration rechecks earlier gates. Independent gates may advance while a real blocker remains, but do not mark blocked gates complete. No change to thresholds without explicit evidence/ADR; no quiet downgrade.

| Gate | Sequence and deliverables | Exit verification |
|---|---|---|
| G0 Harness | preflight, inspect environment, git/private ignore, official package spikes, strict TS pnpm monorepo, lint/format/dependency rules, CI, doctor, license/threat model, scripts/evidence registry | clean install, build small real vertical slice, real CI scripts, architecture boundary checks, preflight verified, baseline raw inventory; no private commits |
| G1 Model/storage | schema/migrations, IDs, sources/data/locale/motion model, immutable revisions, SQLite, CAS/idempotency, safe assets and import native + all 3 raw fixtures, backup | roundtrip, hostile inputs, revision conflict, crash/restart, all 18 slides import/notes/report, native data preserved; no claim exact vendor layout |
| G2 Engine | font metrics VI, design tokens, template registry and pure constraints, scene graph/hit tests, SVG/HTML render, first-wave title/list/card/icon/chevron/dashboard, pure motion evaluator and transition resolver | real images at 1080p, deterministic scene hash, text/overlap validation, motion sample frames, semantic coverage |
| G3 Visuals/catalog | chart/diagram/table compiler, 73 reference entries + academic/extensions, charts/visualizers, media/crop, visual fixtures, all motion presets, timeline/graph validators | gallery previews for all actual variants, boundary fixtures, data semantics, motion contact sheets, no unsupported mandatory catalog role |
| G4 Studio | workspace, responsive editor, classic/smart, typed commands, timeline, VI/EN UI/content translation/manual and fixture adapter, chart/diagram/notes/source editor, player, keyboard, persistence | actual Playwright journeys, timeline edits and click build, localized screenshots, a11y, reduced motion, no fake controls |
| G5 MCP | official server/client stdio/HTTP, typed tools/resources/prompts, host config and optional App, security/negotiation/jobs | actual SDK handshake and read/write/render/export/motion/translation calls, conflicts/cancel/idempotency/origin tests, host extension fallback |
| G6 Agent | structured provider, placeholder/outline/plan, template/asset choice, validate/render/critic/repair/commit, traces, retries/decision metric, original skills | 6/12/20-slide jobs, >=30 eval scenarios, failure injection, review and recovery; optional real provider separate |
| G7 Exports | native/PDF/PNG/SVG, editable PPTX with basic timing/transition, fidelity report, full offline HTML motion, locale exports; optional encoder | inspect OOXML shapes/chart workbook/notes/timing/targets, PDF/page/SVG/PNG, native roundtrip, offline frame/stage parity, viewer unverified if absent |
| G8 Hardening | security/privacy, import corpus, cross-platform Windows/Linux, benchmarks, backup, CI, a11y, license, release docs | clean checkout test, actual performance and recovery, no critical/high exploitable findings, private scan, release archive |
| G9 Final audit | fresh regression, holdout visual/UX/motion review, independent code review, fix all blocking findings, release and verify | actual pnpm verify + release:verify, evidence hash/commit ledger, demo outputs, report limitations/optional checks, all mandatory pass |

## Gate protocol and commands
G0 introduce `pnpm doctor`, `dev`, `build`, `lint`, `typecheck`, `test`, architecture check. G1 test:import, storage; G2/G3 test:visual, test:motion; G4 test:e2e, test:i18n, test:a11y; G5 test:mcp; G6 eval; G7 test:export, demo; G8 test:security, bench, verify, release:verify; G9 clean full verification. `pnpm verify` runs all mandatory commands with real exits, captures evidence and emits `harness/EVAL_REPORT.json`; `pnpm release:verify` checks clean checkout/full suite and evidence/artifacts, fail on missing or failed requirements. `node scripts/preflight.mjs` exists now; other pnpm commands are to be built. `node scripts/check-evidence.mjs <report>` exists now and initially fails because no app evidence. No mock green. `harness/state.json` pending gate/next action; `harness/BUILD_LOG.md` actual logs; `harness/BLOCKERS.md` blockers; `harness/decisions.jsonl` decision log; `harness/tasks/` per-slice plans, `harness/reviews/` findings. After each slice record commands/exits/artifact hashes/commit, review diff and screenshots, update status and commit. Checkpoint after context reset; no repetitive research. G9 review release commit from clean checkout and report actual commit/evidence. Never force-push/delete user files. Keep independent work moving when permission/network blocked. Goal may stop due to limits; preserve exact next action. No infinite loop.

## FPT and Beautiful.ai follow-up

The 30 November review and follow-up upgrade pass cover the supplied six-slide FPT deck, comparison and priority layouts, numeric chart drafts, `minimal-swiss` / `open-metaphor` theme and halo refinements, 9 engineered diagram families, PPTX trapezoid/arrowhead fidelity, Studio Live Layout Alternatives Preview and Brand Kit/Slide Master controls, offline planner diversity, anti-slop diagnostics, and synchronized authoring skill mirrors. See [the benchmark and six-slide review](harness/reviews/fpt-and-beautiful-ai.md) for the local evidence and source links.

Remaining external/future items include same-content execution in Beautiful.ai's commercial editor and embedded desktop font binaries in PPTX.

## Studio viewport and focus review

The desktop Studio now fits the full slide on short screens, follows system appearance, and has a focus mode that preserves editing context. Clean `pnpm release:verify` passed 49/49 at `98eda31`. The follow-up adds local image insertion via the existing asset service, undo and redo. The scoped rating, benchmark, screenshots, research sources and remaining editing gaps are in [the Studio focus review](harness/reviews/studio-focus-benchmark.md).

The [image editing review](harness/reviews/studio-image-editing.md) covers crop preview, same-frame replacement, editable alt text and SVG/PPTX fidelity. On the 24-slide fixture, active-slide preview measured 18.87 ms p95 against 285.20 ms for the same request using deck scope.

The [cross-deck copy review](harness/reviews/studio-cross-deck-copy.md) covers the Studio destination picker and shared MCP command, both revision guards, portable image assets, PPTX and native backup. Extend the desktop review to a dense chart and template workflow next.

The [chart import review](harness/reviews/studio-chart-import.md) covers UTF-8 CSV/TSV staging in the editable grid, Vietnamese decimal input, six-category layout alternatives, and preserving exact values including zero in the editable PowerPoint workbook.

The [named chart series review](harness/reviews/studio-chart-series.md) covers multi-column import, direct series editing, missing values, dense column spacing and an editable grouped chart inspected in desktop PowerPoint 16.0. Linked statistics remain the next data-editing path.

The [linked KPI review](harness/reviews/studio-linked-kpi.md) covers Studio and MCP editing of chart-linked values and aggregates, legacy row linkage, undo, missing observations, and the saved PowerPoint snapshot.

The [linked table review](harness/reviews/studio-linked-table.md) covers manual authoring, live links to chart data, undo and redo, the visible-row advisory, and an editable table in PowerPoint desktop.

The [PowerPoint trend chart review](harness/reviews/pptx-trend-charts.md) covers editable line and area charts, missing observations and genuine zero values, and the export explanation for chart features rendered as slide objects.

The [chart and flowchart design review](harness/reviews/chart-flowchart-refresh.md) covers open chart plots, D3 axes, dense labels, wrapped legends, Dagre-ranked flowcharts and theme colors in native PowerPoint charts.

The [dense chart and flowchart review](harness/reviews/dense-chart-flowchart.md) verifies 12 series colors, matched trend stroke patterns, and measured connector-label wrapping.

The [native line and editorial benchmark review](harness/reviews/native-series-and-editorial.md) verifies the line patterns in editable PowerPoint charts and removes the editorial benchmark's duplicate-image warning.

The [feedback routing review](harness/reviews/flowchart-feedback-routing.md) measures connector separation and inspects editable dashed segments in PowerPoint. Continue the data workflow review with chart links across slides.

## Dependency sequencing and non-circular audit

The recurring-report slice extends DATA-01, MOD-01/02, ACT-01/02 and EXP-02. The next-period flow proceeds through deck copy, report-source preview and CAS apply, structured conclusion review, and verified export. Pilot readiness and actual return rates are tracked separately in `docs/REPORT_PILOT.md`.

G5 implements and tests core protocol and currently available real tools; remaining generation/export tools are registered only when implemented, complete registry coverage is MCP-03 at G7. G4 MOT-05 tests the native presenter; G7 EXP-03 verifies offline equivalence. `pnpm test:release-hygiene` and `pnpm test:release-audit` are independent test suites, not calls back into the verifier. `pnpm verify` executes suites in dependency order and emits their evidence; `pnpm release:verify` reruns clean-checkout suites (or verifies an immediately preceding complete run bound to same immutable commit and fixture hashes, plus explicit release audit), validates ledger/hashes and package. Neither verifier can require evidence that its own current command has already succeeded. Final external command exits are logged after return. Do not use `release:verify` recursively. Recheck integration from G1–G9 after all tools are implemented.

The [Codex MCP delivery review](harness/reviews/codex-mcp-delivery.md) covers inline PNG review, temporary resource limits, and file handoff across stdio restarts. Keep the configured destination opt-in and verify the HTTP fallback whenever export delivery changes.

## V3 incremental vertical slice and expanded acceptance
First usable slice spanning G0–G2/G4 (without marking later gates complete): blank deck, title/body semantic edit, editable chart data, persist/reopen, real SVG/HTML preview and basic presentation, one UI and one command integration test. Then expand catalog and full editor; do not build 73 isolated mockups first. DES-01 at G2 requires measured layout/negative collision tests; UX-05/06/07, PRES-01, DATA-01 at G4 require real user journeys; ACT-01/02 at G5/G7 verify all matrix operations as they become available; IMP-03 at G7 tests basic PPTX import (not proprietary RAW roundtrip); AUD-03 G9 checks expanded acceptance. `pnpm verify` must include all new suites named in registry; `node scripts/audit-kit.mjs` runs at G0 and after spec changes. Do not require G4 full editor to pass before G2 or G3; first thin slice is a dependency smoke, then later gates verify expanded features. UI and MCP use same command registry, no parallel implementation.
## Intent-driven presentation design

The initial PowerPoint baseline and controlled geometry repair are recorded in harness/reviews/intent-design-baseline.md. Next, isolate the Vietnamese title width discrepancy and serif baseline offset, then verify content-aware composition against original independently reviewed genre references.

The DES-01 geometry follow-up clips mark bounds to the slide before scoring coverage and bottom void. Layout tests, the EN/VI browser catalog render and the 308-case variant audit pass. Full release verification is tracked in the build log.

The design refinement pass covers legend hierarchy, plot spacing, measured statement eyebrows, numeric table alignment, reference slide balance, and grounded chart selection and headlines for offline briefs. Continue copy review for qualitative beats and inspect typography on dense tables and diagrams at presentation size.

The published-deck comparison now includes rendered follow-ups for title-only manifesto slides, KPI status and context, reconciled synthetic finance metrics, safe row density in tables, and multi-level organization charts. Continue checking the limits of dense diagram labels and broader theme consistency.

The custom-background palette and native PowerPoint data labels have cross-theme evidence in the layout audit and the paired Vietnamese chart renders. Release verification passed 49/49 on the clean `892f3ad` product checkpoint. The published-deck review also compares a same-content chart authored directly from shapes in PowerPoint.

The [full catalog review](harness/reviews/template-catalog-coverage.md) records coverage for all 90 default templates in EN and VI, the Gantt and standard fixes, remaining spacing advisories, related template pairs, and media samples requiring attached assets.

The chart-and-KPI slice makes a linked number the focal point or attaches it to the final plotted category. Both layouts share named-series data and expose before-save PNG previews. The next composition cases are image and message, diagram and decision, and table and conclusion. Evaluate each on the same content in its alternatives before extending the catalog.

## Cinematic motion and color

The [cinematic transition review](harness/reviews/cinematic-transitions.md) records the repaired click build, instantaneous reduced-motion stage, and opaque crossfade. Next verify shared-element identity from the actual scene in native presenter and offline HTML. Use explicit matching for persistent content, then crossfade unmatched objects. Keep chart marks, labels and sources legible at both endpoints. Evaluate restrained genre timing and semantic color together through MCP before adding more presets.

The [shared element review](harness/reviews/shared-element-transitions.md) verifies position, size and solid fill across Presenter and offline HTML. The next cinematic authoring test should use a full MCP-authored narrative pair with a persistent metric, image, or selected evidence. Measure distractors, contrast, and timing at presentation size.

The [MCP KPI story review](harness/reviews/mcp-kpi-cinematic-story.md) follows the same linked value from an introduction to data evidence, with real offline and PowerPoint playback. Extend the same-content comparison to an image-led narrative and a diagram decision. Review brand color consistency across those uses and test when short movement helps the audience read the claim.

The [MCP editorial photo review](harness/reviews/mcp-editorial-photo-story.md) verifies the same photo from a full-bleed cover to an editorial split in HTML and PowerPoint. It also documents the asset-aspect bug found in Office playback and its source-crop repair. Continue by following a selected decision through a real branching diagram and evaluating semantic color against its labels and context.

The 4 December 2026 illustration pass adds an agent-selectable Illustrated Explainer direction and asset/motion/export guardrails to both authoring skill mirrors. The engine remains unchanged: existing media, sanitized SVG, scene motion, and export-fidelity reporting cover this initial direction; do not advertise a dedicated illustration template. Revisit engine scope if a concrete need for editable semantic illustration parts is unmet.

The follow-up preview-command reliability slice keeps the command schema strict, clarifies the canonical `switchTemplate.template` and `setSlideLayout` shapes in MCP guidance, and adds a PNG preview regression that checks the source revision remains unchanged. See [preview-command reliability review](harness/reviews/preview-command-reliability.md). This addresses an authoring payload mismatch; no renderer defect was reproduced.
