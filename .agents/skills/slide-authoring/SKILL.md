---
name: slide-authoring
description: Authors, validates, renders, visually inspects, and repairs professional 16:9 presentations via SlideForge MCP tools. Use when creating, editing, translating, or exporting presentations.
---
# SlideForge Authoring Playbook

Produce source-grounded, visually compelling 16:9 (1920×1080) presentations quickly and cleanly using SlideForge's semantic MCP tools.

## Author Mode Boundary (Zero Source-Code Reading)

- When the goal is to **create, edit, translate, inspect, or export** a presentation, operate strictly as an MCP client via `slideforge` tools and `slideforge://skills/*` resources.
- **Do NOT read** `packages/*`, `apps/*`, `scripts/*`, or test files to discover schemas, themes, icons, or layout rules. Everything needed is in this playbook, `quick-reference.md` (`slideforge://skills/quick-reference`), and live `get_template` / `get_context` responses.
- Only read codebase source files if an MCP tool returns an internal bug (`local_failure`) that must be debugged or the user explicitly asks to modify SlideForge itself.

## Deck-Thinking Gate (Content Before Templates)

Never open the template gallery before thinking through the content—and never stall a short brief with a 5-question form when sensible defaults can carry it.
- **No Heuristic Shortcuts (AI-First Authoring & Repair)**: Do NOT delegate creative planning, copywriting, or visual repair to `generate_deck` or `repair_slide`—those are deterministic offline fallbacks. Use your full AI reasoning, domain research, bespoke copywriting, `preview_commands` to compare real rendered alternatives, and `export_deck` (`format: "png"`, `inlinePreview: true`) to visually critique and iterate on every slide.

Run this thinking pass first:

### 1. Brief Analysis & Defaults-First Intake
- **Audience & decision**: Identify who is watching/reading and what they must *understand, remember, or decide* after the last slide.
- **Mode (`live_talk` vs `self_reading`)**:
  - `live_talk`: sparse projection anchors (`15–45` words/slide), strong focal points, rich spoken detail in `slide.notes`.
  - `self_reading`: self-contained headlines, explicit axis units/annotations, `split-left` narrative side-trays, and clear decision/risk callouts.
- **Sources & unknowns**: Separate verified facts/metrics from missing or unverified claims. **Never fabricate numbers, ROI, or citations**—if data is missing, rephrase qualitatively or mark it explicitly as pending/target (`kind: "target"`).
- **Defaults-first on short briefs**: If the user omits theme, layout, or slide count, infer appropriate defaults from the brief type and mode, state your assumptions + unknowns concisely, and proceed. Ask bundled clarifying questions (max 3–4) only if a brand logo path, copy lock, or core goal is genuinely ambiguous.
- **Preserve locks**: Keep `lockedElements` and exact-locked titles verbatim; never overwrite user facts.

### 2. Narrative Arc & Multi-Candidate Layout Choreography
- **Consider 2–3 arcs, choose 1 with rationale**: Tailor the progression to the brief (e.g., *Hook → Contrast → Process → Concrete Habit* for live talks; *Progress → Measured Outcomes → Risks/Unknowns → Sign-off* for reports; *Context → Flow/Decision Gate → Trade-offs → Summary* for technical explainers).
- **One job, one takeaway per slide**: Define each slide's `purpose`, single `takeaway`, `evidenceType`, `focalPoint`, `density`, and relation to the previous/next slide.
- **Compare before committing**: When real layout choices exist, compare at least 2–3 distinct archetypes/layouts (e.g. `open-metaphor` vs `bento` vs `priority-focus`, or `chart_line:split-left` vs `chart_column:default`) via `preview_commands` with `renderSlideId` and `previewFormat: "png"` rather than stopping at the first valid option. For a line chart with one statistic linked to a named series, compare `chart-kpi-lead` (statistic first, chart alongside) with `chart-kpi-endpoint` (chart first, annotate the final category using `mode: "value"`). Set the chart's `visualData.valueUnit` and `visualData.sourceLabel`. Choose the layout that makes the takeaway easiest to read at presentation size. Ensure no 3 consecutive slides share the same template or composition fingerprint.

## Fast 5-Turn Execution Protocol

