# PROGRESS_LOG, DECISION_LOG & EVIDENCE_INDEX

## Progress Log
- **2026-11-29 (Phase 1)**: Preserved `v1-improved/` Less Is More artifacts; verified PowerPoint 16.0 COM availability (`COM_OK:16.0`); initialized full `/goal` persistent ledgers in `.slideforge-goal/`.
- **2026-11-29 (Phases 2–3)**: Extended `contracts`, `scene`, `renderer`, `service`, and `layout` with Brand Kit (`theme.brand` primary/dark logos, placement, collision-safe footer offsets), Slide Master (`theme.master` header label/style/progress bar, 3-zone footer, `suppressOn`, per-slide `visualData.masterOverride`), SVG `<linearGradient>` scrims & `<clipPath>` rounded/circle masks, and new adaptive layout geometries (`bento` 3/4, `open-metaphor`, `photo-full-bleed`, `photo-split-left`/`right`, `manifesto`, `compare-clean`, `priority-focus`, `visual-before-after`). Verified `pnpm build`, `typecheck`, `test:architecture`, and `test:text-layout`.
- **2026-11-29 (Phase 4)**: Added 2-series `compare_horizontal_bars` Dumbbell chart + `sourceLabel` attribution, `table-v2` `highlightRow`/`summaryRow`/hairline rules, `auditDeckPreflight` composition fingerprints (`MONOTONOUS_COMPOSITION_FINGERPRINT`, `CARD_MONOCULTURE`, `REPETITIVE_SUBTITLE_STACK`) & calibrated 10-dimension 100-point rubric, and PPTX `rect.gradient` + `image.fit === 'cover'` export fidelity.
- **2026-11-29 (Phase 5)**: Added `scripts/generate-capability-manifest.mjs` -> `spec/capability-manifest.json` (90 templates, 15 layouts, 2,151 icons, 16 skill guides), authored `brand-and-masters.md` + 5 new executable JSON recipes (`10`–`14`), extended `skill-contracts.test.mjs` and `text-layout.test.mjs`, and mirrored `skills/slideforge/slide-authoring/` identically to `.agents/skills/slide-authoring/`.
- **2026-11-29 (Phases 6–8)**: Executed 10-deck benchmark corpus (`meanRubricScore: 96.4`, 10/10 validated & preflight-ready), Less Is More `v2-improved/` + `three-way-comparison.png`, Reference Gallery (`themes-gallery.png`, `archetypes-gallery.png`, `dataviz-gallery.png`), real Microsoft PowerPoint 16.0 COM PNG export comparison (`less-is-more-v2` & `branded-corporate-en`), 2 uncoached fresh `self` subagent evals (`fresh-agent-a` 100/100 EN, `fresh-agent-b` 97/100 VI), fixed every visual inspection finding (`visual-before-after` miniature framing, `priority-focus` accent unification, `table-v2` surface height, PPTX right-aligned text padding), and passed all regression suites.

## Key Architecture Decisions
- **DEC-05**: Keep exact 6 built-in themes in `slideThemeList` (`design-tokens.test.mjs` invariant) and layer Brand Kit (`brand`) + Slide Master (`master`) on `themeSchema` + `visualData.masterOverride`.
- **DEC-06**: Implement visual miniature before/after (`visual-before-after`), focus-vs-set-aside (`priority-focus`), unboxed open icons (`open-metaphor`), asymmetric `bento`, `manifesto`, and `photo-*` inside the shared `layout`/`visuals`/`service` pipeline (zero benchmark-specific code).
- **DEC-07**: Use Microsoft PowerPoint 16.0 COM (`$pres.Export(..., "PNG", 1920, 1080)`) to verify actual PowerPoint rendering fidelity rather than relying solely on OOXML string checks.

## Evidence Index
- Baseline Less Is More: `artifacts/benchmarks/less-is-more/baseline/`
- v1-Improved Less Is More: `artifacts/benchmarks/less-is-more/v1-improved/`
- v2-Improved Less Is More: `artifacts/benchmarks/less-is-more/v2-improved/` & `artifacts/benchmarks/less-is-more/three-way-comparison.png`
- 10-Deck Benchmark Summary: `artifacts/benchmarks/summary.json` & `artifacts/benchmarks/generalization/*`
- PowerPoint 16.0 COM Verification: `artifacts/benchmarks/powerpoint-verification/{less-is-more-v2,branded-corporate-en}-comparison.png`
- Reference Gallery: `artifacts/reference-gallery/{themes,archetypes,dataviz}-gallery.png` & `docs/REFERENCE_GALLERY.md`
- Uncoached Fresh-Agent Evals: `artifacts/evals/fresh-agent-a/` (EN, 100/100) & `artifacts/evals/fresh-agent-b/` (VI, 97/100)
- Machine-readable Capability Manifest: `spec/capability-manifest.json`
