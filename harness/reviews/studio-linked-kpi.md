# Linked KPI editing and data review

Requirements exercised include DATA-01, UI-03, UI-04, ACT-01, EXP-01 and LOC-01. The baseline `e15c663` could store a legacy row-index KPI through MCP, but the browser test reproduced the absence of a Studio control. The scene also substituted zero when a referenced value was missing.

PowerPoint documents a workflow that links source data so edits can be reflected in a presentation. Studio's link is internal to the document and evaluates from the same saved data used by its chart. It can bind a single-series category or a named series plus category. Existing row-index links continue to resolve. [Microsoft linked data guidance](https://support.microsoft.com/en-us/powerpoint/insert-and-update-excel-data-in-powerpoint)

## Data and export evidence

- Studio creates, edits and removes KPIs in the chart inspector. The draft preview responds to source changes before Save. Studio and MCP use the same revision-checked `linkStatistic` and `unlinkStatistic` commands.
- Seven calculations are covered by the focused test. These are cell value, sum, average, count, minimum, maximum and percentage change from the first to last numeric observation. Percentage change divides by the absolute first observation and yields no value with a zero baseline or fewer than two observations.
- Null observations are ignored for aggregates. A missing cell or ambiguous named source yields no observation. Actual zero is preserved. Name-based source links do not silently move to another series if a name is removed or renamed.
- The browser updated one source value, observed the sum go from 13.5 to 9.5, and undid the edit to restore 13.5. A missing Huế observation rendered as a dash and gave a textual explanation in the inspector. The test verified reopening, removal and the saved numeric KPI text in the editable PPTX slide XML.
- The MCP SDK exercised the old row-index link and the named-series aggregate, then verified that unlink removed the previous scene text. The parity matrix had omitted the existing `updateVisualData` action that supplies named data. It now registers that action and `unlinkStatistic`, and the SDK test checks exact equality with all 69 registered operation IDs.

## Benchmark and scoped rating

One Windows Chromium run observed **47 ms** from requesting Save after an edited chart cell to reading the updated KPI in the slide SVG. This includes local request and Playwright observation overhead and is one sample. The tested update requires one chart edit and one save, with zero manual edits to the KPI itself.

The implementer-reviewed score for the sampled KPI workflow is **86/100**.

| Criterion | Score | Observation |
| --- | ---: | --- |
| Navigation and flow | 17/20 | The KPI editor is next to its chart source. At 1280 px, the user scrolls to the lower inspector controls. |
| Typography and readability | 16/20 | The inspector is readable in VI and the slide preserves a long value by truncating the label. The pill is small in the zoom-fit canvas. |
| Hierarchy and alignment | 17/20 | The form groups each KPI and a consistent pill sits above the chart in the measured fixture. |
| Interaction and feedback | 14/15 | Add focuses its label. The draft updates immediately, and save, undo and remove persist as expected. |
| Accessibility | 13/15 | Native selects, textual missing state and axe pass in the sampled dark configuration. Manual assistive-technology review remains open. |
| Consistency | 9/10 | The editor uses the same command, scene and locale formatting rules. |

## Reproduce

- `node scripts/preflight.mjs`, `node scripts/audit-kit.mjs`, `pnpm build`, `pnpm typecheck`, `pnpm lint` and `git diff --check` exited 0 during the slice.
- `node --test --test-name-pattern "linked KPI modes" tests/unit/text-layout.test.mjs` passed 1/1. `pnpm test:mcp` passed 5/5.
- `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs -g "authors named chart" --output artifacts/ui/linked-kpi` passed 1/1. The 1280×720 and 1920×1080 VI captures were visually examined.

| Capture | SHA-256 |
| --- | --- |
| `chart-series-vi.png` | `88db8191c2fc0f5c6f203a376700c38d9e37b15287d532f25f7c6a705e04ceef` |
| `chart-series-vi-dark.png` | `e0470472384b011a91b2de235b436ab614db7ec9e9d7685001626a0c64e5c684` |

PowerPoint receives the current KPI as slide text. Recalculation inside PowerPoint, linking to a table or external data source, and independent design review remain open.
