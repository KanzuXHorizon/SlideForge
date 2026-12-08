# SlideForge Quick Reference (Auto-Generated)

Generated directly from SlideForge contracts, design tokens, and template registry. Use alongside `SKILL.md` in Author Mode without reading source files.

## 1. Hard Schema & Projection Budgets

| Field / Constraint | Hard Limit | Recommended Projection Budget |
|---|---|---|
| `slide.title` | `<= 100` chars (warning >110) | `<= 76-80` chars (6-12 high-signal words) |
| `slide.body` | `<= 320` chars | `<= 140-160` chars (distinct context, never echo title) |
| `items[].title` / `items[].body` | `<= 100` / `<= 240` chars (`<= 10` items) | `<= 40-48` / `<= 90-110` chars (set-aside `<= 48`) |
| `items[].badge` | `<= 40` chars | `<= 20` chars (e.g. `A`, `B`, `BEFORE`, `AFTER`, `01`) |
| `rows` (chart dataset) | `<= 6` rows; `label <= 24` chars | `2-6` concise rows with unit in title/subtitle |
| `slide.notes` | `<= 65,000` chars | Spoken prose + pacing cues (never leaked to audience) |
| `visualData.diagram` | `<= 32` nodes, `<= 64` edges | `<= 8` nodes (`icon-above` `<= 5`), `sublabel` 2-6 words |
| `visualData.timeline.segments` | `1-10` segments | Sum of durations must match `totalDuration` |
| Slide projection words | Warning `> 90` words | `<= 75-90` total words across title, body, and items |

- **ID Formats**: `slideId`, `items[].id`, `sectionId`, and `venn.intersections[].setIds[]` must be RFC 4122 UUIDs; `diagram.nodes[].id`, `timeline.segments[].id`, and `theme.id` are slugs (`^[A-Za-z0-9:_-]{1,64}$`); `requestId` is `^[A-Za-z0-9_-]{1,80}$`.
- **`updateVisualData` Semantics**: `updateVisualData` replaces `slide.visualData` wholesale (no shallow merge); combine all `visualData` keys in one call or run it before `updateDiagram` / `updateTable`.
- **Direct Local Export & Batch Motion**: `export_deck` and `create_backup` accept an optional absolute `outputPath` (over stdio) matching the output extension (`.pptx`, `.pdf`, `.html`, `.png`, `.svg`, `.zip` for multi-slide PNG/SVG, `.slideforge` for backup), and the temporary artifact LRU cache holds up to 64 entries. `batch_commands` supports `{ operation: "autoChoreograph", slideId, style?: "cinema"|"subtle"|"energetic", trigger?: "onEnter"|"onClick", transition? }` to choreograph multiple slides atomically in one revision.
- **PNG Exports**: `export_deck` with `format: "png"` outputs a single PNG when `slideIds: [id]`, or a `.zip` archive when exporting multiple slides; `render_slide` always returns a direct SVG frame resource.

## 2. Built-In Themes (6)

| Theme ID | Surface | Display / Body / Mono | Surface & Plot | Primary Colors |
|---|---|---|---|---|
| `academic-professional` | Light | serif / sans / mono | bordered / open | bg `#F8F9FA`, ink `#0B2545`, accent `#A83C08`, cover `#192C48` |
| `editorial-premium` | Light | serif / sans / mono | open / open | bg `#FAF7F2`, ink `#1C1917`, accent `#9A3412`, cover `#292524` |
| `modern-technology` | Light | sans / sans / mono | elevated / framed | bg `#F8FAFC`, ink `#0F172A`, accent `#1D4ED8`, cover `#0F172A` |
| `scientific-research` | Light | sans / sans / mono | open / open | bg `#FFFFFF`, ink `#0F172A`, accent `#0F766E`, cover `#134E4A` |
| `minimal-swiss` | Light | sans / sans / mono | swiss-sharp / open | bg `#F7F6F3`, ink `#111111`, accent `#B91C1C`, cover `#0A0A0A` |
| `dark-professional` | Dark | sans / sans / mono | elevated / framed | bg `#0B1220`, ink `#F1F5F9`, accent `#F59E0B`, cover `#060B14` |

## 3. Complete Template Inventory (90 Templates by Archetype)

### text

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `standard` | `default` | 0 | `title`, `body`, `items`, `rows`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `text` | `default` | 6 | `title`, `body`, `items`, `rows`, `visualData.subtitle`, `visualData.footer` | title<=80 |

