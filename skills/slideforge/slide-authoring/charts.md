# Charts, Data Visualization & Tables

Never force a chart onto a qualitative slide, and never fabricate numbers to populate a chart.

## 1. Analytical Relationship → Chart Selection

| Analytical Purpose | Template | Required Data Structure |
|---|---|---|
| Category comparison | `chart_column` or `chart_bar` | `rows` or `visualData.categories` + `series` |
| 2-series Before/After or Benchmark Gap | `compare_horizontal_bars` | `visualData.categories` + 2 `series` (automatically compiles as a **Dumbbell Chart** with delta column) |
| Trend over continuous time | `chart_line` or `chart_area` | `visualData.categories` + `series` (use `null` for missing periods—never interpolate fake zeros!) |
| Cumulative financial/metric bridge | `chart_waterfall` | `visualData.waterfall` (`opening`, `change`, `subtotal`, `total` in valid order) |
| Part-to-whole (<=5 slices) | `chart_pie` (`chartMode: "donut"`) | `rows` or `series` (avoid if >5 slices or negative values) |
| Correlation / 2D quadrant | `xygraph` | `visualData.points` |
| Distribution / statistical spread | `histogram` / `boxplot` | `visualData.bins` / `visualData.boxes` |
| Matrix / multi-attribute density | `heatmap` / `table-v2` | `visualData.table` (`headers`, `rows`, `align`, `heatmap`) |
| Key measured metrics & baseline-vs-target | `big-numbers` / `action-number` | `visualData.metrics` (`value`, `unit`, `baselineValue`, `comparator`, `kind: "target"\|"actual"\|"baseline"\|"estimate"`, `emphasis: "hero"`) + optional supporting `visualData.table` & `sourceLabel` |

## 2. Chart Integrity & Readability

- **Shared Cartesian scales & zero baseline**: Column, bar, and area charts anchor cleanly to zero; mixed-sign datasets render visible zero baselines.
- **Units & Sources**: Always populate `visualData.valueUnit` (e.g. `"%"`, `"ms"`, `"M USD"`) and `visualData.sourceLabel` on data slides.
- **Line Endpoints & Thresholds**: Use `chartStyle: { showEndLabels: true, focusSeriesIndex: 0, referenceLine: { label: "Target", value: 80 } }` to highlight key series directly instead of forcing eyes to ping-pong to a legend.
- **Open vs Framed Plot Containers**: `editorial-premium`, `scientific-research`, and `minimal-swiss` default to crisp `'open'` plots; `academic-professional`, `modern-technology`, and `dark-professional` default to `'framed'`. Override cleanly via `chartStyle.container` (for 3–4 row `compare_horizontal_bars` Dumbbell charts in `split-*` layouts, `container: "open"` avoids extra vertical box padding; `referenceLine` applies to vertical/line Cartesian charts).
- **Tables**: Format numbers consistently (`align: ['left', 'right', 'right']`), keep first-column labels concise under `split-left`/`split-right` (<= 26–28 chars) to avoid `TRUNCATED_VISUAL_TEXT`, highlight critical rows cleanly via `highlightRow` (0-indexed), enable `summaryRow: true` for bold top-ruled totals on the final row, keep column counts projection-readable (<=5–6 columns), and never dump raw unformatted spreadsheets.
