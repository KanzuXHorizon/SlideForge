# Template parity matrix & academic extension catalog

The reference catalog contains 73 entries observed via the plugin MCP. IDs in column 1 are observational reference labels only. Implement independently named semantic families and original visual presets. A family can share a compiler with others if every listed variant is genuinely supported and tested, not a renamed duplicate. The 73 entries include classic authoring and placeholder; do not claim 73 distinct visual templates. Item limits below are proposed defaults and warnings, not copied constraints. All templates must support native text, theme, source/notes, deterministic rendering and meaningful responsive editing. Every row has positive fixture, boundary fixture, variant coverage and screenshot. Required native PPTX where feasible, documented per-element fallback otherwise. Every reference ID must map to a working registered variant or explicit non-slide lifecycle role (`slidePlaceholder`).

| Reference ID | Independent capability | Required behavior/test |
|---|---|---|
| big-numbers | KPI grid | 1–6 values, units, delta, negative and zero |
| title | cover | text-only, split image, full-bleed overlay, presenter |
| agenda | agenda | ordered items, times, sections, reflow |
| text | rich text | paragraphs, nested bullets, emphasis, wraps |
| textlist | bullet list | 1–8 items, 1–3 columns, number/check styles |
| textBoxGrid | cards | 1–8 cards, equal/auto-height, add/remove reflow |
| textgrid_vertical_icons | icon grid | 1–6 items, icon labels and descriptions |
| textgrid_carousel | media carousel | 2–8 items, interactive stages and static poster |
| textgrid_photos | image+text grid | 1–6 captioned images, cover/contain/crop |
| image | hero image | full-bleed/contained, caption, contrast overlay |
| collage | collage | 2–9 images, responsive mosaic |
| headline2 | statement | headline, optional quote/photo, varied align |
| section | divider | short heading and section number |
| wordCloud | word cloud | weighted data, deterministic collision-free placement |
| product_laptop | device mockup | original device frame, real screenshot and callouts |
| vennDiagram | Venn | Measured set names and details. A declared two-set intersection uses schematic circles, and other memberships use a labeled list. |
| xygraph | scatter/quadrant | axes/labels, negative values, scatter and 2x2 matrix |
| swot_diagram | SWOT | 4 editable quadrants, hierarchy and reflow |
| thermometer | progress | range 0–100, validate value and label |
| countdown | countdown | time zone, freeze/restart, static export snapshot |
| timer | timer | pause/start/reset, static export snapshot |
| arrow_bars | ranked bars | proportional lengths, labels, values |
| radial_bar_chart | polar chart | categories, legend, scale, data-driven angles |
| pyramid | hierarchy | levels, labels, optional meaningful values |
| funnel | funnel | stages, values, monotonic or explicit warning |
| target | concentric rings | labels/levels, collision handling |
| visual_percentage | pictogram | filled vs empty count, exact number + rounding policy |
| dashboard | dashboard | 12x12 grid, heterogeneous cells, add/reflow, chart+KPI |
| chart_line | line | multi-series, missing data, dates, axis/legend |
| chart_column | column | grouped/stacked, zero baseline, negative bars |
| chart_bar | horizontal bar | grouped/stacked, long labels, negative bars |
| chart_waterfall | waterfall | positive/negative change, subtotal and total |
| chart_area | area | stacked/normal, time series, missing values |
| chart_pie | pie/donut | whole distribution, values, percentages, zero/negative validation |
| gantt_chart | Gantt | start/end, duration, milestone, lanes, date zones |
| compare_circles | proportional circles | area proportional to value, exact labels |
| compare_radial_bars | radial comparison | comparable scales, missing value |
| compare_vertical_bars | vertical comparison | common baseline/scale, labels |
| compare_horizontal_bars | horizontal comparison | common scale, long labels |
| compare_vertical_pictograph | icon comparison | proportional fill, legend and exact values |
| slicechart | segmented ring | meaningful fractions, legend and exact values |
| step_chevrons | chevrons | 2–10 steps, compact rows, optional icons |
| step_boxes | process cards | 2–10 steps, connectors and numbers |
| step_circular | circular steps | 2–8 steps, ordered direction, labels |
| hub_and_spoke | hub/spoke | central node + 2–8 branches, connector routing |
| flow_chart | flowchart | DAG/cycles, decision nodes, labels, edges, ELK |
| timeline | timeline | chronological sorting, same-date events, vertical/horizontal |
| cycle_diagram | cycle | 2–8 nodes, closed directed path |
| connection_diagram | many-to-one | sources/target, direction, labels |
| roi_calculator | calculator | typed formula, units, no eval, division by zero guard |
| journey | journey map | stages, touchpoints, emotions/evidence, responsive |
| contactus | contact | text/link, optional photo; no private demo data |
| long_bio | profile | text+image, multi paragraph and wrap |
| logogrid | logo grid | user-approved/licensed local logos, dedupe, caption |
| team | team | names/roles/portraits with alt text |
| orgchart | hierarchy graph | tree, expand, no collisions, cycle validation |
| video | video | local playback/poster, supported MIME, static warning |
| table-v2 | table | headers, numeric columns, align, pagination/split, heatmap variant |
| slidePlaceholder | draft status | actual lifecycle, replace/retry/cancel; no blank final slide |
| stackDiagram | comparison pillars | 2–4 options, consistent rows, highlight one |
| user_testimonial | quote | quote, attributed source, optional portrait |
| calendar-month | monthly calendar | real month days, locale, timezone, events |
| calendar-week | weekly calendar | day labels, time ranges, events and collisions |
| kanban | kanban | editable status lanes/cards, reflow and reorder |
| horizontal-task-list | tasks | grouped status/tasks, checkbox/percent |
| authoring | classic editor | editable freeform objects, z-order, drag/resize/rotate |
| web-view | web reference | explicit allowlist/consent, sandbox or link/poster offline |
| action-number | single metric | huge number, unit, context, source |
| world_map | geographic map | licensed geometry, ISO region mapping, legend/no fake geodata |
| horizontal-funnel | horizontal funnel | stage-based widths, labels, direction |
| sequence | sequence | ordered nodes/shapes and labels |
| gears | interlocking concepts | original gear metaphor, meaningful labels |
| puzzle | complementary parts | original puzzle paths, labels and proportions |

