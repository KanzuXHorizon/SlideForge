# Recurring report refresh review

## DATA-01 and MOD-01/02

The regression test initially failed because the service did not recognize the refresh command. `node --test tests/integration/report-source.test.mjs` later exited 0 with two cases. It verified Vietnamese CSV, quoted delimiters and escaped quotes, TSV, reordered and renamed columns, duplicate keys and mappings, invalid numbers, a table blank versus numeric zero, unchanged decimal totals, rollback, stale writes, revision undo, title locks, legacy reopen, and persistence of the source and review choices.

`pnpm build` and the focused Playwright test exited 0. In built Studio, the November demo was copied, the December file changed all three slides, and the prior version reopened with its original headline. Output included an edited next-period deck, a newly reopened Studio view and an actual downloaded PPTX. The reviewer checked the November/December chart, the KPI, the table, the preview and the long Vietnamese headline. The original KPI preview used an empty template panel. The service now routes the bound KPI through the existing single-metric renderer. The main preview scrolls to the affected objects after the dry run.

## ACT-01 and ACT-02

`pnpm test:mcp` exited 0 with five protocol cases. The SDK action-parity test obtained the refresh impact from `preview_commands`, persisted the same typed command through `batch_commands`, and reviewed the contradicted conclusion through the same service. `node scripts/audit-kit.mjs` passed with 71 operations and 49 tools. Lint, typecheck and the architecture test exited 0. This review was a separate local diff and artifact pass.

## EXP-02

The Studio E2E inspected native chart caches and the embedded worksheet for 40, 0 and 50. It checked the corrected title, KPI value, table row, speaker notes and the three-slide fidelity report. PowerPoint 16.0 opened and saved a disposable copy. It wrote 7 to embedded cell B3, previously 0, and the saved chart cache and workbook both contained 7. The smoke script checked the unchanged original export hash and wrote visual and hash evidence. It uses the Office workbook and chart APIs. [Microsoft ChartData.Workbook](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.chartdata.workbook) · [Microsoft Chart.SetSourceData](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.chart.setsourcedata)

## Trial and evidence

The Windows trial opens a separate database. `docs/REPORT_TRIAL.md` describes both languages and failure recovery. The synthetic browser exercise records elapsed time to checked PPTX and the authored actions. It does not supply a human baseline or retention result. `docs/REPORT_PILOT.md` defines the matched-pair baseline, output checks, abandonment and the 3/5 return and 30% median improvement thresholds. A real result requires five eligible people who consent and the next reporting period.

The clean release verifier writes the commit-bound ledger at `artifacts/verification/EVAL_REPORT.json`. Demo files and reviewed screenshots live in `artifacts/report-demo`.
