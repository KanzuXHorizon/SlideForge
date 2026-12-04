# Chart and KPI composition review

Requirements exercised include DES-01, ACT-02, MCP-01 and EXP-02.

## Workflow and evidence

The MCP stdio test starts from a blank deck and links a single statistic to a named series. It compares KPI-first and final-point annotation previews on the same source revision, checks the returned PNG and canonical SVG, and saves the chosen layout through the existing CAS-protected command. Removing the link produces an actionable critique. The test also opens the PPTX package and verifies the reported chart-shape fallback, measured line wrapping, KPI, and source caption.

Two choices were visually reviewed at 1920×1080. The two synthetic charts use the same values across English and Vietnamese. The Vietnamese sample uses Academic Professional and the English sample uses Dark Professional. These are deliberate controlled examples. They demonstrate the available authoring workflow and renderer, rather than a benchmark of independent model design performance.

| Image in `artifacts/design-composition/` | SHA-256 |
| --- | --- |
| `chart-kpi-lead.png` | `b842c7a5bea793bc14c9f80087589599f6e76a96c1ef740382747421561b4af9` |
| `chart-kpi-endpoint.png` | `edd1d2ff3b2d80c8fef2d69d2f1a50a2f14143e22ec41078dfe8a5b903cb6f50` |
| `dark-en-chart-kpi-lead.png` | `dde764e0de7d0753b58767e52e30db348d672fbcfca2a1275ace1496df20cd5c` |
| `dark-en-chart-kpi-endpoint.png` | `a43ef29c199084760bb58931a8e5cd1fe796a2622a24f25b24b6811836b1978e` |
| `chart-kpi-lead.powerpoint.png` | `97e6ff136ead9e6035ed130e7a60cdfa09abbbfd33fa7c2e2f91dbe186c1f084` |

## Findings and resolution

- The selected statistic and series now share a theme accent. For two-series compositions, the baseline also uses a dashed stroke and matching legend mark. Values, units, categories and source remain readable in the four previews.
- PowerPoint 16.0 initially rewrapped a measured Vietnamese headline over the subtitle. Mark-level PowerPoint text boxes now disable automatic wrapping because the canonical scene has already broken the text into lines. A fresh PowerPoint render of the exported file showed the headline and subtitle separated. The local viewer used a sans-serif fallback for the canonical serif headline.
- The current endpoint composition accepts a single resolved value for the final category of a named line series. The KPI-led variant also supports valid named-series aggregates. Other mixed-component cases remain separately tracked in PLANS.md.

The author reviewed the diff in a separate pass and inspected the four preview images and the resulting PowerPoint frame. No independent reviewer was used. The initial full verifier ran on a dirty working tree at `4c3cf29` and did not produce release acceptance. Local retest logs are under `artifacts/design-composition/`.
