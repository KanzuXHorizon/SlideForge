---
name: slide-authoring
description: Author, validate, render, visually inspect, and repair professional presentations in SlideForge.
---
# SlideForge Authoring Workflow

Produce source-grounded, visually compelling 16:9 presentations—not generic card grids or technically valid rectangles. Read only the sub-guides needed for the current deck, and never skip visual inspection.

## Mandatory 10-Stage Workflow

1. **Understand**: Extract audience, expertise, language (`en-US` / `vi-VN`), duration, exact slide count (use `includeCover: false` in `generate_deck` or skip extra cover slides when exact N slides are required), rubric, source facts, and exact-vs-flexible copy locks. Distinguish baseline, target, and measured actuals—never fabricate numbers, citations, or grades. See `presentation-planning.md`.
2. **Plan**: Write a semantic `SlideIntent` blueprint before touching tools: narrative arc, slide communication objective, main takeaway, content priority, candidate archetypes with tradeoffs, speaker notes, and delivery cues. Separate projection anchors from spoken prose (`speaker-notes.md`).
3. **Discover**: Call `get_context`, `list_templates`, `get_template`, `list_themes`, `search_icons`, and `list_assets` (via MCP or Studio) to inspect real registered capabilities and schemas. Never guess tool fields or template IDs.
4. **Design**: Choose 1 coherent theme family (`themes-and-colors.md`; custom brand accents derive `accentAccessible` for text while keeping dark ink on bright orange), establish typographic hierarchy (`typography.md`), and assign varied, content-driven layouts (`layout-selection.md`, `design-principles.md`).
5. **Compose**: Build slides through `create_deck`, `create_slide`, `switch_template`, `update_slide`, `update_dataset`, `update_diagram`, `update_notes`, `upsert_source`, and `batch_commands` (`component-catalog.md`). Pass `expectedRevision` and unique `requestId` on every write. Use semantic templates (`stackDiagram`, `flow_chart`, `timeline` with proportional `visualData.timeline`, `big-numbers` with baseline-vs-target `metrics`, `table-v2`, `chart_*`, `textgrid_vertical_icons`, `headline2`) instead of freeform `authoring` unless art direction demands custom shapes.
6. **Validate**: Run `validate_slide` and `validate_deck`. Read both `diagnostics` (structural/geometry/contrast/timeline-sum) and `critique` / `preflight` (hierarchy, `REDUNDANT_COPY`, density, consecutive template repeats, untranslated boilerplate, decision branches, underused panels).
7. **Render**: Call `render_slide` with the intended revision and locale. Read the SVG at the exact URI returned by the tool, or export PNGs via `export_deck` (`format: "png"`).
8. **Critique**: Inspect every rendered slide at projection scale using `visual-quality.md` and `anti-patterns.md`. Check hierarchy, focal point, alignment, icon relevance and halo tints, diagram arrowheads/callouts, whitespace balance (avoid dead containers), and message clarity.
9. **Repair**: Fix weaknesses at the proper source/layout/component level (`switch_template`, `update_slide`, `update_diagram`, `repair_slide`). When choosing between layouts, use `preview_commands` with `renderSlideId` (or Studio's Live Layout Alternatives Preview) to inspect drafts side-by-side before committing. Re-validate and re-render the saved revision.
10. **Deliver**: Export verified outputs (`export_deck` for `pptx`, `pdf`, `svg`, `png`, `html`, or `create_backup` for `.slideforge`), preserve speaker notes privately, and report exact fidelity diagnostics (`export-fidelity.md`).

## Progressive Disclosure Routing

| File | Load When |
|---|---|
| `presentation-planning.md` | Defining narrative arc, audience calibration, source grounding, and slide blueprint |
| `design-principles.md` | Applying 1920x1080 grid, Gestalt grouping, focal point, and whitespace balance |
| `layout-selection.md` | Choosing template IDs and `layout` modes (`bento`, `open-metaphor`, `priority-focus`, `visual-before-after`, `compare-clean`, `manifesto`, `photo-full-bleed`, `photo-split-left`, `photo-split-right`, `split-*`, `before-after`, `compare-neutral`, `light`) |
| `typography.md` | Setting Lora/Inter/JetBrains Mono roles, floors, and Vietnamese diacritics |
| `themes-and-colors.md` | Choosing among the 6 theme families and enforcing WCAG AA contrast |
| `brand-and-masters.md` | Configuring `theme.brand`, `theme.master` headers/progress/3-zone footers, and `masterOverride` |
| `slide-editing.md` | Safely editing existing decks, preserving `locked` elements, splitting/combining slides, and clearing `slidePlaceholder` drafts |
| `component-catalog.md` | Constructing exact `batch_commands` payloads for semantic templates and `visualData` |
| `diagrams-and-flows.md` | Building `flow_chart`, `architecture`, `stackDiagram`, `timeline`, `vennDiagram`, `hub_and_spoke` |
| `icons.md` | Selecting consistent offline Lucide icons via `search_icons` |
| `charts.md` | Choosing and configuring column, bar, line, area, waterfall, scatter, and KPI visuals |
| `images-and-assets.md` | Importing local images via `import_asset` and framing media slides |
| `speaker-notes.md` | Writing spoken scripts, delivery cues, and preserving presenter privacy |
| `visual-quality.md` | Running the 5 validation layers, 7-point render checklist, heuristic deck rubric, and bounded 3-pass inspect-repair loop |
| `export-fidelity.md` | Understanding PPTX/PDF/SVG/PNG/HTML limits and fidelity diagnostics |
| `anti-patterns.md` | Detecting and eliminating AI slop, biased comparisons, and decorative clutter |
| `examples/README.md` | Inspecting executable golden JSON recipes and negative→repaired fixes |

## Non-Negotiable Rules

- Never invent statistics, survey percentages, grades, citations, or personal anecdotes.
- Never paste speech paragraphs onto slides, and never put private delivery cues in audience-facing fields.
- Never claim a deck was visually reviewed unless rendered SVG/PNG output was actually inspected.
- In MCP workflows, access sub-guides via `slideforge://skills/<name>` (e.g. `slideforge://skills/component-catalog`).

## Quick Task Routing

- **New deck**: `presentation-planning.md` → `themes-and-colors.md` → `layout-selection.md` → `component-catalog.md` → `visual-quality.md`
- **Edit or repair existing slide**: `slide-editing.md` → `visual-quality.md` → `anti-patterns.md`
- **Diagrams or charts**: `diagrams-and-flows.md` / `charts.md` + `icons.md` + `images-and-assets.md`
- **Branding, notes, or export**: `brand-and-masters.md` + `speaker-notes.md` + `export-fidelity.md`
