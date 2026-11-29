# Handoff Instructions

## Status
All planned implementation, Brand Kit / Slide Master upgrades, adaptive layouts, chart/table enhancements, skill synchronization, 10-deck benchmarks, PowerPoint 16.0 COM verification, two uncoached fresh-agent evals, ledger sync, and regression suites are complete and verified (`GOAL_COMPLETE`).

## Key Entry Points for Ongoing Maintenance
1. Re-run `pnpm build && node scripts/generate-capability-manifest.mjs` after adding new templates, layout modes, or `slide-authoring/` guides.
2. Re-run `node scripts/run-benchmarks.mjs && node scripts/generate-reference-gallery.mjs && node scripts/verify-pptx-powerpoint.mjs` when modifying rendering or PPTX export geometry.
3. Run `pnpm verify && node scripts/check-evidence.mjs artifacts/verification/EVAL_REPORT.json` on a clean checkout to certify all 49 mandatory requirements.