### cover

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `cover` | `default` | 0 | `title`, `body`, `items`, `reference.images`, `visualData.footer` | title<=72 |
| `title` | `default`, `light` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.footer` | Ignores visualData.subtitle; place the cover subtitle in slide.body. Supports 0-4 cover detail items and 0-4 reference.images; slide.rows must stay empty. |

### list

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `list` | `default` | 8 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `agenda` | `default` | 8 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `textlist` | `default` | 8 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |

### cards

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `cards` | `default` | 8 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `textBoxGrid` | `default`, `bento` | 8 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | layout: "bento" activates asymmetric hero spans for 2 to 5 items (item 0 is the hero span). |

### icon-grid

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `icon-grid` | `default` | 6 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `textgrid_vertical_icons` | `default`, `open-metaphor`, `bento` | 6 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | layout: "open-metaphor" supports <= 4 unboxed items with soft icon halos. layout: "bento" supports 2 to 5 items with asymmetric hero spans. |

### process

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `process` | `default` | 6 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `step_chevrons` | `default` | 10 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
| `step_boxes` | `default` | 10 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |

### kpi

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `big-numbers` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.metrics`, `visualData.subtitle`, `visualData.footer` | Use visualData.metrics with explicit value, unit, delta, and optional baselineValue, comparator, kind, or emphasis. |
| `action-number` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.metrics`, `visualData.subtitle`, `visualData.footer` | title<=76 |

### media

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `textgrid_carousel` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |
| `textgrid_photos` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | Supports 2-6 example/use-case items with per-item `items[].imageAssetSha256` and `items[].imageMask` (`none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`). |
| `image` | `default`, `split-left`, `split-right`, `photo-full-bleed`, `photo-split-left`, `photo-split-right` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | Requires a verified visualData.mediaMeta.assetSha256 (or reference.images) imported via import_asset. Supports 7 masks (`none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`) on `photo-split-left` / `photo-split-right`. Never reuse the same non-logo image across slides in a deck (DUPLICATE_NON_LOGO_IMAGE). |
| `collage` | `default`, `split-left`, `split-right` | 9 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | 3 or 4 items automatically compose an asymmetric magazine mosaic; 2, 5, or 6 items compose a balanced multi-image grid. |
| `product_laptop` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |
| `contactus` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |
| `long_bio` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |
| `logogrid` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |
| `team` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | Defaults to circular portrait masks (`circle`) when `items[].imageAssetSha256` or `reference.images[]` are supplied. |
| `video` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `reference.images`, `visualData.mediaMeta` | title<=72 |

### statement

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `headline2` | `default`, `light`, `manifesto` | 2 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.sourceLabel`, `visualData.footer` | layout: "default" uses dark cover surface, "light" uses paper surface, and "manifesto" renders ultra-large editorial display + hairline rule. visualData.subtitle renders as an uppercase eyebrow; supports at most 2 anchor items. |
| `user_testimonial` | `default` | 3 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.sourceLabel`, `visualData.footer` | title<=72 |

### divider

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `section` | `default` | 2 | `title`, `body`, `visualData.sectionNumber` | title<=64 |

### chart

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `wordCloud` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `rows` | title<=76 |
| `xygraph` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.points`, `visualData.chartMode`, `visualData.sourceLabel` | title<=76 |
| `arrow_bars` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | title<=76 |
| `radial_bar_chart` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `visual_percentage` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `chart_line` | `default`, `split-left`, `split-right`, `chart-kpi-lead`, `chart-kpi-endpoint` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel`, `visualData.valueUnit`, `linkedStats` | title<=76 |
| `chart_column` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | title<=76 |
| `chart_bar` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | title<=76 |
| `chart_waterfall` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.waterfall`, `visualData.sourceLabel` | visualData.waterfall must start with kind: "opening", end with kind: "total", and omit value on subtotal/total stages. |
| `chart_area` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | title<=76 |
| `chart_pie` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `compare_circles` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `compare_radial_bars` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `compare_vertical_bars` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | title<=76 |
| `compare_horizontal_bars` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.categories`, `visualData.series`, `chartStyle`, `visualData.sourceLabel` | Supplying 2 series in visualData.series + visualData.categories auto-renders a horizontal Dumbbell chart with delta labels. |
| `compare_vertical_pictograph` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `slicechart` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `rows`, `visualData.chartMode`, `visualData.valueUnit`, `visualData.sourceLabel` | title<=76 |
| `world_map` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.regions`, `visualData.sourceLabel` | title<=76 |
| `heatmap` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.categories`, `visualData.series`, `visualData.sourceLabel` | title<=76 |
| `radar` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.categories`, `visualData.series`, `visualData.sourceLabel` | title<=76 |
| `boxplot` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.boxes`, `visualData.sourceLabel` | title<=76 |
| `histogram` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.bins`, `visualData.sourceLabel` | title<=76 |

