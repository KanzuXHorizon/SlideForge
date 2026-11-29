# Research & provenance — 2026-11-29

## Directly inspected user-provided ZIP archives
The three Beautiful.ai exports are 3 revisions of a six-slide deck. The files are offline data exports, not a source repository or a self-contained rendering engine. `data.json` root keys are `presentation`, `slides`, `assets`, `logos`, `creator`, `offlinePlayerVersion`; package includes `assets/`, `thumbnails/`, `logos/`, `stats.json`. In each export, `presentation.slideRefs` maps IDs to order; slides are keyed by ID. `presentation.theme_*` contains color/style/font/branding settings. Slides contain `template_id`, `states`, `layout` (where present), `slide_notes`, schema/template/text style versions, metadata and thumbnails. In revision (2), observed `offlinePlayerVersion` 1.0.27, slide version 10, migrationVersion 10.03, template version 1, textStylesVersion 2. Assets are keyed entries containing `model` and `files`; inspect actual references rather than inferring extension from filename. The format includes bookkeeping/creator fields that must not be published in fixtures or copied into the new schema.

| Archive | Slides in order | Asset entries | ZIP members (incl. dirs) |
|---|---|---:|---:|
| original | title, textlist, textlist, chart_line, step_chevrons, textBoxGrid | 28 | 39 |
| (1) | title, step_chevrons, textlist, chart_line, step_chevrons, textBoxGrid | 21 | 32 |
| (2) | title, step_chevrons, textgrid_vertical_icons, dashboard, textBoxGrid, dashboard | 30 | 41 |

`states[0]` includes primary element plus optional header/footer/tray/callouts. Dashboard in (2) slide 4 is 12×12 cells `(0,0,8,12)`, `(8,0,4,7)`, `(8,7,4,5)` with Chart, Statistic, TextAndImage; slide 6 has `(0,0,12,8)`, `(0,8,6,4)`, `(6,8,6,4)` with three TextAndImage cells. Chart presets are dashboard variants per plugin documentation. Model supports semantic color tokens, body/header/title/label typography, icon styles, backgrounds, page/brand information. (2) uses Inter and navy #0B2545, orange #F27023, neutral backgrounds #F8F9FA/#EEF2F6. Rebuild an independently named optional academic theme using these user-provided colors and appropriately licensed fonts. Do not assume official university brand authorization.

## Plugin observations
Consulted all five supplied Beautiful.ai skills via their installed resources and called `list_slide_templates` on the live MCP: 73 entries including a placeholder and classic authoring. Called dashboard template detail: element type Dashboard, defaultData, variations, allowColorBackgrounds false, allowColorful true. The documented workflow separates deck outline and theme, placeholders, template/visual selection, model creation, render diagnostics + visual inspection, save/release, deck-level review. Template choice by semantic purpose and content capacity, few repeated neighboring layouts, distinct visuals, explicit chart-data and asset references are useful concepts. The plugin's actual MCP interface supports discover/read/create/update slides/presentations/themes, rendering, asset creation/upload, icon search, examples, lock/progress, editor links, export. This plan adapts the concepts rather than reproducing proprietary field sets, exact UI, skills or internal code. A lock indicator is not concurrency control: SlideForge uses optimistic concurrency plus job leases. SlideForge should also keep failed drafts separate rather than commit a renderer-only pass. User-owned raw ZIPs are interoperability test inputs only; their thumbnail visual reference is not a licensed public design asset. No proprietary renderer, private endpoint, authentication, gallery asset scraping, or account-dependent calls in the new application. The plugin is a reference, not a dependency.

