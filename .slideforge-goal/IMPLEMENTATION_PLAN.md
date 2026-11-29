# IMPLEMENTATION_PLAN & ISSUE_TRACKER

| ID | Priority | Description | Subsystem | Status | Verification |
|---|---|---|---|---|---|
| MG-01 | P0 | Preserve `v1-improved/` & initialize 14 mission ledgers | `.slideforge-goal`, `artifacts` | VERIFIED | File copy & inspection |
| MG-02 | P0 | Contracts (`brand`, `master`, `masterOverride`, `mediaMeta` fit/overlay/mask, `accentColor`, `table` highlight/summary, `visualComparison`) | `contracts` | VERIFIED | `pnpm build`, `pnpm typecheck`, `pnpm test` |
| MG-03 | P0 | Scene & SVG Renderer (`gradient` `<defs>`, `clipPath` masks, `fit: 'cover'` slice) | `scene`, `renderer` | VERIFIED | Unit tests + SVG/PNG inspection |
| MG-04 | P0 | Slide Master, Brand Logo (light/dark), Progress Bar, 3-zone Footer & `localAssets` auto-attach | `service` | VERIFIED | Unit tests + `branded-corporate-en` |
| MG-05 | P0 | Adaptive Layouts (`manifesto`, `bento`, `open-metaphor`, `photo-full-bleed`, `photo-split-*`, `priority-focus`, `visual-before-after`, `compare-clean`) | `layout`, `visuals`, `service` | VERIFIED | `pnpm test:visual` + `polish:audit` + PNG inspection |
| MG-06 | P1 | Dumbbell 2-series chart, `table-v2` highlight/summary rows, chart/table `sourceLabel`, `vi-VN` `table-v2`/`architecture` fixtures | `visuals`, `templates` | VERIFIED | Unit tests + `templates.test.mjs` + gallery PNGs |
| MG-07 | P0 | Deck-level composition fingerprints, anti-slop checks & calibrated 100-point rubric | `quality` | VERIFIED | Unit tests + benchmark summary (`96.4/100` mean) |
| MG-08 | P1 | PPTX gradient/cover fidelity, right-aligned text `padX` fix, rounded top-bar inset polish & PowerPoint 16.0 COM verifier | `exporter`, `scripts` | VERIFIED | `pnpm test:export` + PowerPoint 16.0 COM PNG comparison |
| MG-09 | P0 | `spec/capability-manifest.json`, `brand-and-masters.md`, updated skills + 5 new recipes + manifest sync test wired into `pnpm test` | `spec`, `mcp`, `skills`, `tests` | VERIFIED | `skill-contracts.test.mjs`, `pnpm test:mcp` |
| MG-10 | P0 | Less Is More v2 redesign + 3-way comparison + 10-deck benchmark corpus + Reference Gallery | `scripts`, `artifacts`, `docs` | VERIFIED | Visual inspection of all PNGs |
| MG-11 | P0 | 2 Uncoached Fresh-Agent Evaluations (EN Branded Strategy `100/100` + VI Educational Lecture `97/100`) | `subagents` | VERIFIED | Subagent reports + PNG inspection |
| MG-12 | P0 | Full regression suite + `.slideforge-goal/` / `harness/` sync + clean checkout `pnpm verify` | Repo-wide | VERIFIED | `pnpm verify` (`49/49`) + `check-evidence.mjs` |
