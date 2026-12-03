# Semantic Layout Selection

Select templates and `layout` modes from content meaning—never pick randomly, and never default every slide to a 3-card grid.

## 1. Content Relationship → Template Matrix

| Content Relationship | Best Template(s) | `layout` Mode | Avoid Using |
|---|---|---|---|
| Opening deck title | `title` (or `cover`) | `default` | `textlist` |
| Editorial full-bleed photo hero | `image` + `visualData.mediaMeta` (`overlay: "gradient-left"`) | `photo-full-bleed` | Giant boxed rectangle obscuring photography |
| Split photography + story | `image` + verified `mediaMeta.assetSha256` (`fit: "cover"`, `mask`) | `photo-split-left` / `photo-split-right` | Uncropped stretched photos inside tiny cards |
| Unbiased A/B comparison (2 equal options) | `stackDiagram` | `compare-neutral` with equal accents, icon treatment, and text hierarchy | Unlabeled cards or biased `stackDiagram` default |
| Before → After transformation | `stackDiagram` | `before-after` or `visual-before-after` | Abstract shapes without text meaning |
| Primary focus + set-aside items (no arrows) | `stackDiagram` (`items` with one `state: "active"`) | `priority-focus` with 2–5 items | Rigid equal 3-card row when only 1 item is priority |
| Open unboxed 3-concept metaphor | `textgrid_vertical_icons` (`items` with `icon`) | `open-metaphor` | Heavy bordered boxes when whitespace elevates clarity |
| Asymmetric Bento grid (3 or 4 items) | `textBoxGrid` / `textgrid_vertical_icons` (`accentColor` opt.) | `bento` | Symmetrical 2x2 boxes on every slide |
| 2–6 narrative beats with clear visual concepts | `textgrid_vertical_icons` or `icon-grid` | `default` | Unlabeled geometric shapes (`shapes` doodles) |
| Sequential steps (linear, 3–6 stages) | `step_chevrons`, `step_boxes`, `sequence` | `default` | `textBoxGrid` (loses order) |
| Directed workflow / branching / focus vs set-aside | `flow_chart` (`variant: "icon-above"` or `"decision"`) | `default`, `split-left`, `split-right` | Bare unstyled rectangle chains without status/icons |
| System topology (API, service, queue, DB) | `architecture` | `default`, `split-left`, `split-right` | Generic bullet list |
| Time-ordered milestones or timed pacing | `timeline` (`visualData.timeline` proportional durations + optional `sidePanel` / `kind: "qa"`) or `gantt_chart` | `default`, `split-left` | `cycle_diagram` or equal-spaced nodes when durations differ |
| Cyclical feedback loop | `cycle_diagram` or `step_circular` | `default` | `step_chevrons` |
| Set overlap / shared scope | `vennDiagram` (explicit `visualData.venn.intersections`) | `default` | Fake overlapping circles without declared intersections |
| Quantitative comparison / ranking | `chart_column`, `chart_bar`, `arrow_bars` | `default`, `split-left`, `split-right` | `chart_pie` for >5 items |
| Trend over time (with optional gaps) | `chart_line`, `chart_area` | `default`, `split-left`, `split-right` | `chart_column` when continuity matters |
| Cumulative bridge (start → +/- → subtotal → total) | `chart_waterfall` (`visualData.waterfall`) | `default`, `split-left`, `split-right` | Standard bar chart |
| Exact multi-attribute matrix | `table-v2` | `default`, `split-left`, `split-right` | Dense multi-line cards |
| Key measured metrics or baseline-vs-target KPIs | `big-numbers` (supports `baselineValue`, `comparator`, `kind`, `emphasis`, + optional `visualData.table`) or `action-number` | `default`, `split-left`, `split-right` | Charts with 1 data point or buried KPI prose |
| Strong closing statement / manifesto | `headline2` (add `items` + `visualData.subtitle`) | `default` (dark), `light` (paper), or `manifesto` (`76px`/`92px` display + hairline rule) | Empty slide with only a 54px title |
| Quotations & attribution | `user_testimonial` | `default` | `textlist` |
| Research protocol summary | `research-method`, `citation-list`, `math`, `code` | `default`, `split-left`, `split-right` | Generic cards |
| Local photo/screenshot showcase | `image`, `textgrid_photos`, `collage`, `product_laptop` | `default`, `split-left`, `split-right` | Decorative shapes pretending to be screenshots |

