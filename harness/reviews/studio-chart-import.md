# Chart data import and layout review

The slice exercises UI-03, UI-04, DATA-01, EXP-01 and LOC-01. The baseline at `3a9b741` required one row insertion and two field edits per category. The browser regression first reproduced the missing import control, then revealed a distinct export defect in the embedded chart workbook.

Datawrapper documents upload or paste followed by a check and describe step. PowerPoint exposes an editable data sheet for a chart. SlideForge stages validated input in the existing editable grid, then persists it with the same revision-checked `updateDataset` flow as manually entered values. [Datawrapper chart workflow](https://www.datawrapper.de/docs/how-to-create-a-bar-chart) · [PowerPoint chart data](https://support.microsoft.com/en-us/powerpoint/change-the-data-in-an-existing-chart)

## Behavior and correctness

- Import accepts UTF-8 CSV and TSV files or pasted data. It supports comma-separated CSV quotes, tab or semicolon separators, and decimal commas with tab or semicolon separators. A user-selected header is skipped. Category and value errors identify their line and prevent staging. Headers, rows and limits are visible in the UI.
- In the sampled session the file path read a UTF-8 BOM and a category containing a comma and escaped quotes. The pasted TSV preserved two negative values, a zero and decimal fractions. A formula in a numeric cell was rejected. Staging left the saved revision unchanged, then Save used canonical data editing.
- At six rows, Studio generated three layout previews without writing a revision. Applying the split-left layout and reopening the deck preserved all six values and Vietnamese content.
- The editable PPTX chart cache, worksheet cells and column orientation were inspected. PptxGenJS 4.0.1 originally wrote a blank cell for zero even though its chart cache contained zero. The exporter resolves the generated workbook through slide and chart relationships and restores only cells known to represent source zeros.
- The live-rendered slide displays locale-appropriate decimal commas. Its chart labels use the existing presentation precision, while the persisted data and embedded workbook retain the source numbers.

## Benchmark and scoped rating

The control count compares filling an empty chart with the six-category fixture. Manual entry uses six Add Row activations and twelve cell edits. Bulk entry uses one disclosure activation, one paste, one header toggle and one staging action. This reduces the count **18 → 4** before the common Save action. The comparison counts user input operations. It excludes data acquisition, correction, typing time and network latency.

An initial implementation used the whole runtime Zod schema in the paste parser. Vite reported **122.26 kB gzip** for that build. Sharing the limits and category validation with the canonical contract brought the final Studio JavaScript bundle to **90.97 kB gzip**. The preceding cross-deck build was **89.14 kB gzip**.

The implementer performed a separate review pass using the repository rubric. The **86/100** self-rating applies to the sampled import and template workflow.

| Criterion | Score | Observation |
| --- | ---: | --- |
| Navigation and flow | 17/20 | Import sits above the grid and collapses after staging. The user can return to the editable rows without changing panels. |
| Typography and readability | 17/20 | Monospace paste text and VI decimal guidance. Browser-native file chrome follows the browser language. |
| Hierarchy and alignment | 17/20 | The measured 1280×720 import view preserves the canvas and shows the staging action. Existing title and data fields share one inspector. |
| Interaction and feedback | 13/15 | Row errors, candidate count, explicit replacement, non-mutating layout preview and saved-value check. |
| Accessibility | 13/15 | Enter reopens the focused disclosure after staging. Axe passed for the sampled dark editor state. Real screen-reader testing remains open. |
| Consistency | 9/10 | Existing appearance and spacing tokens, localized labels and the shared editing command. |

## Reproduce

- `node scripts/preflight.mjs`, `pnpm build`, `pnpm typecheck`, `pnpm lint` and `git diff --check` exited 0 during the slice.
- `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs -g "imports chart data" --output artifacts/ui/chart-import` passed 1/1. `node --test tests/export/formats.test.mjs` passed 3/3.
- The 1280×720 light import and 1920×1080 dark chart were visually inspected. Captures are under `artifacts/ui/chart-import/`.

| Capture | SHA-256 |
| --- | --- |
| chart-import-vi-light.png | `3f7752f8e7a2d9d19a53f789dbb2d893684f32975a5084e90e0a78fb6437e380` |
| chart-import-vi-dark.png | `d887ab88f53ab500dbc4c0af20c992e05857303ff3e698536d82fa718cd95049` |

The import currently targets the existing two-column, six-category grid. Multi-series, source units, missing cells and other chart types need their own authoring and export validation. The fixture's PPTX XML and workbook were verified. Visual rendering in desktop PowerPoint remains open for this fixture.
