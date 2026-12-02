# ForgeSlide Architecture Inventory (Observed)

## End-to-End Pipeline
`Generation / Authoring -> Model & Storage -> Layout Planning -> Scene Compilation -> Renderer / Exporter`

1. **Contracts (`packages/contracts/src/`)**:
   - Strict Zod schemas (`commands.ts`, `visuals.ts`, `presentation.ts`, `export.ts`, `motion.ts`, `index.ts`).
   - `generationRequestSchema` takes structured outline (`title`, `subtitle`, `locale`, `slides[]`), NOT raw prose.
   - `visualDataSchema` defines `metrics`, `categories`, `series`, `table`, `diagram`, `waterfall`, `points`, `bins`, `boxes`, `venn`, `equation`, `codeBlock`, `citations`, `research`, `calendar`, `kanban`, `calculator`, `regions`, `countdown`, `mediaMeta`, `masterOverride`, `visualComparison`, `bilingual`.
2. **Design Tokens & Measurement (`packages/design-tokens/src/`)**:
   - `themes.ts`: 6 theme families (`academic-professional`, `editorial-premium`, `modern-technology`, `scientific-research`, `minimal-swiss`, `dark-professional`), `resolveSlideTheme()`, `mixHex()`, `softTint()`, `wcagContrastRatio()`, `chartSeriesColor()`.
   - `index.ts`: `fontkit`-backed `measureText()` and `wrapMeasuredText()` using bundled `@fontsource/inter`, `@fontsource/lora`, `@fontsource/jetbrains-mono` with `Intl.Segmenter('vi', { granularity: 'grapheme' })` and NFC normalization.
3. **Templates (`packages/templates/src/`)**:
   - `catalog.ts`: 73 reference template IDs + 11 extension template IDs + 5 legacy IDs (`templateRegistry`, `describeTemplate()`, `sampleSlideForTemplate()`).
4. **Layout Planning (`packages/layout/src/`)**:
   - `index.ts` (`planSlide`): computes header `title`, `body`, `subtitle`, `layoutMode` (`default` | `split-left` | `split-right`), `contentSlot`, `groups` (`planGroups` in `groups.ts`), `canFit`.
   - Note: `split-left` / `split-right` places the slide title in a narrow 580px side column (`y=168`), whereas `default` places the title at `x=80, y=152, width=1760`.
5. **Visual Compilers (`packages/visuals/src/`)**:
   - `index.ts`: routes non-group templates to `charts.ts`, `tables.ts`, `diagrams.ts`, `widgets.ts`, `kpi.ts`, `bilingual.ts`.
   - `diagrams.ts`: `compileTimeline` (currently fixed equal spacing `stepW`), `compileColumnsDiagram` (`stackDiagram` variants: `compare-neutral`, `compare-clean`, `before-after`, `visual-before-after`, `priority-focus`), `compilePyramidOrFunnel`, `compileTarget`, `compileChevrons`, `compileGearsOrPuzzle`, `compileFlowchart` (Dagre-ranked in `flowchart.ts`).
   - `tables.ts`: `compileTable` (`table-v2`, equal column widths `(slot.width - 48) / cols`), `compileGantt`, `compileCalendarMonth`, `compileCalendarWeek`, `compileKanbanOrTasks`.
   - `kpi.ts`: `compileKpiGrid` (`big-numbers`, `action-number`).
6. **Scene & Quality (`packages/scene/src/`, `packages/quality/src/`)**:
   - `scene`: typed `Scene` (1920x1080) and `Mark` primitives (`rect`, `ellipse`, `line`, `text`, `polygon`, `path`, `image`), `markBounds()`, `inspectTextGeometry()`.
   - `quality/index.ts`: `validateSlideQuality()`, `inspectSceneQuality()` (safe area, text collision, typography floors, WCAG contrast).
   - `quality/audit.ts`: `critiqueSlideDesign()`, `auditDeckPreflight()`, `RubricScore` heuristic scorer, anti-slop checks (`UNDERUSED_PANEL`, `EXCESSIVE_LETTER_SPACING`, `BIASED_COMPARISON_ACCENT`, `CARD_MONOCULTURE`, `MONOTONOUS_COMPOSITION_FINGERPRINT`).
7. **Service Authority (`packages/service/src/`)**:
   - `index.ts` (`Studio`): single transaction/CAS/revision/history/undo/redo authority backed by `packages/storage` (SQLite).
   - `compile.ts` (`compileSlide`): compiles `Slide` -> `Scene`, applies theme, brand logo, master header/progress bar/3-zone footer, groups/visuals/charts, linked stats.
8. **Renderer & Exporters (`packages/renderer/src/`, `packages/exporter/src/`)**:
   - `renderer/index.ts`: `renderSvg(scene)` embeds WOFF2 fonts via `embeddedTypography()` and renders all `Mark` primitives.
   - `exporter/rendered.ts`: headless Chromium (`printSlides` for PNG/PDF, `htmlSlides` for offline HTML player).
   - `exporter/pptx.ts`: `PptxGenJS` OOXML exporter (editable shapes, tables, native charts/workbooks, notes, `<p:timing>` sequence).
9. **Agent & MCP (`packages/agent/src/`, `packages/mcp/src/`, `skills/slideforge/`)**:
   - `agent/index.ts`: `generateOffline(studio, input)` (always creates a separate cover slide + 1 slide per outline item; rotates templates across `open-metaphor`, `bento`, `compare-neutral`, `chart_column`, `manifesto`).
   - `agent/repair.ts`: `repairSlideOffline()` (tries `split-left` then fallback templates).
   - `mcp/`: 49 tools + 6 resources + 5 prompts over stdio / Streamable HTTP.
   - `skills/slideforge/slide-authoring/` mirrored identically to `.agents/skills/slide-authoring/`.
