# Capability Gap Matrix

| Capability | Baseline State | Implemented State | Engine | MCP | Skill | Export | Status |
|---|---|---|---|---|---|---|---|
| Semantic Icon Registry | Hardcoded 3 icons in `Studio` | 2,151 Lucide icons + EN/VI synonyms | `packages/visuals`, `service` | `search_icons` | `icons.md` | Embedded SVG in PPTX | VERIFIED |
| Neutral & Before/After Comparisons | Unstructured cards or generic stack | `compare-neutral` & `before-after` w/ arrow & contrast | `visuals/diagrams.ts`, `groups.ts` | `update_slide`, `batch_commands` | `layout-selection.md`, `component-catalog.md` | Native shapes + text | VERIFIED |
| Editorial Statement Slides | `headline2` = 220x8 rect | Dark/light statement + eyebrow + body + anchor pillars | `layout`, `compile.ts`, `widgets.ts` | `switch_template` | `layout-selection.md` | Native shapes + text | VERIFIED |
| Lead-in Prompt / Subtitle | Ignored in `planSlide` | Measured `visualData.subtitle` slot | `layout/index.ts`, `compile.ts` | `updateVisualData` | `component-catalog.md` | Native text | VERIFIED |
| Spacious Semantic Flow Nodes | Small boxes / no `icon-above` | `icon-above` cards + `active`/`done`/`planned` status | `visuals/flowchart.ts` | `update_diagram` | `diagrams-and-flows.md` | Shapes + triangles + SVG icons | VERIFIED |
| Media & Shape Image Integration | `shape: 'image'` rendered blank rect | Renders attached `assetSha256` in shapes & media slots | `compile.ts`, `widgets.ts`, `service` | `import_asset` | `images-and-assets.md` | Embedded PNG/JPG/SVG | VERIFIED |
| Agent Skill Hierarchy | 8-line stubs + 3-string MCP resource | Complete `slide-authoring/` (16 entries + 9 JSON examples) | — | `slideforge://skills/*` | `slide-authoring/*` | — | VERIFIED |
| MCP Validation & Discovery | Structural checks only in `validate_*` | Includes `critique`/`preflightDeck` + template guides | `quality`, `templates` | `get_context`, `get_template`, `validate_*` | `visual-quality.md` | — | VERIFIED |
| PPTX Icon & Arrow Fidelity | Rects for icons, chevrons for arrows, left align | Embedded SVG icons, triangle arrows, exact align | — | `export_deck` | `export-fidelity.md` | `pptx.ts`, `structured.ts` | PARTIAL (`PPTX_VIEWER_UNVERIFIED` in Office GUI) |