## 2. Split Layouts (`split-left` / `split-right`) & Canvas Proportions

- **Narrative Side Tray (`~30%` width)**: For charts, tables, diagrams, KPIs, and media (`SPLIT_FRIENDLY_ARCHETYPES`), `layout: "split-left"` places title + narrative explanation in a crisp left column (`x: 80, width: 580` on 1920px—~30% tray, analogous to 300–470px on 1280px) and the visual in a tall right canvas (`x: 700, width: 1140, height: 872`). `split-right` mirrors it. Use left-column headings beside tall or circular diagrams (`cycle_diagram`, `step_circular`, `target`, `pyramid`), keeping narrow headlines concise so they don't wrap into 4 lines.
- **Full-Width Escape**: Remove side trays (`layout: "default"`) for wide multi-column `table-v2` matrices or dense multi-series charts that need horizontal breathing room.
- **Combined Chart + KPI & Portrait Patterns**: Pair a primary chart beside 2–3 summary KPI tiles cleanly via `dashboard` (~8-column chart + ~4-column KPI balance), and favor `user_testimonial`, `long_bio`, or `image` (`photo-split-*`) with large framing over tiny headshots when portraits matter.

## 3. Deck-Level Rhythm Rules

- Never use the same template on **3 consecutive slides** (`auditDeckPreflight` flags `CONSECUTIVE_TEMPLATE_REPEAT`), keep any single body template under roughly **1/3 of a multi-slide deck**, and never repeat the same `(titleZone, surfaceMode, archetype)` composition fingerprint across **3 consecutive body slides** (`MONOTONOUS_COMPOSITION_FINGERPRINT`).
- Avoid Card-Grid Monoculture: do not use multi-card boxes on >=75% of body slides (`CARD_MONOCULTURE`); mix `open-metaphor`, `priority-focus`, `bento`, `photo-split-*`, `chart_*`, `compare-clean`, and `manifesto`.
- When you intentionally reuse a template across non-adjacent slides, change its composition (`split-left` vs `default`, flipped photo side, or varied `items` count) and never reuse the same non-logo photograph across slides.
- Alternate visual density: high-focus statement/question → rich diagram or chart → clean comparison → closing takeaway.
- Start multi-slide decks with `title`/`cover` and close deliberately with `headline2`, `citation-list`, or a clear action summary.

## 4. Ten Spatial Arrangement Archetypes

Use these 10 spatial arrangements to eliminate repetitive "3-box card grid" decks:
1. **Symmetric 50/50 Dual** (`stackDiagram:compare-neutral`, `photo-split-*`): Side-by-side equal weight for unbiased A vs B or photo + story.
2. **Asymmetric Hero 60/40 or 38/62** (`split-left` / `split-right`, `action-number`): Narrow narrative column + dominant visual/KPI stage.
3. **Bento Modular Grid** (`textBoxGrid:bento`, 2–5 items): Hero span (`item[0]`) paired with compact supporting tiles.
4. **Open-Unboxed Metaphor** (`textgrid_vertical_icons:open-metaphor`): Borderless typography + `72px` icon halos over generous paper whitespace.
5. **Horizontal Process Rail** (`step_chevrons`, `step_boxes`): Left-to-right sequential flow with clear directional continuity.
6. **Proportional Timeline / Gantt** (`timeline` proportional, `gantt_chart`): True-scale time bars and milestone markers without fake equal spacing.
7. **Hub-and-Spoke / Topology** (`architecture`, `flow_chart`, `cycle_diagram`): Typed nodes connected by labeled directional edges.
8. **Focal KPI + Context Strip** (`big-numbers`, `action-number`): Oversized metric headline + baseline/target comparison + interpretation.
9. **Data-Plot + Takeaway Tray** (`chart_*` + `split-left` or `dashboard`): Action-titled chart paired with concise bullet/KPI summary.
10. **Full-Bleed Photo + Scrim** (`image:photo-full-bleed`, `headline2:manifesto`): Atmospheric visual peak or bold closing thesis.
