# Measured KPI card review

The baseline test failed because `n` trailed the sample size. The revised compiler produces `n = 1,420` in EN and `n = 1.420` in VI, and applies locale formatting to percent points. Literal annotations and units are preserved. A negative value has the standard ink color unless the source defines a meaning elsewhere.

The scene packs cards below the headline, aligns equivalent fields across each row and measures the space for all authored records. The normal metric glyphs are comparable at a common baseline. Both full-size renders show shorter cards and clear groupings. A blank metric source no longer generates sample figures. A row-backed KPI reads its editable numeric rows.

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture`, `pnpm test:visual` and `pnpm test:export` exited 0.
- The targeted test checked both locales, a neutral negative, zero, fractional milliseconds, twelve retained metrics, empty input and row-backed figures.
- `node scripts/polish-audit.mjs --tag measured-kpi-final` exited 0. Existing geometry checks passed on 168 locale variants. Visual review was a separate pass in the same agent context.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/measured-kpi-final/slides/big-numbers-en-US.png` | `b2c3a66ff44691e727b04603e7c9dd14bc9a258d0cb098b04946ac2b8ad2d9fb` |
| `artifacts/polish/measured-kpi-final/slides/big-numbers-vi-VN.png` | `eed14d15af5645a85604deaa7650e6a2460dfeea00f3ffbccaf1daaa9fea9589` |

Rich metric authoring in Studio, typed currency settings, and reflow for an unusually dense slide remain open. The layout keeps the reported data intact if there is insufficient room, so preflight can surface the overflow.
