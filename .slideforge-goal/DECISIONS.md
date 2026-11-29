# Architecture Decisions Ledger

1. **DEC-01 — Preserve Exact 49 MCP Tool Names, 6 Resource Templates, and 5 Prompts**
   - *Context*: `tests/mcp/protocol.test.mjs` and `spec/mcp-tools.json` enforce strict parity across the 49 tools, 6 resource templates, and 5 prompts.
   - *Decision*: Keep all tool/resource/prompt identifiers intact; enrich `get_context`, `get_template`, `validate_slide`, `validate_deck`, `search_icons`, and `slideforge://skills/{name}` payloads and descriptions.
   - *Consequence*: Zero protocol-contract churn while delivering full capability discovery and dynamic skill loading.

2. **DEC-02 — Dual-Location Authoritative `slide-authoring/` Skill Mirror**
   - *Context*: Workspace agents discover `.agents/skills/`, while SlideForge skills live in `skills/slideforge/` and MCP serves `slideforge://skills/{name}`.
   - *Decision*: Author `slide-authoring/` in `skills/slideforge/slide-authoring/` and mirror identically in `.agents/skills/slide-authoring/`, verified by automated contract tests (`skill-contracts.test.mjs`).
   - *Consequence*: Both MCP-connected agents and local workspace agents read identical, schema-verified instructions.

3. **DEC-03 — Reuse Installed `lucide-static` (ISC) Offline Icon Engine**
   - *Context*: `packages/visuals/src/icons.ts` already parses `lucide-static` (2,151 icons, ISC license), while `Studio` and `groups.ts` were still using a 3-icon legacy list.
   - *Decision*: Widen `smartItemsSchema.icon` (preserving `'circle'|'check'|'diamond'` compatibility) and unify icon search and rendering around `packages/visuals/src/icons.ts`.
   - *Consequence*: Zero new dependencies; crisp scalable vector icons across cards, processes, diagrams, and PPTX SVG embeds.

4. **DEC-04 — Single Scene Compiler Authority**
   - *Context*: `packages/service/src/compile.ts` + `packages/layout/` + `packages/visuals/` compile all slides to a canonical `Scene` consumed by SVG, PNG, PDF, HTML, PPTX, Presenter, and Studio.
   - *Decision*: Implement `visualData.subtitle`, `before-after`, `compare-neutral`, `headline2` light/dark, and `icon-above` diagram nodes inside the shared compiler pipeline—never in export-only or benchmark-only branches.
