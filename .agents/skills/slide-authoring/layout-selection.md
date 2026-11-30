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
| Time-ordered milestones | `timeline` or `gantt_chart` | `default`, `split-left` | `cycle_diagram` |
| Cyclical feedback loop | `cycle_diagram` or `step_circular` | `default` | `step_chevrons` |
| Set overlap / shared scope | `vennDiagram` (explicit `visualData.venn.intersections`) | `default` | Fake overlapping circles without declared intersections |
| Quantitative comparison / ranking | `chart_column`, `chart_bar`, `arrow_bars` | `default`, `split-left`, `split-right` | `chart_pie` for >5 items |
| Trend over time (with optional gaps) | `chart_line`, `chart_area` | `default`, `split-left`, `split-right` | `chart_column` when continuity matters |
| Cumulative bridge (start → +/- → subtotal → total) | `chart_waterfall` (`visualData.waterfall`) | `default`, `split-left`, `split-right` | Standard bar chart |
| Exact multi-attribute matrix | `table-v2` | `default`, `split-left`, `split-right` | Dense multi-line cards |
| Key measured metrics | `big-numbers` (2–6) or `action-number` (1 hero) | `default`, `split-left`, `split-right` | Charts with 1 data point |
| Strong closing statement / manifesto | `headline2` (add `items` + `visualData.subtitle`) | `default` (dark), `light` (paper), or `manifesto` (`76px`/`92px` display + hairline rule) | Empty slide with only a 54px title |
| Quotations & attribution | `user_testimonial` | `default` | `textlist` |
| Research protocol summary | `research-method`, `citation-list`, `math`, `code` | `default`, `split-left`, `split-right` | Generic cards |
| Local photo/screenshot showcase | `image`, `textgrid_photos`, `collage`, `product_laptop` | `default`, `split-left`, `split-right` | Decorative shapes pretending to be screenshots |

## 2. Split Layouts (`split-left` / `split-right`)

For charts, tables, diagrams, KPIs, and media (`SPLIT_FRIENDLY_ARCHETYPES`), `layout: "split-left"` places title + narrative explanation in a crisp left column (`x: 80, width: 580`) and the visual in a tall right canvas (`x: 700, width: 1140, height: 872`). `split-right` mirrors it. Use split layouts whenever a chart or diagram needs an explicit interpretive takeaway beside it!

## 3. Deck-Level Rhythm Rules

- Never use the same template on **3 consecutive slides** (`auditDeckPreflight` flags `CONSECUTIVE_TEMPLATE_REPEAT`), and never repeat the same `(titleZone, surfaceMode, archetype)` composition fingerprint across **3 consecutive body slides** (`MONOTONOUS_COMPOSITION_FINGERPRINT`).
- Avoid Card-Grid Monoculture: do not use multi-card boxes on >=75% of body slides (`CARD_MONOCULTURE`); mix `open-metaphor`, `priority-focus`, `bento`, `photo-split-*`, `chart_*`, `compare-clean`, and `manifesto`.
- Alternate visual density: high-focus statement/question → rich diagram or chart → clean comparison → closing takeaway.
- Start multi-slide decks with `title`/`cover` and close deliberately with `headline2`, `citation-list`, or a clear action summary.
