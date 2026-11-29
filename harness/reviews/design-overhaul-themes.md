# Multi-font visual language and 6-theme differentiation review

Added licensed OFL-1.1 `@fontsource/lora` (display serif) and `@fontsource/jetbrains-mono` (monospace) alongside `@fontsource/inter` in `packages/design-tokens`, with verified `vietnamese`, `latin-ext`, and `latin` woff2 subsets (`400`, `600`, `700`). Extended `measureText`, `wrapMeasuredText`, and `embeddedTypography` to shape and embed only the font families and weights used in a scene.

Extended `SlideThemeSpec` with `displayFont`, `bodyFont`, `monoFont`, `plotStyle` (`'open' | 'framed'`), `warning`, `info`, `sequentialPalette`, and `divergingPalette`. Updated `packages/scene`, `packages/renderer`, `packages/layout`, `packages/exporter`, `packages/visuals`, and `packages/service/src/compile.ts` so all six theme families have distinct typography pairings, header chrome geometry, plot styles, and PPTX font-face mappings.

## Verification runs

- `pnpm audit --prod` exited 0 (0 known vulnerabilities).
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:architecture` (1/1) exited 0.
- `pnpm test:visual` passed (`test:text-layout` 20/20, `test:templates` 6/6 across all 84 templates × 6 themes, Playwright `templates-visual.spec.mjs` 3/3).
- `pnpm test:export` passed (2/2 format tests + 3/3 Playwright export specs).
- `node scripts/polish-audit.mjs --tag theme-typography` exited 0 (84 templates / 168 locale variants, 0 quality fails).

## Visual inspection (1920×1080)

Inspected `title-en-US.png`, `title-vi-VN.png`, `big-numbers-vi-VN.png`, and `chart_column-en-US.png`: Lora serif display headlines pair cleanly with Inter body text, Vietnamese diacritics render cleanly across both cover and content slides without clipping or collision, and the academic header combines a crisp hairline rule with the accent bar.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/theme-typography/slides/title-en-US.png` | `62764f36fe1228d9ab8df1e42823a155ceee5746ef927a7297282dd3b7bfe363` |
| `artifacts/polish/theme-typography/slides/title-vi-VN.png` | `c23269a9485ee639a55c7dd48b4ef5a33d25777c7d5352b1184dd04fa6ee0a12` |
| `artifacts/polish/theme-typography/slides/big-numbers-vi-VN.png` | `eb3a0ab57ef14487c6aa99d953910222597f67664bd9ee48045b21831b4b683` |
| `artifacts/polish/theme-typography/slides/chart_column-en-US.png` | `49e9bb393e61f166d948c3910439364ad1d2990e676b824a5c7a1e9b8c7c70df` |
