# Editable PowerPoint trend charts

PowerPoint's embedded chart workbook provides an edit path for the underlying series. The Excel chart reference distinguishes gaps, zero values, and connected line segments for empty cells. The SlideForge test uses a genuine zero and an empty cell in the same series so the distinction is visible and verifiable. [Microsoft chart reference](https://support.microsoft.com/en-us/excel/display-empty-cells-null-n-a-values-and-hidden-worksheet-data-in-a-chart)

## Benchmark and rating

| Sample | Baseline `92e1692` | Updated export |
| --- | --- | --- |
| Two-series line with a missing cell and two genuine zeros | Slide shapes | Native line chart and editable workbook |
| Complete one-series area with Vietnamese legend | Slide shapes | Native area chart and editable workbook |
| Line with an authored reference rule | Slide shapes | Slide shapes with a fidelity explanation |
| Multi-series area with a missing cell | Slide shapes | Slide shapes with a fidelity explanation |

Native editability increased from **0/2 to 2/2** in the native-eligible samples. The file inspection passed all **4/4** expected fixture outcomes, including both fidelity fallbacks. The line workbook retains the actual zero and signed observations as numeric cells, with a separate empty observation. Desktop PowerPoint 16.0 showed the gap at T2 and the zeros at T1 and T4. The complete area used the translated series name and displayed the expected fill.

Native charts use the Office chart engine, whose default palette and axis placement can differ from Studio. Reference rules, end labels, unit and source text, focused series, and area charts with gaps or multiple series use editable slide objects. Studio explains this behavior in the selected interface language when exporting PPTX.

## Reproduce

Run `pnpm build` and `node --test tests/export/formats.test.mjs` to generate `artifacts/export-slice/trends/trends.pptx`. Run `scripts/powerpoint-smoke.ps1` with that file, `-ExpectedShape Chart`, and `-SlideNumber 1` or `-SlideNumber 2` to inspect the two native charts. Each Office result recorded one editable chart.

- Slide 1 render SHA-256 `a18e14ce362743fd11c86a192ac2066720bb04cc39299579562fb76024e3f2b5`.
- Slide 2 render SHA-256 `948cc5c5a815e9fd56d473abb5211c4556ade5d0edbaf4d049d7ccb21d86b700`.
