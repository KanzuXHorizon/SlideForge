# Recurring report refresh review

## DATA-01 and MOD-01/02

The regression test initially failed because the service did not recognize the refresh command. `node --test tests/integration/report-source.test.mjs` later exited 0 with two cases. It verified Vietnamese CSV, quoted delimiters and escaped quotes, TSV, reordered and renamed columns, duplicate keys and mappings, invalid numbers, a table blank versus numeric zero, unchanged decimal totals, rollback, stale writes, revision undo, title locks, legacy reopen, and persistence of the source and review choices.

`pnpm build` and the focused Playwright test exited 0. In built Studio, the November demo was copied, the December file changed all three slides, and the prior version reopened with its original headline. Output included an edited next-period deck, a newly reopened Studio view and an actual downloaded PPTX. The reviewer checked the November/December chart, the KPI, the table, the preview and the long Vietnamese headline. The original KPI preview used an empty template panel. The service now routes the bound KPI through the existing single-metric renderer. The main preview scrolls to the affected objects after the dry run.

## ACT-01 and ACT-02

`pnpm test:mcp` exited 0 with five protocol cases. The SDK action-parity test obtained the refresh impact from `preview_commands`, persisted the same typed command through `batch_commands`, and reviewed the contradicted conclusion through the same service. `node scripts/audit-kit.mjs` passed with 71 operations and 49 tools. Lint, typecheck and the architecture test exited 0. This review was a separate local diff and artifact pass.

## EXP-02

The Studio E2E inspected native chart caches and the embedded worksheet for 40, 0 and 50. It checked the corrected title, KPI value, table row, speaker notes and the three-slide fidelity report. PowerPoint 16.0 opened and saved a disposable copy. It wrote 7 to embedded cell B3, previously 0, and the saved chart cache and workbook both contained 7. The smoke script checked the unchanged original export hash and wrote visual and hash evidence. It uses the Office workbook and chart APIs. [Microsoft ChartData.Workbook](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.chartdata.workbook) · [Microsoft Chart.SetSourceData](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.chart.setsourcedata)

## Trial and evidence

The Windows launcher opened a fresh trial database and displayed the sample and copy controls with browser traffic restricted to loopback. `docs/REPORT_TRIAL.md` describes both languages and failure recovery. The synthetic browser exercise records elapsed time to checked PPTX and the authored actions. The Office rehearsal exited 0 and saved a separate PPTX after changing the chart workbook, title, KPI, and table. Its automated time and edit counts are stored in `artifacts/report-demo/pilot-rehearsal/office-baseline.json`. `docs/REPORT_PILOT.md` defines the human matched-pair baseline, output checks, abandonment and the 3/5 return and 30% median improvement thresholds. A real result requires five eligible people who consent and the next reporting period.

The first release run exposed Chromium's implicit script policy diagnostic in the original manual E2E and a fixture setup timeout under parallel workers. The server now declares the same effective script policy explicitly. Demo generation runs once before the workers start. The complete E2E group then passed 15/15 with CI mode enabled.

### DATA-01 linked objects that share rows

A service regression reproduced a preview that omitted two existing KPIs fed by the report chart's rows. The refreshed preview now lists the named KPIs, linked tables and supported charts affected by the same projection. The service assembles their before/after values after preparing all direct bindings. A chart-linked table retains its legacy binding. The renderer and preview use the same classification for templates with legacy row charts.

`node --test tests/integration/report-source.test.mjs` passed 3/3. The report-specific Playwright suite passed 2/2 in the built Studio. Its added case confirmed KPI values 18 → 4 and 9 → 2 plus the unchanged stored value after closing preview. The reviewed capture is `artifacts/report-demo/dependent-preview.png`. Lint and the architecture test passed.

The clean release verifier writes the commit-bound ledger at `artifacts/verification/EVAL_REPORT.json`. Demo files and reviewed screenshots live in `artifacts/report-demo`.
