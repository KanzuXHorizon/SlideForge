# Semantic Component Catalog

Always inspect `get_template` / `slideforge://templates/{id}` and `get_template_examples` before using an unfamiliar template because templates differ in supported layouts, trays, and dark surfaces. Author only semantic inputs (`title`, `body`, `items`, `rows`, `chartStyle`, `visualData`, `notes`, `motion`)—never write computed scene geometry or layout caches. Pass changes through `batch_commands` or dedicated write tools (`update_slide`, `update_dataset`, `update_diagram`, `update_notes`).

## 0. Complete Template Family Inventory (90 Templates)

- **Chrome & Lifecycle**: Slide Master (`theme.brand`, `theme.master`), `slidePlaceholder` (draft tracking—clear before finalizing), `title`, `cover`, `section`, `headline2`.
- **Text & Collections**: `agenda`, `text`, `textlist`, `list`, `textBoxGrid`, `cards`, `textgrid_vertical_icons`, `icon-grid`, `standard`.
- **Media, People & Brand**: `image`, `photo-full-bleed`/`photo-split-*`, `textgrid_photos`, `collage`, `textgrid_carousel`, `product_laptop`, `video`, `team`, `long_bio`, `user_testimonial`, `logogrid`, `contactus`.
- **KPIs & Dashboards**: `big-numbers`, `action-number`, `dashboard`, `thermometer`, `countdown`, `timer`, `roi_calculator`, `web-view`.
- **Quantitative Charts**: `chart_column`, `chart_bar`, `chart_line`, `chart_area`, `chart_waterfall`, `chart_pie`, `compare_vertical_bars`, `compare_horizontal_bars` (auto-Dumbbell on 2 series), `compare_circles`, `compare_radial_bars`, `compare_vertical_pictograph`, `arrow_bars`, `radial_bar_chart`, `slicechart`, `visual_percentage`, `xygraph`, `world_map`, `wordCloud`.
- **Process & Diagrams**: `step_chevrons`, `step_boxes`, `step_circular`, `sequence`, `flow_chart`, `architecture`, `hub_and_spoke`, `connection_diagram`, `orgchart`, `cycle_diagram`, `stackDiagram`, `pyramid`, `funnel`, `horizontal-funnel`, `target`, `vennDiagram`, `swot_diagram`, `gears`, `puzzle`.
- **Timelines & Project Planning**: `timeline`, `journey`, `gantt_chart`, `kanban`, `horizontal-task-list`, `calendar-month`, `calendar-week`.
- **Academic & Custom Escape Hatch**: `math`, `code`, `research-method`, `citation-list`, `heatmap`, `radar`, `boxplot`, `histogram`, `bilingual`, `academic-poster`; and `authoring` (classic freeform canvas—use ONLY when semantic templates cannot express a bespoke visual composition).

## 1. Core Slide Fields & Group Items (`smartItemsSchema`)

Each item in `updateSmartItems` supports:
- `id`: UUID (`string`)
- `title`: `<= 100` chars
- `body`: `<= 240` chars
- `icon`: optional Lucide ID (`^[a-z0-9-]{1,64}$`), e.g. `"book-open"`, `"gauge"`, `"lightbulb"`
- `badge`: optional short tag (`<= 40` chars), e.g. `"A"`, `"B"`, `"BEFORE"`, `"AFTER"`, `"01"`
- `state`: optional `'default' | 'active' | 'muted' | 'before' | 'after'`
- `accentColor`: optional `#RRGGBB` hex override for per-item card top strip or `open-metaphor` halo accent

## 2. Lead-In Question, Footer & Master Overrides (`updateVisualData`)

