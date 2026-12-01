# Native line patterns and editorial benchmark review

PowerPoint now uses the same dense line pattern definitions as Studio. The exporter writes DrawingML custom dash stops into each generated native series style. A single solid series and eleven patterned series remain in the same chart object and share its editable workbook. The patch applies to native line charts with seven or more series. PowerPoint controls legend placement and the final stroke rasterization. [Microsoft Learn DrawingML line properties](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.drawing.linepropertiestype?view=openxml-3.0.1) · [DrawingML dash stops](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.drawing.dashstop?view=openxml-3.0.1)

The editorial benchmark uses a distinct synthetic architectural illustration for the second mirrored composition. Both compositions keep a clear focal point, and the different subject on the fourth slide supports the change in pacing. The technical benchmark calls its source timing values illustrative in the slide title.

## Benchmark

| Check | Baseline `7046606` | Updated |
| --- | ---: | ---: |
| Native stroke patterns on the 12-series fixture | 1 | 12 |
| Editable chart objects on that PowerPoint slide | 1 | 1 |
| Editorial deck rubric | 96/100 | 97/100 |
| Editorial duplicate-image warnings | 1 | 0 |
| Mean rubric for the 10-deck corpus | 96.3/100 | 96.4/100 |
| Decks passing preflight | 10/10 | 10/10 |

The rubric is automated. The updated editorial contact sheet and the native PowerPoint chart were visually inspected. Some stroke patterns remain similar when a legend sample is very short.

## Evidence

- The baseline native XML test found zero custom patterns. The updated export format suite passed 4/4 and found eleven distinct custom patterns plus one solid line, with all twelve colors. The smaller two-series chart used its existing solid lines.
- PowerPoint 16.0 reported one editable native chart on slide 5 of the fixture. The rendered data lines and legend used the new patterns. Render SHA-256 `a933bc90f6a83ce7b2ca8aca7d9aa8b6080babea244b2a605b2bd26a1828743b`.
- The benchmark reran in `artifacts/editorial-refresh-benchmark` with the original notes and comparison references. The machine-readable comparison inputs are the summary files in this directory and `artifacts/dense-review-benchmark`.
