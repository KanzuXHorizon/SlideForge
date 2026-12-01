# Chart and flowchart design review

Baseline `340a274` used a filled panel for Academic Professional charts, labeled every point on the trend axis, and placed flowchart siblings in input order. The updated theme opens the plotting area. Grid spacing, bar widths, marker hierarchy, and series legends adapt to the space on the slide. Flowchart entry and exit use different treatments, branch labels have their own surfaces, and node order follows the graph.

D3 Scale computes the numeric mapping and readable ticks. Dagre supplies flowchart ranks and minimizes crossings when it orders nodes within a rank. SlideForge uses those positions to emit editable visual objects for its existing renderer and exporters. ELK Layered offers port constraints and compound graph routing, which may be useful for more complex diagrams. Dagre 1.1.5 compiled in this project's NodeNext build. The tested 2.0.4 and 3.1.4 packages produced errors in their published type declarations. [D3 Scale](https://d3js.org/d3-scale) · [Dagre](https://github.com/dagrejs/dagre/wiki) · [ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html)

## Benchmark and rating

| Check | Baseline | Updated |
| --- | ---: | ---: |
| Narrow trend chart with 64 observations | 64 labels and 64 points | 10 spaced labels and 64 points |
| Legend for 12 series in the narrow layout | 5 names displayed | 12 names displayed across rows |
| Connections that change lanes in the reversed-order fixture | 2 | 0 |
| Catalog scenes passing quality checks in Vietnamese and English | 168 of 168 | 168 of 168 |

The implementer scored the sampled chart and flowchart slides **9/20 → 16/20**, with up to five points each for visual hierarchy (3→4), mark and label distinction (3→4), dense data legibility (1→4), and branch readability (2→4). Dense charts can still repeat the theme's six default series colors. Larger flowcharts can still require manual review for routing through crowded lanes. Office controls its own axis spacing and area fill.

## Evidence

- The two baseline regression cases reproduced dense label rendering and crossed lanes. The updated scene and token suites passed 37/37. Export checks passed 4/4, including an authored series color alongside the default theme color.
- `pnpm polish:audit --tag visual-refresh-after` compiled all 84 templates in both languages and saved 24 full-size PNGs. The chart line, area, column, waterfall, donut and flowchart examples were inspected. Compare `artifacts/polish/visual-refresh-before/slides` with `artifacts/polish/visual-refresh-after/slides`.
- Desktop PowerPoint 16.0 opened both chart examples and reported one editable chart on each inspected slide. The line render retained the authored purple, the theme's blue, the empty point at T2, and the zeros at T1 and T4. The area render used the theme's terracotta and displayed the Vietnamese legend. The inspection images and viewer manifests are under `artifacts/polish/visual-refresh-after/powerpoint`.