- `visualData.subtitle`: measured lead-in prompt, audience question, or eyebrow (on `headline2`, renders as uppercase eyebrow above display title).
- `visualData.footer`: persistent bottom attribution/student ID (`y = 986`, safe-area compliant, overrides master footer left zone).
- `visualData.sourceLabel`: dataset or quotation attribution.
- `visualData.masterOverride`: `{ hideHeader?, hideFooter?, hideLogo?, headerStyle?: 'theme'|'minimal'|'none' }`.
- `visualData.visualComparison`: `{ beforeLines?: 4..14, afterHeadline?, afterIcon? }` for `stackDiagram` + `layout: "visual-before-after"`.
- `visualData.mediaMeta`: `{ assetSha256?, fit?: 'contain'|'cover', overlay?: 'none'|'dark-scrim'|'gradient-bottom'|'gradient-left', mask?: 'none'|'rounded'|'circle', crop?, caption?, alt? }`.

## 3. Major Semantic Archetypes & Payloads

| Archetype | `template` | `layout` | Key Data Fields |
|---|---|---|---|
| Title Cover | `{ "id": "title" }` | `"default"` | `title`, `body`, optional `items` (<=4 cover details), optional `reference.images` |
| Neutral A/B Comparison | `{ "id": "stackDiagram" }` | `"compare-neutral"` or `"compare-clean"` | 2 `items` with equal `badge: "A"` / `"B"`, optional `accentColor`, `visualData.subtitle` |
| Before → After Shift | `{ "id": "stackDiagram" }` | `"before-after"` or `"visual-before-after"` | 2 `items` (`icon`, `badge`) + optional `visualData.visualComparison` |
| Priority Focus Split | `{ "id": "stackDiagram" }` | `"priority-focus"` | 1 active focal item (`state: "active"`) + up to 4 calm set-aside items (keep set-aside `body` <= 48 chars) |
| Open Metaphor Beats | `{ "id": "textgrid_vertical_icons" }` | `"open-metaphor"` | 2–3 unboxed items with soft halo + 72px Lucide icons |
| Asymmetric Bento Grid | `{ "id": "textBoxGrid" }` | `"bento"` | 3 or 4 `items` (1 hero span + asymmetrical secondary tiles) |
| Full-Bleed / Split Photo | `{ "id": "image" \| "title" }` | `"photo-full-bleed"` / `"photo-split-*"` | Verified `mediaMeta.assetSha256`, `fit: "cover"`, `overlay`, `mask` (`title` omits `visualData.subtitle`) |
| Icon Narrative Grid | `{ "id": "textgrid_vertical_icons" }` | `"default"` | 2–6 `items` with semantic Lucide `icon`s |
| Bullet / Number List | `{ "id": "textlist", "columns": 1..3, "marker": "bullet"\|"number"\|"check" }` | `"default"` | `items` |
| Process Chevrons / Cards | `{ "id": "step_chevrons" }` or `{ "id": "step_boxes" }` | `"default"` | 3–6 sequential `items` (with optional `icon`) |
| Directed Flow / Focus | `{ "id": "flow_chart" }` | `"default"` / `"split-*"` | `visualData.diagram` (`nodes` with `role`, `icon`, `variant: "icon-above"`, `status`, `edges`) |
| System Architecture | `{ "id": "architecture" }` | `"default"` / `"split-*"` | `visualData.diagram` (`role: "api"\|"service"\|"queue"\|"database"\|"decision"`) |
| Quantitative Charts & Dumbbell | `{ "id": "chart_column" \| "chart_line" \| "chart_waterfall" \| "compare_horizontal_bars" }` | `"default"` / `"split-*"` | `rows` or `visualData.categories` + `series` (2 series on `compare_horizontal_bars` renders Dumbbell) or `waterfall` |
| KPI Metrics | `{ "id": "big-numbers" }` / `{ "id": "action-number" }` | `"default"` / `"split-*"` | `visualData.metrics` (`label`, `value`, `unit`, `delta`, `context`) |
| Editorial / Manifesto Statement | `{ "id": "headline2" }` | `"default"`, `"light"`, or `"manifesto"` | `title`, `body`, `visualData.subtitle` eyebrow, optional `<= 2` anchor `items` |
| Academic Extensions | `{ "id": "research-method" \| "citation-list" \| "math" \| "code" \| "bilingual" }` | `"default"` / `"split-*"` | `visualData.research`, `citations`, `equation`, `codeBlock`, `bilingual` |
