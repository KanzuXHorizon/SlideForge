# Named chart series and native PowerPoint review

Requirements exercised include UI-03, UI-04, DATA-01, VIS-01, ACT-01, EXP-01 and LOC-01. The browser test on `804208d` reproduced a disabled import action for three columns. The service and renderer already understood named series. Studio now uses that same `visualData.categories` and `series` model and persists with `updateVisualData`.

Datawrapper uses one category column followed by named numeric columns for grouped charts. The Studio editor adopts that data arrangement and keeps its inspector narrow by displaying the selected series alongside shared categories. Missing cells remain gaps, while numeric zero is an observation. [Datawrapper grouped column guide](https://www.datawrapper.de/docs/how-to-create-a-grouped-column-chart) · [PowerPoint chart data editor](https://support.microsoft.com/en-us/powerpoint/change-the-data-series-in-a-chart)

## Verified behavior

- CSV/TSV import supports up to 5 named series and 12 categories on column, line and area templates. Header names are validated, category and numeric constraints are shared with the contract, and rectangular input is required. The existing two-column mode remains available.
- Authors can select and rename a series, edit its values, and edit shared labels. The browser run staged two Vietnamese series, changed a value, saved, reloaded, and checked the API values. It confirmed that stored single-series rows remain available while the named dataset controls the chart.
- Grouped column PPTX uses one editable native chart. Its worksheet contained numeric zero in B2 and C4, an empty C3 for the missing observation, and the expected series names. Line and area series keep scene marks in PPTX and report that fallback.
- Desktop PowerPoint 16.0 opened a separate locally generated specimen and reported one editable chart. The inspected PowerPoint render distinguishes the two zero labels from the missing Huế observation. Native axis ticks, fonts, labels and palette differ from Studio.

## Density benchmark and UI rating

In the split-left 12-category, 5-series fixture, measured horizontally overlapping adjacent bars dropped from **10 to 0**. The scene contains 59 marks for 59 observations, including four zero markers and one gap. The new spacing uses the available chart width per category. Dense column groups omit per-bar labels when there is insufficient room, while the saved dataset and exported workbook preserve exact values.

Vite measured 92.48 kB gzip for the Studio JavaScript bundle, up from 90.97 kB after the previous slice. The implementer-reviewed score is **86/100** for the sampled named-series workflow.

| Criterion | Score | Observation |
| --- | ---: | --- |
| Navigation and flow | 17/20 | Existing import entry point and a direct selected-series control. Adding series currently uses reimport. |
| Typography and readability | 17/20 | VI labels and readable numeric grid. The 1280 px canvas requires closer inspection for dense data. |
| Hierarchy and alignment | 18/20 | Bounded two-column inspector, legible comparison and verified bar spacing. |
| Interaction and feedback | 13/15 | Staged input, editable cells, saved-state checks and explicit blank-value semantics. |
| Accessibility | 12/15 | Native controls and axe passed in the sampled dark editor. Independent screen-reader review remains open. |
| Consistency | 9/10 | Existing Studio styling and a shared rendering/command model. |

## Reproduce

- `node scripts/preflight.mjs`, `pnpm typecheck`, `pnpm build`, `pnpm lint` and `git diff --check` exited 0 during the slice.
- `node --test tests/unit/text-layout.test.mjs tests/export/formats.test.mjs` passed 31/31. The focused geometry test reproduced 10 overlaps before the change and reported 0 after.
- `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs -g "authors named chart|imports chart data" --output artifacts/ui/chart-series` passed 2/2. The 1280×720 light, 1920×1080 dark, and standalone dense chart captures were visually inspected.
- `./scripts/powerpoint-smoke.ps1 -Deck artifacts/ui/chart-series/grouped-columns.pptx -Output artifacts/ui/chart-series/powerpoint` exited 0. The synthetic specimen has the same data as the browser fixture. PowerPoint created `viewer.json` and an inspected slide PNG.

| Capture | SHA-256 |
| --- | --- |
| `chart-series-vi.png` | `386b167fcab0e072424700accf2543073b6c41bba3ac93e0519cf223318d8d12` |
| `chart-series-vi-dark.png` | `1a9a92c7aa2d3925d99fd8fc1aa858cf1d49eeddf09ac0a9a8091be305606ece` |
| `dense-columns.png` | `159ea33940d5c588a2786a6e642ed621952b087323f5495dbbf7c804dec56871` |
| `powerpoint/powerpoint-slide-1.png` | `9e0fdf4f58f32221ca19d7f88181d0724b342dadf5f71fa7a80d64d12b81a6db` |

Linked KPI editing and native PowerPoint line or area charts remain open. The review covers the measured fixtures and does not establish project-wide visual acceptance.
