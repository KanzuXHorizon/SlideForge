# Open/framed chart grammar and Vietnamese visual localization review

Added `container?: 'open' | 'framed'` to `chartStyleSchema` (`packages/contracts/src/commands.ts`) and shared `plotBox()` (`packages/visuals/src/shared.ts`), enabling open unboxed plots on editorial, scientific, and Swiss themes (or explicit `container: 'open'` overrides) and restrained framed containers on academic, tech, and dark themes. Added `tabularNums: true` across Cartesian axis ticks, chart value labels, KPI cards, tables, and numeric widgets.

Audited and localized all fallback English copy across `packages/visuals/src/` (`charts.ts`, `tables.ts`, `diagrams.ts`, `widgets.ts`) for `vi-VN`, and added `UNTRANSLATED_VISUAL_BOILERPLATE` detection to `critiqueSlideDesign` and `auditDeckPreflight` (`packages/quality/src/audit.ts`, wired through `packages/service/src/index.ts`).

## Verification runs

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:architecture` (1/1) exited 0.
- `pnpm test:visual` passed (`test:text-layout` 22/22, `test:templates` 6/6, Playwright `templates-visual.spec.mjs` 3/3).
- `pnpm test:i18n` passed (2/2 localization tests + 1/1 Playwright localization spec).
- `pnpm test:export` passed (2/2 format tests + 3/3 Playwright export specs).
- `node scripts/polish-audit.mjs --tag charts-vi-l10n` exited 0 (84 templates / 168 locale variants, 0 quality fails).

## Visual inspection (1920×1080)

Inspected `chart_line-vi-VN.png` and `chart_column-vi-VN.png`: Vietnamese headings, reference labels, legend series, endpoint labels, tabular axis ticks, and missing-data gaps render cleanly without clipping or English boilerplate.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/charts-vi-l10n/slides/chart_line-vi-VN.png` | `fcbce08dba4cab23ed3c1c889a510be36e626430754f156a486b09ed9faabb55` |
| `artifacts/polish/charts-vi-l10n/slides/chart_column-vi-VN.png` | `8ae9b3488b48a8965227ba599b27556bae6c816ff4a77b7327b6bf0358ae4ef2` |
