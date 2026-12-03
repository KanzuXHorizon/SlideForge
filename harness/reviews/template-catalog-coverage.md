# Template catalog coverage and selection review

Reviewed 3 December 2026. The registry contains 90 entries: 73 reference templates, 11 extensions and six core templates. The previous full SVG loop covered 84, the theme loop checked English only, and the browser showcase showed 18 per language. Both loops now use the registry. The full browser gallery produces five sheets per language, and each decoded slide must be 1920 × 1080. Reviewed the ten sheets for omissions, copy, visible hierarchy, color and layout similarity. The theme test covers 1,080 default scenes across six themes and two locales.

[Full English and Vietnamese gallery](../../artifacts/visual/full-catalog) · [Existing layout-variant audit](../../artifacts/layout-variant-audit.json)

## Findings and selection

| Finding | Status and selection consequence |
| --- | --- |
| The standard fixture promised a chart but supplied no rows. | Added two illustrative measurements so the preview shows its quantitative capability. Use a dedicated chart template if the comparison is the entire slide. |
| Gantt silently relabeled a 0–100 domain as 0–16 weeks when no unit was supplied. Vietnamese labels also appeared in English. | Removed the implicit conversion and tested W100 and T100. The 16-week showcase now stores weeks directly, preserving relative timing, with Vietnamese task labels. Prefer timeline for milestones and Gantt for overlapping durations. |
| Radial comparison and radial bars share a compiler. The percentage and vertical pictograph pair also share a compiler. Photos and carousel show the same static grid on the sample. | Keep the existing public IDs. Treat each pair as one visual choice in a shortlist unless a capability-specific interaction or input makes the distinction relevant. Different SVG hashes alone cannot prove a meaningful visual difference. |
| Eight default-scene advisories remain. Standard, list, textlist and bilingual trigger bottom-void review in both languages. | These are visible in short-copy examples and remain open for layout review. Keep sparse spacing intentional for live slides, and use a fuller content variant when the deck must stand on its own. |
| Several media templates show placeholder frames because the catalog samples contain no asset. | The full sheets verify those empty states. Prefer an asset-backed review before selecting image, collage, carousel, logo, video or device templates for a deliverable. |
| The world map preview uses regional tiles. | Use it for regional grouping. Use a bar chart or table when exact comparison matters, and require a geographic outline when location or territory is the message. |

Quick selection by task

- Compare named categories with column or bar charts. Use a dot-style comparison when the difference between two values is the message.
- Use a line chart for ordered time observations and a waterfall for changes that reconcile to a total.
- Use a table for precise lookup and KPI cards for a small number of clearly defined values.
- Use an organization chart for reporting hierarchy, a flowchart for decisions and a sequence layout for simple steps.
- Use manifesto for a live single-point slide. Use bilingual when both languages must be visible at once.

Default catalog coverage and supported-variant checks are separate. The ten sheets are default-theme visual evidence. The 1,080-case matrix checks scene diagnostics, and it does not imply that each theme/variant pair has been visually reviewed or compared in PowerPoint.