## External technical documentation (verified research, not implementation results)
- OpenAI Codex Goals: https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex — outcome and stopping criteria.
- OpenAI harness engineering: https://openai.com/index/harness-engineering/ — repository legibility, test/observability and feedback as part of the system.
- Long horizon tasks: https://developers.openai.com/blog/run-long-horizon-tasks-with-codex — runbook and persistent task context.
- Iterating development workflows: https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex — AGENTS/plan/evidence workflow.
- Agent improvement loop: https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop — trace/eval/code feedback.
- MCP TypeScript SDK v1: https://ts.sdk.modelcontextprotocol.io/ and v2: https://ts.sdk.modelcontextprotocol.io/v2/ — tools/resources/prompts, stdio and Streamable HTTP. Choose one supported stable release at bootstrap, don't mix imports or assume versions.
- MCP Apps: https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html — UI resources and host capability negotiation; standalone fallback needed.
- ECharts SVG rendering: https://echarts.apache.org/handbook/en/how-to/cross-platform/server/ — SVG chart generation and deterministic static rendering.
- ELK layered layout: https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html — layout and routed edges for graph diagrams.
- Playwright: https://playwright.dev/ — browser automation, snapshots/traces; use for actual UI validation.
- Lucide: https://lucide.dev/ — scalable icon set, ISC license; verify exact icon licenses.
- PptxGenJS: https://jsamuel1.github.io/PptxGenJS/docs/introduction/ — native slide text, shapes, tables, charts, images. Export limitations must be measured, not assumed away.
- OpenAI agent skill guidance: https://developers.openai.com/plugins/build/skills — focused SKILL.md with references.

## Decisions and unknowns
Architecture, tech stack, target counts, tests and product defaults are proposed engineering choices, not Beautiful.ai internals. No existing project source was provided. No implementation, rendering equivalence, import fidelity, benchmark results, PowerPoint interoperability, licensing audit of future dependencies or platform-specific compatibility has been verified yet. Exact current package versions must be checked before implementation. “Better than Beautiful.ai” is a comparative target evaluated against a limited lawful benchmark, not a guaranteed universal claim. “All templates” means coverage of the 73 observed catalog IDs by independent semantic families, not cloning exact designs. Native format remains primary; third-party import best-effort with warnings, not promised round-trip to their service.

## v2 source audit and motion research (2026-11-29)
Reopened each original ZIP in this kit and verified data.json structure. All contain 6 slides; `presentation`, `slides`, `assets`, `logos`, `creator`, `offlinePlayerVersion`. One slide in (2) has `animations: {general: {migrated: true}}`; other two files show no motion-related fields in recursive key scan. This is only evidence of migration metadata, not actual motion behavior, keyframe model or player source. Therefore MOTION is original design, not inferred vendor implementation. `fixtures/private/inventory.json` records hashes, entry counts and template sequence; source files private.

Official research links (verify current versions in G0/G5):
- https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex — outcome, verification, constraints, boundaries, iteration, blocked stop; Goal is bounded thread-scoped state.
- https://openai.com/index/harness-engineering/ — make repo and application legible to agents; verification surfaces.
- https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex — distinct goal/plan/prompt and harness checks.
- https://developers.openai.com/cookbook/articles/codex_exec_plans — living execution plans.
- https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop — traces, eval-driven improvement.
- https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra — concise relevant skills, avoid overlong always-loaded instructions.
- https://developers.openai.com/plugins/concepts/skills — original skills with SKILL.md.
- https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2 — SDK/protocol differences, verify compatible version rather than assume.
- https://modelcontextprotocol.io/specification/ — protocol specification; inspect stable revision.
- https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html — optional sandboxed MCP Apps and non-app fallback.
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API — browser animation playback/timeline, reduced motion.
- https://learn.microsoft.com/en-us/office/open-xml/presentation/working-with-animation — PresentationML transition/timing.
- https://github.com/gitbrent/PptxGenJS — editable export building blocks, verify actual support. Animation issue #327 historically not planned; do not assume API native animation: https://github.com/gitbrent/PptxGenJS/issues/327.

These sources support architecture decisions, not proof that the future app works. No vendor source/skill copied verbatim; observed catalog and user-owned interoperable data are reference.

V3 source-by-source audit, confirmed vs proposed distinction, and official evidence links: FINAL_AUDIT_V3.md.
