# Repository & Reference Audit

## Inspected Artifacts & References
1. **Repository & Packages**: Inspected `package.json`, `docs/REPOSITORY.md`, `spec/mcp-tools.json`, `packages/{contracts,design-tokens,templates,layout,scene,visuals,quality,service,agent,mcp,renderer,exporter}`.
2. **Private Reference Fixtures**: Inspected `fixtures/private/inventory.json` (3 archives: `reference-0.zip`, `reference-1.zip`, `reference-2.zip`, 18 total slides) and `fixtures/private/reference-1/{data.json,stats.json}`.
   - *Good*: Clear template taxonomy (`title`, `textlist`, `chart_line`, `step_chevrons`, `textBoxGrid`, `textgrid_vertical_icons`, `dashboard`), crisp icon sets.
   - *Limitations*: Static/proprietary JSON schema not directly suited for semantic authoring without SlideForge's measured text and accessibility guardrails.
3. **Less Is More Baseline (`artifacts/pen301-performance-2/slide-01..05.png`, `presenter-view.png`, `Less-Is-More-Performance-2.pptx`)**:
   - **Slide 1 (`Less Is More`)**: Clean minimal Swiss header & footer, unbiased equal boxes for A & B, BUT missing audience question cue on slide, low vertical centering balance, and flat grey rectangles.
   - **Slide 2 (`Too much. Too fast.`)**: Severe visual defect — uses three giant cryptic geometric vector shapes (document mockup, `#` grid, clock) with **zero labels or text**, leaving the audience unable to understand the story (too many facts, speaking too fast, teacher feedback, lesson) without reading notes.
   - **Slide 3 (`One task at a time`)**: Bare dark/grey rectangles joined by thin arrows (`Homework -> Messages -> English -> Review -> Pack bag`). Lacks semantic task icons, lacks status distinction between current focus vs set-aside tasks, and implies a strict pipeline rather than "pick one task and finish it".
   - **Slide 4 (`Keep what matters`)**: Abstract lorem-style grey line bars on the left, tiny beige square on an arrow, and a giant empty bordered box with a yellow circle on the right (`After: one clear idea`). Fails to show the actual communication lesson or the speaker-note question ("What do I want people to remember?").
   - **Slide 5 (`Do less. Do it better.`)**: Small heading and an orphan gold bar floating in 85% empty space above the footer (`Nguyễn Thái Hảo | SE220990`). Weak closing hierarchy.
   - **Presenter View & Notes**: Verified `presenter-view.png` and extracted all 5 verbatim speaker notes & delivery cues from `Less-Is-More-Performance-2.pptx`.

## Root Causes Diagnosed
1. **Disconnected Lucide Icon Engine (`packages/service/src/index.ts`, `packages/contracts/src/commands.ts`, `packages/service/src/groups.ts`)**: `packages/visuals/src/icons.ts` already bundles 2,151 ISC Lucide icons, yet `Studio.searchIcons` hardcoded 3 icons (`circle`, `check`, `diamond`), `smartItemsSchema.icon` rejected Lucide IDs, and `compileGroups` drew 12px primitives.
2. **Missing Compositional Archetypes (`packages/layout/`, `packages/service/`, `packages/visuals/`)**:
   - `stackDiagram` had no `before-after` transformation mode (with directional arrow & emphasis contrast) or `compare-neutral` mode.
   - `headline2` only rendered a 220x8 bar instead of a full editorial statement layout with eyebrow, display headline, supporting message, and anchor pillars (supporting both dark and light modes).
   - `planSlide` did not measure/render `visualData.subtitle` as an optional lead-in prompt/eyebrow/question block.
   - `planGroups` pinned single-row groups to `Math.max(top, 424)`, leaving awkward top/bottom imbalance.
   - `flow_chart` nodes lacked spacious `icon-above` + `status` (`active` vs `planned`) styling for conceptual/study flows.
   - Media templates (`image`, `textgrid_photos`, `collage`) ignored attached `slide.reference.images`.
3. **Stub Agent Skills (`skills/slideforge/*/SKILL.md`, `packages/mcp/src/resources.ts`)**: All 9 existing skills were 8-line generic stubs; `slideforge://skills/{name}` served 3 one-sentence hardcoded strings; no `slide-authoring/` skill hierarchy existed.
4. **MCP Discovery & Critique Gaps (`packages/mcp/src/tools-read.ts`)**: `validate_slide`/`validate_deck` did not attach `critiqueSlideDesign`/`auditDeckPreflight`; `get_template` lacked usage/avoidance guidance; `get_context` lacked icon count and skill entrypoints.
5. **PPTX Export Fidelity Defects (`packages/exporter/src/pptx.ts`)**: SVG `path` icons exported as rectangles (`ShapeType.rect`), 3-point arrowheads exported as `chevron`, and `mark.align` (`middle`/`end`) was ignored in `addText`.
