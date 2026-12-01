# Dense charts and flowchart label review

The previous design reused six theme colors for datasets of up to twelve series. The grouped column and trend compilers now use the same extended palette as PowerPoint. Dense trends in Studio pair the color of each line with a matching stroke pattern in the legend. The pattern follows the line through gaps and is independent of the assigned color. W3C guidance recommends using visual cues alongside color. [Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) · [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

Flowcharts measure the width of the connector corridor and wrap Vietnamese or English labels into up to three lines. Labels that exceed the space show an ellipsis and still trigger the preflight text truncation error. The exact authored text remains in the document.

## Benchmark and rating

| Check | Baseline `5ff47b7` | Updated |
| --- | ---: | ---: |
| Unique colors in a 12-series chart | 6 | 12 |
| Distinct stroke patterns in a 12-series Studio trend | 1 | 12 |
| Sampled seven-word Vietnamese connector label | One clipped line | All 7 words across 3 lines |
| Catalog quality checks, EN and VI | 168/168 | 168/168 |

Across the six standard themes, the minimum contrast for a default series color against either standard plot surface measured **4.56:1**. The rating is **4/5 for series identification** in the light and dark fixtures and **4/5 for the long connector label** in the five-node fixture. This is an implementer assessment. Several line patterns still look similar at small presentation sizes. Native PowerPoint uses the twelve colors and renders the line patterns as solid strokes. Extremely narrow connector corridors can still shorten a label.

## Evidence

- Both baseline regressions were reproduced. The scene and theme suites passed 39/39 after the change. The export format suite passed 4/4 and verified twelve distinct series colors in native chart XML.
- `pnpm polish:audit --tag dense-visuals` generated the light theme, dark theme, and long Vietnamese label PNGs in `artifacts/polish/dense-visuals/slides/`. All three were visually inspected at 1920×1080.
- PowerPoint 16.0 opened slide 5 of `artifacts/export-slice/trends/trends.pptx`, reported one editable chart, and rendered all twelve series. Render SHA-256 `302daad73c2bc134466d80fc8676f7abfd9aad4b3c0c3a2fdaf82474640b2331`.
