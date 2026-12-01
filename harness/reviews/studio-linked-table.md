# Studio table editing and linked-data review

This change exercises UI-03, UI-04, DATA-01, ACT-01, EXP-01 and LOC-01. On `746a98c`, the browser test reproduced the absence of a table inspector. The new inspector keeps the active column editable in the narrow panel and supports adding and removing rows or columns and choosing alignment. Authors can use the slide's chart data and return to their original manual cells. PowerPoint's documented table workflow provides a reference for editable cells. [Microsoft PowerPoint table guide](https://support.microsoft.com/en-us/powerpoint/training/add-a-table-to-a-slide)

## Verified behavior

- Playwright created a manual two-column table, linked a named CSV/TSV dataset, edited a source value, undid and redid the edit, reloaded, and returned to the manual table. Chart-linked values remain separate from the manual draft.
- The linked example distinguished zero from a missing observation and displayed the edited decimal as 18,75. MCP exercised the same typed `updateTable` command and verified that the SVG used the linked value.
- Slides display up to eight body rows. A scene test verified the row-count footer and that the last visible row is not styled as the summary if the summary lies beyond the display limit. Saved data retains all rows.
- PPTX writes a native table from the same scene grid used by Studio. The browser inspected its Office XML. Desktop PowerPoint 16.0 opened that same file, reported one editable table, and rendered the expected values, alignment and missing-value dash. PowerPoint stores the visible values as a snapshot. An animated table uses editable slide shapes, with a fidelity diagnostic.

## Benchmark and rating

The test observed **102 ms** from clicking Save to retrieving the updated slide SVG in one Windows Chromium run. This measures the local request and Playwright observation as well as the update. Once linked, the sample required one source edit and zero manual changes to the table.

The sampled workflow scored **86/100** in an implementer review. Navigation and flow 17/20, typography and readability 16/20, hierarchy and alignment 17/20, interaction and feedback 14/15, accessibility 13/15, consistency 9/10. The 1280×720 light and 1920×1080 dark Vietnamese views were visually inspected. Axe reported zero violations in the sampled dark editor. At 1280×720 the lower source grid requires scrolling. Links across different slides and manual assistive-technology review remain open.

## Reproduce

- `pnpm typecheck`, `pnpm build`, and `pnpm lint` passed. Playwright's `edits a table` case passed 1/1, the focused table scene test passed 1/1, and `pnpm test:mcp` passed 5/5.
- `scripts/powerpoint-smoke.ps1 -ExpectedShape Table` on the browser-exported PPTX passed. Its inspected render has SHA-256 `af0a1ad3d1b4521fe2538335aff6d684bb70ccd4a83ee796020bb488ae37e6b5`. Captures and the PPTX are under `artifacts/ui/linked-table/`.
