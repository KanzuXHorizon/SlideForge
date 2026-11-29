# Cartesian chart axis review

The shared visual compiler now selects rounded vertical intervals for column, line and area charts. It measures formatted tick labels before reserving space. Each horizontal gridline carries one label whose measured center matches the line, including zero. Bar heights and line points use the same scale. The source dataset and its editable values stay in the deck model.

## Review

- The mixed-sign fixture reproduced five gridlines with two labels in the previous column chart. It now verifies one localized label per line, matching geometry, a signed zero baseline and a genuine gap for a null data point.
- The full-size English column render has readable negative and positive ticks, a single zero line and room for bar labels. The full-size Vietnamese line render has consistent tick alignment, readable point positions and a gap in one series during 2024. It still needs endpoint labeling and explicit axis-unit handling.
- The export test verified the existing native chart and workbook path. Native editable PowerPoint chart axis styling and visual parity still need validation. Waterfall connectors, semantic totals and open plot styling are pending.

## Executed evidence

| Command | Exit and result |
| --- | --- |
| `node --test --test-name-pattern 'shared Cartesian' tests/unit/text-layout.test.mjs` before implementation | 1, five gridlines for two labels |
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` | All 0 |
| `pnpm test:visual` | 0, 10 text/token tests, 6 template tests, 2 browser tests |
| `pnpm test:export` | 0, one formats integration test and three browser tests |
| `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs` | 0, Studio chart and preflight browser journey |
| `node scripts/polish-audit.mjs --tag chart-axis` | 0, 168 rendered locale variants passed automated geometry checks |

| Inspected 1920×1080 PNG | SHA-256 |
| --- | --- |
| `artifacts/polish/chart-axis/slides/chart_column-en-US.png` | `4d5625efa8c85895572693560572d237c1c3af2cfdc4af9b0f2fea265f5b0ad1` |
| `artifacts/polish/chart-axis/slides/chart_line-vi-VN.png` | `0f41c7d36c18267d73774ba6a5b93748efa08b31a1719163511b748c53f3821b` |
