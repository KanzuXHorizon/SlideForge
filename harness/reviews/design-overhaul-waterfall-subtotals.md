# Waterfall subtotals and totals review

Typed waterfall stages (`opening`, `change`, `subtotal`, `total`) are editable through Studio (`apps/studio/src/waterfall-fields.tsx`, `apps/studio/src/editor.tsx`) and MCP (`packages/contracts/src/waterfall.ts`, `packages/contracts/src/visuals.ts`), compiled with cumulative connectors and distinct subtotal/total styling (`packages/visuals/src/charts.ts`), and exported as editable PowerPoint shapes (`packages/exporter/src/pptx.ts`, `packages/exporter/src/structured.ts`).

## Verification runs

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:architecture` exited 0.
- `pnpm test:text-layout` passed (18/18).
- `pnpm test:mcp` passed (4/4).
- `pnpm test:export` passed (2/2 format tests + 3/3 Playwright export specs).
- `pnpm test:e2e` passed (8/8 Playwright specs including Studio waterfall subtotal/total authoring).
- `node scripts/polish-audit.mjs --tag waterfall-subtotals` exited 0 (84 templates / 168 locale variants, 0 quality fails).

## Visual inspection (1920×1080)

Inspected `chart_waterfall-en-US.png` and `chart_waterfall-vi-VN.png`: cumulative connectors link each bar level, `Before exits` / `Trước khi rút` renders as an outlined subtotal bar at `145` without double-counting, signed changes (`+45`, `-25`, `+15`) label clearly above/below bars, `Closing` / `Cuối kỳ` renders as a solid dark total bar at `135` on a crisp zero baseline, and Vietnamese diacritics render cleanly.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/waterfall-subtotals/slides/chart_waterfall-en-US.png` | `9d801e5991c0eb3ec8863d6a2a15966bf65a8259a71c3fda0b8f660add987577` |
| `artifacts/polish/waterfall-subtotals/slides/chart_waterfall-vi-VN.png` | `343b4f027ef023db0ec1d979e0f533518b02af13a2f96e04e4e71404ab0505a` |