1. **Read once & align**: Use this `SKILL.md` as your primary guide (open `quick-reference.md` / `slideforge://skills/quick-reference` only when you need an uncommon template beyond the 15 core archetypes below), complete the **Pre-Flight Discovery & Brainstorming** gate above, and skip the 16 deep-dive sub-guides unless a specialized edge case applies.
2. **Discover & initialize in parallel**: Call `get_context`, `search_icons` (for needed concepts), and `create_deck` (use `includeCover: false` in `generate_deck` only if generating from outline without a cover) in one turn.
3. **Batch compose atomically**: Build the whole deck in 1–2 `batch_commands` calls with `expectedRevision` and a unique `requestId` (`[A-Za-z0-9_-]{1,80}`). Always supply `notes` and a `brand` / `master` configuration when appropriate.
4. **Review every rendered slide**: Call `validate_deck` for technical checks. Request a PNG for each slide with `format: "png"`, `slideIds: [id]`, and `inlinePreview: true`. Open the PNG resource if needed. Review the images at projection scale and together in deck order. Record each slide's takeaway, first visual focal point, and any defect before final export. Apply this gate to small decks and smoke tests as well. See `visual-quality.md`.
5. **Bounded repair & deliver**: Fix any issue with up to 3 targeted repair passes (`preview_commands` with `renderSlideId` to compare variants safely, then `batch_commands` / `repair_slide`), re-validate, and deliver via `export_deck` or `create_backup` (pass `outputPath` over `stdio` to write directly to disk, or use `artifact.localPath` / retrieve the linked artifact in the same server session).

## Mandatory 10-Stage Workflow

1. **Understand**: Capture audience, expertise, locale (`en-US` / `vi-VN`), exact slide count, source facts, and copy locks; never invent numbers, citations, or grades.
2. **Plan**: Map each slide's communication takeaway, visual relationship, and projection-vs-spoken split before calling write tools.
3. **Discover**: Call `get_context`, `search_icons`, `list_assets`, and `get_template` (for unfamiliar templates) so IDs and capabilities are verified.
4. **Design**: Pick 1 coherent theme family (`theme.brand` + `theme.master` optional) and assign varied, meaning-driven templates + `layout` modes.
5. **Compose**: Write semantic fields via `create_deck`, `batch_commands`, `update_slide`, `update_dataset`, `update_diagram`, `update_notes`, and `upsert_source` with `expectedRevision` + `requestId`.
6. **Validate**: Run `validate_deck` / `validate_slide` and resolve every blocking diagnostic and deck preflight warning.
7. **Render**: Call `export_deck` (`format: "png"`) or `render_slide` at the saved revision and target locale.
8. **Critique**: Visually inspect rendered frames at projection scale for hierarchy, focal balance, whitespace, labels, and contrast.
9. **Repair**: Fix root causes (`switch_template`, `update_slide`, `update_diagram`, `repair_slide`, or `preview_commands`) in at most 3 passes per slide, preserving locks.
10. **Deliver**: Export the revision reviewed slide by slide, keep `notes` presenter-only, and report exact fidelity diagnostics. Treat `generate_deck` output as a draft until the rendered images pass the visual review.

## 6 Built-In Themes

| Theme ID | Surface | Display / Body | Best For |
|---|---|---|---|
| `academic-professional` | Light `#F8F9FA` (cover `#192C48`) | Serif / Sans | Lectures, defense decks, scholarly reports (terracotta `#A83C08` accent) |
| `editorial-premium` | Light `#FAF7F2` (cover `#292524`) | Serif / Sans | Storytelling, essays, leadership narratives (warm ivory, open unboxed plots) |
| `modern-technology` | Light `#F8FAFC` (cover `#0F172A`) | Sans / Sans | Engineering, architecture, SaaS product reviews (cobalt `#1D4ED8`, rounded cards) |
| `scientific-research` | Light `#FFFFFF` (cover `#134E4A`) | Sans / Sans | Lab benchmarks, clinical/empirical plots, dense tables (teal `#0F766E`, crisp rules) |
| `minimal-swiss` | Light `#F7F6F3` (cover `#0A0A0A`) | Sans / Sans | Design critiques, sharp comparisons, modernist keynotes (vermilion `#B91C1C`, 0px radius) |
| `dark-professional` | Dark `#0B1220` (cover `#060B14`) | Sans / Sans | Stage keynotes, projection halls, dark-mode demos (amber `#F59E0B` + cyan `#38BDF8`) |

