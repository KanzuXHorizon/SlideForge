# QUALITY_GATES & REGRESSION_LOG (ALL VERIFIED 2026-11-29)

| Gate / Command | Status | Verified Result |
|---|---|---|
| `pnpm build` | PASS | Clean TypeScript project build + Vite Studio bundle |
| `pnpm typecheck` | PASS | Strict TS pass across apps + packages + Studio |
| `pnpm lint` | PASS | 0 errors, 0 warnings across `apps packages tests scripts` |
| `pnpm test:architecture` | PASS | 1/1 boundary check |
| `pnpm test` | PASS | All integration + unit suites (incl. new Brand Kit, Master, archetype, Dumbbell, rubric & anti-slop tests) |
| `node --test tests/unit/skill-contracts.test.mjs` | PASS | 4/4 (mirror parity, tool names, 14 executable JSON recipes, MCP + `capability-manifest.json` sync) |
| `pnpm test:visual` | PASS | Playwright visual template & contact-sheet suite |
| `pnpm test:motion` | PASS | 6/6 motion determinism & chart bar-grow tests |
| `pnpm test:mcp` | PASS | 4/4 stdio/HTTP protocol & 67-op parity tests |
| `pnpm test:export` | PASS | 2/2 format tests + 3 Playwright export/import E2E tests |
| `pnpm test:i18n` | PASS | 2/2 localization tests + 1 Playwright VI E2E test |
| `pnpm test:e2e` | PASS | 8/8 Playwright Studio workflow tests |
| `pnpm test:presenter` | PASS | 1/1 dual-window presenter sync & private-note test |
| `pnpm test:a11y` | PASS | 1/1 keyboard & accessibility E2E test |
| `pnpm eval` | PASS | 6/6 offline autonomy evals (32 scenarios >=90%) + 1 Playwright outline E2E |
| `pnpm bench` | PASS | `warmCompileMs p50=4.66ms, p95=8.83ms`; `warmRenderAndCaptureMs p50=85.26ms` |
| `pnpm audit --prod` | PASS | No known vulnerabilities found |
| `pnpm doctor` | PASS | Environment health checks passed |
| `node scripts/verify-pptx-powerpoint.mjs` | PASS | Real PowerPoint 16.0 COM PNG export verified visually (`less-is-more-v2` & `branded-corporate-en`) |
| Uncoached Fresh-Agent Evals | PASS | `fresh-agent-a` (EN, 100/100) & `fresh-agent-b` (VI, 97/100) visually verified |

## Regression Issues Found & Fixed During Overhaul
1. `packages/quality/src/audit.ts` & `packages/service/src/groups.ts`: fixed strict TypeScript property/fill typing flagged by `typecheck`.
2. `packages/layout/src/groups.ts`: fixed `open-metaphor` horizontal text inset (`inset = 32`) so long text stays inside the group safe margin invariant.
3. `skills/slideforge/slide-authoring/{examples/10-*.json,brand-and-masters.md}`: aligned master header `style` (`theme|minimal|none`) and `suppressOn` (`cover|divider|statement|photo`) to exact Zod schema contracts.
4. `packages/visuals/src/diagrams.ts`: scaled 16:9 miniature slide frames in `visual-before-after` so caption + body text always stay comfortably inside outer cards, and unified focal accent in `priority-focus`.
5. `packages/visuals/src/tables.ts`: tightened table surface container height to match rendered rows + `sourceLabel`.
6. `packages/exporter/src/pptx.ts`: fixed right-aligned text `padX` (`24` instead of `8`) so right-aligned columns (`table-v2`) stay pinned cleanly inside borders when rendered in PowerPoint 16.0.
7. `packages/service/src/compile.ts`: removed unused `Rect` import flagged by ESLint.
