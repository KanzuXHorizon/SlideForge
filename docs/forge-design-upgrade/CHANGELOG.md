# Changelog — ForgeSlide Design Intelligence Upgrade

## 2026-12-02 — Slice A (BL-01): Proportional Duration Timeline & AIF101 Baseline
- Added `scripts/forge-bench.mjs` and captured AIF101 `before-run` baseline (`artifacts/forge-upgrade/aif101/before-run/`).
- Added `timelineDataSchema` (`visualData.timeline`) in `packages/contracts/src/visuals.ts`.
- Implemented `compileProportionalTimeline`, `compileSequenceTimeline` (with explicit not-to-scale disclosure and 8-item support), and `validateTimelineData` in `packages/visuals/src/diagrams.ts`, wired into `packages/service/src/index.ts`.
- Verified `1/2/1/1/1 + 3p Q&A` and `3/7/2` perturbations + EN/VI localization in `tests/unit/templates.test.mjs`.

## 2026-12-02 — Phase 0 Reconnaissance & Baseline Setup
- Verified clean baseline test suites (`typecheck`, `lint`, `test`, `test:architecture`, `test:templates`, `eval`, `test:mcp`, `preflight`, `audit-kit`) on branch `forge-design-upgrade` (off `b4da0a19c2c13969af2b20052c467af997af3b50`).
- Audited `slide-001.webp`..`slide-005.webp` baseline renders alongside `packages/agent`, `packages/visuals`, `packages/layout`, `packages/design-tokens`, `packages/service`, `packages/quality`, `packages/exporter`, and `skills/slideforge/slide-authoring`.
- Conducted primary-source web research (Beautiful.ai, Gamma, Microsoft PowerPoint Accessibility, Datawrapper Academy) and created durable tracking docs under `docs/forge-design-upgrade/`.