## Top 15 Core Semantic Archetypes (Zero-Guess Cheat Sheet)

| Template ID | Layout Modes | Key Data Fields | Copy Budgets & Critical Engine Rules |
|---|---|---|---|
| `title` | `default`, `light` | `title`, `body`, `items` (0–4), `reference.images` (0–4) | **Ignores `visualData.subtitle`** (put subtitle in `body`). `rows` must stay empty. Title `<= 72` chars. |
| `headline2` | `default` (dark), `light`, `manifesto` | `title`, `body`, `visualData.subtitle`, `items` (`<= 2`) | `subtitle` = uppercase eyebrow; `manifesto` = 76/92px display + hairline rule. Max 2 anchor items. |
| `section` | `default` | `title`, `body`, `visualData.sectionNumber` | Chapter divider for `>= 6`-slide decks; skip on short 4–5 slide talks. |
| `textBoxGrid` | `default`, `bento` | `title`, `items` (`<= 8`), `visualData.subtitle` | `bento` supports **2–5 items** (item 0 = hero span). `item.title <= 48`, `item.body <= 110`. |
| `textgrid_vertical_icons` | `default`, `open-metaphor`, `bento` | `title`, `items` (`2–6`, with `icon`) | `open-metaphor` supports `<= 4` unboxed items + 72px icon halos; `bento` supports 2–5 items. |
| `textlist` | `default` (`columns: 1..3`, `marker`) | `title`, `items` (`<= 8`) | Scannable bullets (`bullet` \| `number` \| `check`). Keep `<= 90` projection words total. |
| `stackDiagram` | `compare-neutral`, `compare-clean`, `before-after`, `visual-before-after`, `priority-focus`, `default`, `split-left`, `split-right` | `items`, `visualData.visualComparison` | **Exact 2 items** for `compare-*` & `before-after`. **`2–5` items** for `priority-focus` (1 `state: "active"`, set-aside `body <= 48` chars). Never use `default` on 2-item question slides (`BIASED_COMPARISON_ACCENT`). |
| `step_chevrons` / `step_boxes` | `default` | `title`, `items` (`3–6`, optional `icon`) | Linear phases (`item.title <= 40`, `item.body <= 96`). Use `flow_chart` for branching. |
| `flow_chart` | `default`, `split-left`, `split-right` | `visualData.diagram` (`nodes`, `edges`) | Every `role: "decision"` node needs `>= 2` **distinct labeled** outgoing edges. Use `variant: "icon-above"` + `status: "active" \| "planned"` for `<= 5`-node focus flows. |
| `architecture` | `default`, `split-left`, `split-right` | `visualData.diagram` (`role: "api"\|"service"\|"queue"\|"database"\|"decision"`) | Typed nodes + `variant: "service-card"`; every `from`/`to` edge must match existing node IDs. |
| `timeline` | `default`, `split-left`, `split-right` | `visualData.timeline` or `visualData.diagram` | `mode: "proportional"` scales bars by positive `duration` (and `kind: "main" \| "qa"`). Sum must match `totalDuration`! |
| `big-numbers` | `default`, `split-left`, `split-right` | `visualData.metrics` (`label`, `value`, `unit`, `delta`, `baselineValue`, `comparator`, `kind`, `emphasis`) | Never fabricate metrics; mark targets via `kind: "target"` / `baselineValue`. |
| `chart_column` / `chart_line` / `chart_waterfall` / `compare_horizontal_bars` | `default`, `split-left`, `split-right` | `rows` (`<= 6`) or `visualData.categories` + `series` or `waterfall` | `chart_waterfall` starts with `opening`, ends with `total`, omits `value` on `subtotal`/`total`. `compare_horizontal_bars` with 2 `series` renders a Dumbbell chart. |
| `table-v2` | `default`, `split-left`, `split-right` | `visualData.table` (`headers`, `rows`, `align`, `heatmap`, `source: "chart"`) | Use `default` (full width) for wide tables; `source: "chart"` binds rows from `slide.rows`. |
| `image` | `photo-full-bleed`, `photo-split-left`, `photo-split-right`, `split-left`, `split-right`, `default` | `visualData.mediaMeta` (`assetSha256`, `fit: "cover"`, `overlay`, `mask`) | Always import via `import_asset` first; **never reuse** the same non-logo image on 2 slides. |