## Mandatory extra families (beyond observed reference)
- Research workflow: hypothesis, research question, methods (participants/conditions/measures), results+limitations, literature review matrix, study comparison, annotated references and bibliography, claim/evidence/source ledger.
- Academic charts: scatter with trend, histogram, box plot, error bars/CI, radar, heatmap, distribution with missing-data treatment; all typed data, visible units and sources. Distinguish derived statistics and input data. Add accessible table alternative. Don't misuse significance indicators.
- Engineering: architecture/data-flow diagram, UML-like sequence/class/ER diagram, mind map, network graph, annotated screenshot, algorithm pseudocode, syntax-highlighted code and math (safe LaTeX via KaTeX or maintained equivalent, native text fallback), experiment apparatus illustrated using typed shapes.
- Student deck presets: lecture, research presentation, 5-minute seminar, 10-minute defense, capstone, group project, project update, bilingual, poster/portfolio. Presets are narratives+themes, not mere renamed slides. Configurable speaker time and slide count. No invented sources.

## Template registry contract
For each variant define stable id, title, semantic intents, compatible block kinds, content capacity and min readable font, aspect ratios, supported layouts/header/tray/stage/asset capabilities, defaultData, input runtime schema, compiler, visual examples, migration, export capability map. UI + MCP discover from same registry. Test registry coverage automatically against this matrix (store machine-readable expected IDs); fail if missing or same compiler lacks declared behavior. Every sample has one meaningful filled example and at least one supported edge/maximum example; if over capacity issue explicit diagnostic and suggest split. Test adding/removing/reordering one semantic item changes geometry but preserves stable IDs/values. Check theme change and 4:3 variants or explicit unsupported warning. Unsupported template ratios fall back to compatible template with warning, not clipped rendering.