### diagram

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `vennDiagram` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | Every setId in visualData.venn.intersections must reference an existing items[].id (INVALID_SET_REFERENCE). |
| `swot_diagram` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `pyramid` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `funnel` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `target` | `default`, `split-left`, `split-right` | 5 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `step_circular` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `hub_and_spoke` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `flow_chart` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | Every node with role: "decision" must have >= 2 distinct, labeled outgoing edges (INCOMPLETE_DECISION_BRANCHES). For clean conceptual focus flows (<= 5 nodes), use variant: "icon-above" and status: "active" \| "planned". |
| `timeline` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `visualData.timeline`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | Proportional mode (visualData.timeline.mode: "proportional") requires positive numeric durations on main segments and matching totalDuration (TIMELINE_DURATION_MISMATCH / TIMELINE_SCALE_MISMATCH). Unscaled timelines without durations automatically disclose not-to-time-scale. |
| `cycle_diagram` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `connection_diagram` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `journey` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `orgchart` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `stackDiagram` | `default`, `compare-neutral`, `compare-clean`, `before-after`, `visual-before-after`, `priority-focus`, `split-left`, `split-right` | default:0-4; compare-neutral:2-2; compare-clean:2-2; before-after:2-2; visual-before-after:2-2; priority-focus:2-5; split-left:0-4; split-right:0-4 | `title`, `body`, `items`, `visualData.visualComparison`, `visualData.subtitle`, `visualData.footer` | compare-neutral, compare-clean, before-after, and visual-before-after require exactly 2 populated items. priority-focus requires 2-5 items (mark 1 with state: "active"; keep set-aside item body <= 48 chars). Avoid layout: "default" on 2-item question slides (triggers BIASED_COMPARISON_ACCENT); use compare-neutral instead. |
| `horizontal-funnel` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `sequence` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `gears` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `puzzle` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `items`, `visualData.diagram`, `visualData.venn`, `visualData.subtitle`, `visualData.footer` | title<=76 |
| `architecture` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram`, `visualData.subtitle`, `visualData.footer` | title<=76 |

### widget

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `thermometer` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.metrics` | title<=76 |
| `countdown` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.countdown` | title<=76 |
| `timer` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.countdown` | title<=76 |
| `roi_calculator` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.calculator` | title<=76 |
| `web-view` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.mediaMeta` | title<=76 |

### dashboard

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `dashboard` | `default` | 3 | `title`, `body`, `items`, `rows`, `visualData.subtitle`, `visualData.footer` | title<=80 |

### planning

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `gantt_chart` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.diagram` | title<=80 |
| `calendar-month` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.calendar` | title<=80 |
| `calendar-week` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.calendar` | title<=80 |
| `kanban` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.kanban` | title<=80 |
| `horizontal-task-list` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.kanban` | title<=80 |

### table

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `table-v2` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `rows`, `visualData.table`, `visualData.sourceLabel` | Provide headers and rows in visualData.table; setting source: "chart" binds table rows live from slide.rows. |

### lifecycle

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `slidePlaceholder` | `default` | 4 | `title`, `body`, `visualData.placeholder` | Draft-only template; replace via switch_template or move to trash before delivery (UNRESOLVED_PLACEHOLDER_SLIDE). |

### classic

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `authoring` | `default`, `blank`, `freeform` | 8 | `title`, `body`, `shapes` | Omits the default canvas placeholder automatically whenever shapes, items, or images are authored, or when layout is "blank" or "freeform". |

### academic

| Template ID | Layouts | Max Items | Data Fields | Engine Notes |
|---|---|---|---|---|
| `math` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.equation` | title<=80 |
| `code` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.codeBlock` | title<=80 |
| `research-method` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `visualData.research` | title<=80 |
| `citation-list` | `default`, `split-left`, `split-right` | 8 | `title`, `body`, `visualData.citations` | title<=80 |
| `bilingual` | `default`, `split-left`, `split-right` | 4 | `title`, `body`, `visualData.bilingual` | Requires visualData.bilingual with primaryLocale !== secondaryLocale and populated title/body in both locales (INCOMPLETE_BILINGUAL_COPY). |
| `academic-poster` | `default`, `split-left`, `split-right` | 6 | `title`, `body`, `items`, `visualData.subtitle`, `visualData.footer` | title<=80 |