## Quantitative Quality & 100-Point Rubric Guardrails

Pass `validate_deck` cleanly on the first pass by respecting these exact engine audit thresholds:

- **Zero Blocking Errors (`hardFailures`)**: Never ship `LAYOUT_OVERFLOW`, `SAFE_AREA_VIOLATION`, `TEXT_COLLISION`, `CONTRAST_FAILURE`, `TYPOGRAPHY_FLOOR`, `TRUNCATED_VISUAL_TEXT`, `MISSING_DATA`, `INVALID_DIAGRAM_EDGE`, `INCOMPLETE_DECISION_BRANCHES`, `INVALID_SET_REFERENCE`, `INCOMPLETE_BILINGUAL_COPY`, `INCOMPLETE_COMPARISON`, `UNTRANSLATED_VISUAL_BOILERPLATE` (in `vi-VN`), or `UNRESOLVED_PLACEHOLDER_SLIDE` (`slidePlaceholder`).
- **Deck Rhythm & Composition Diversity**:
  - Never repeat the same `template.id` on **3 consecutive slides** (`CONSECUTIVE_TEMPLATE_REPEAT`).
  - Never repeat the same `(titleZone, surfaceMode, archetype)` composition fingerprint on **3 consecutive body slides** (`MONOTONOUS_COMPOSITION_FINGERPRINT`).
  - Keep boxed-card slides strictly **< 75%** of body slides (`CARD_MONOCULTURE`): mix `open-metaphor`, `priority-focus`, `bento`, `compare-neutral`, `flow_chart`, `chart_*`, `photo-split-*`, and `manifesto`.
  - In `>= 6`-slide decks, keep any single `template:layout` pair at **<= 1/3** of slides (`DOMINANT_TEMPLATE_OVERUSE`).
  - Keep top-left `visualData.subtitle` stacks **< 75%** of slides (`REPETITIVE_SUBTITLE_STACK`); start `>= 3`-slide decks with a cover (`title` / `cover` / `photo-full-bleed`).
- **Per-Slide Copy & Visual Discipline**:
  - Keep `title + body + items` total **<= 90 words** (`DENSE_PROJECTION_COPY`), `title <= 100` chars (`LONG_HEADLINE` >110), and tracking `<= 0.25em` (`EXCESSIVE_LETTER_SPACING`).
  - Never echo the same message across `title`, `body`, and `visualData.subtitle` (`REDUNDANT_COPY` triggers when shared tokens >= 85% of shorter & >= 65% of longer text).
  - Avoid large bordered rectangles with `> 62%` bottom dead space (`UNDERUSED_PANEL`), include speaker `notes` across slides (`NO_SPEAKER_NOTES`), and set `theme.brand` or `theme.master` for 10/10 `brandConsistency`.

## Copy-Paste Minimal `batch_commands` Skeleton

**Critical Payload Gotchas**:
- **`updateVisualData` replaces the entire `slide.visualData` object** (does NOT merge). Always send all needed `visualData` keys together (`subtitle`, `footer`, `metrics`, `timeline`, etc.), or run `updateVisualData` *before* `updateDiagram` / `updateTable` (which merge into `slide.visualData`).
- **Strict ID formats**: `slideId`, `items[].id`, `sectionId`, and `venn.intersections[].setIds[]` MUST be valid RFC 4122 UUIDs (e.g. `11111111-1111-4111-8111-111111111001`); `diagram.nodes[].id`, `timeline.segments[].id`, and `theme.id` are short slugs (`^[A-Za-z0-9:_-]{1,64}$`); `requestId` is `^[A-Za-z0-9_-]{1,80}$`.

