# Codex slide visual review

3 December 2026 · DES-01, MCP-01, EXP-01 · targeted sample review

The earlier five-slide MCP smoke passed technical validation, but its second slide placed a short paragraph near the top of a largely empty canvas. The offline generator chose a generic template for body-only input. The authoring workflow now treats generated slides as drafts and requires per-slide visual acceptance, including for smoke tests.

| Slide | Takeaway and focal point | Revision 3 review |
| --- | --- | --- |
| 1 | A 15-minute meeting has a concrete outcome. The cover headline is the first focal point. | Replaced the generic subtitle with the three expected outputs. |
| 2 | Share updates in advance and reserve the meeting for a decision. The paired icons and labels establish the two actions. | Replaced the paragraph with two distinct groups. |
| 3 | Ask, compare, assign. The three numbered steps set the reading order. | Separated step numbers from the 3–9–3 durations. PowerPoint rendered revision 2's large native chevrons with deep left cutouts and low-contrast text. Revision 3 uses step boxes. |
| 4 | The example reserves nine minutes for discussion. The tall middle column is the focal point. | Separated the plot from the takeaway and stated the unit. The PowerPoint chart is editable and its default grid differs from the SlideForge rendering. |
| 5 | Send the question before the meeting and circulate the decision afterward. The closing title leads to the before-and-after pair. | Reviewed the dark close and checked that both actions remain readable. |

The deck was edited entirely via SlideForge MCP. The revision 2 PNGs and revision 3's changed slide were inspected at 1920×1080. PowerPoint 16.0 opened and rendered all five slides at revisions 2 and 3. Pixel comparison confirmed only slide 3 changed between those PowerPoint exports. The revision 3 contact sheet is `artifacts/mcp-design-review/powerpoint-reviewed.png` with SHA-256 `e1fd59f1366f6532fd37c45ad060cf4a8c948719914a0b9942172791083d2462`. The revision 3 deck passes Vietnamese automation with zero warnings and zero blockers. It contains presenter notes on each slide. The mirrored authoring skill and visual-quality guide pass `node --test tests/unit/skill-contracts.test.mjs` (4/4).

This review verified the selected process template in the delivered copy. The native chevron shape discrepancy remains in the exporter. A viewer check is required before reusing that layout for a PPTX with text on the chevrons.