```json
{
  "deckId": "<deck-uuid>",
  "expectedRevision": 1,
  "requestId": "compose-01",
  "commands": [
    {
      "operation": "applyTheme",
      "theme": {
        "id": "minimal-swiss",
        "name": "Minimal Swiss",
        "brand": { "organization": "Acme Lab", "logoPlacement": "top-right" },
        "master": {
          "header": { "show": true, "label": "QUARTERLY BRIEF", "style": "minimal", "showProgress": true },
          "footer": { "left": "Acme Lab", "showSlideNumber": true, "showTotalSlides": true },
          "suppressOn": ["cover", "divider", "statement", "photo"]
        }
      }
    },
    { "operation": "switchTemplate", "slideId": "<slide-1-uuid>", "template": { "id": "title" } },
    { "operation": "updateSlide", "slideId": "<slide-1-uuid>", "title": "Clear Concise Title", "body": "Audience context & date", "notes": "Spoken opening cue." },
    { "operation": "addSlide", "slideId": "<slide-2-uuid>", "afterId": "<slide-1-uuid>", "template": { "id": "textgrid_vertical_icons" } },
    { "operation": "setSlideLayout", "slideId": "<slide-2-uuid>", "layout": "open-metaphor" },
    { "operation": "updateSlide", "slideId": "<slide-2-uuid>", "title": "Three Core Takeaways", "body": "", "notes": "Elaborate each beat orally." },
    {
      "operation": "updateSmartItems",
      "slideId": "<slide-2-uuid>",
      "items": [
        { "id": "<uuid-a>", "icon": "lightbulb", "title": "One Clear Idea", "body": "Keep slides focused on one claim." },
        { "id": "<uuid-b>", "icon": "gauge", "title": "Measured Pacing", "body": "Reserve detailed prose for speaker notes." }
      ]
    }
  ]
}
```

## Cinema Motion Choreography (Default for Rich Decks)

After visual inspection passes, elevate static decks into synchronized multi-layer cinema presentations (PowerPoint native Morph/MotionPath/Wipe + 60fps HTML WAAPI) atomically across all slides in 1 `batch_commands` call—or 1 `update_motion` call per slide:
- Batch `{ "operation": "autoChoreograph", "slideId": "<uuid>", "style": "cinema", "trigger": "onEnter", "transition": { "type": "morph", "durationMs": 850, "easing": "ease-in-out", "sharedKeys": ["title"] } }` inside `batch_commands` (or call `update_motion` with `autoChoreograph: "cinema"` / `"subtle"` / `"energetic"`). Leave cover titles (`title`) without entry transitions; link related sequential slides with `sharedKeys: ["title"]`.
- `hub_and_spoke` and `cycle_diagram` auto-generate hub zoom-in, outward connector wipes, glowing signal packets gliding hub → spoke, and staggered spoke reveals; `chart_bar` auto-staggers left-to-right bar growth; card/step slides and freeform `authoring` shape grids auto-stagger item/shape entrances.

## On-Demand Deep-Dive References (Load Only When Needed)

| Guide (`slideforge://skills/<name>`) | Load Only When |
|---|---|
| `quick-reference` | You need the full auto-generated 90-template inventory, schema limits, or theme color hexes |
| `charts` | Building multi-series `chart_*`, `xygraph`, `heatmap`, `radar`, `boxplot`, `histogram`, or `compare_horizontal_bars` |
| `diagrams-and-flows` | Building `flow_chart`, `architecture`, `timeline`, `vennDiagram`, `cycle_diagram`, `gears`, `puzzle`, or `hub_and_spoke` |
| `design-principles` + `images-and-assets` + `export-fidelity` | Choosing an editorial illustration direction, placing vector artwork, animating its semantic parts, or checking PowerPoint fidelity |
| `editorial-beats` | Crafting beat-by-beat narrative slides (split dialogue grids, 3-step narrative + mockup splits, lush photo choice grids, or luxury shadowed stage covers) |
| `brand-and-masters` + `images-and-assets` + `export-fidelity` | Configuring `primaryLogoSha256`/`darkLogoSha256`, cropping photos, or checking PPTX/PDF/HTML fidelity limits |
| `slide-editing` | Modifying an existing deck with `locked` elements or `slidePlaceholder` drafts |
| `presentation-planning` + `copywriting` + `speaker-notes` + `design-principles` + `typography` + `themes-and-colors` + `layout-selection` + `component-catalog` + `icons` + `visual-quality` + `anti-patterns` + `examples` | Optional detailed explanations, anti-yapping copy budgets, and 14 golden JSON recipes (`slideforge://skills/example-<slug>`) |
