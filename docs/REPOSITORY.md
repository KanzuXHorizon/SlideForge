# Repository map and dependency boundaries

Starter kit intentionally contains specs and scoped boundary files, not dummy application code. G0 creates real package manifests, workspace, CI and tests; implement one slice at a time. Do not create competing frontend/backends or new top-level directories without ADR. Organize by domain; co-locate small unit tests, integration tests in tests/. Each package exposes a narrow public index; deep cross-package imports forbidden. Use dependency graph test (package manifests + TS imports). UI may not access DB or renderer internals; MCP may not access storage directly. No circular dependencies.

| Path | Responsibility | May import (workspace) |
|---|---|---|
| `packages/contracts` | schema, IDs, diagnostics, DTO, revisions | none |
| `packages/model` | native document semantics, migrations, commands | contracts |
| `packages/design-tokens` | role tokens, themes, typography scales | contracts |
| `packages/assets` | safe ingest, license and blob interfaces | contracts |
| `packages/templates` | registry, variants, semantic mappings | contracts, model, design-tokens |
| `packages/layout` | pure constraints, font metrics interface, reflow | contracts, model, templates, design-tokens |
| `packages/scene` | typed resolved primitives, geometry/hit tests | contracts |
| `packages/visuals` | chart/diagram/table compilation and semantic validators | contracts, scene, design-tokens |
| `packages/motion` | time graph, easing, keyframe evaluator, stage reducer | contracts, scene |
| `packages/renderer` | SVG/HTML from scene + evaluated motion | contracts, scene, motion, design-tokens |
| `packages/quality` | semantic/geometry/image/eval diagnostics | contracts, model, scene, motion, layout |
| `packages/storage` | sqlite, assets, revision log, atomic backup | contracts, model, assets |
| `packages/importer` | native and reference adapters, reports | contracts, model, assets |
| `packages/exporter` | PPTX/PNG/SVG/PDF/HTML + fidelity report | contracts, model, scene, motion, renderer, design-tokens |
| `packages/i18n` | ICU-style locale, formatter and translation validation | contracts, model |
| `packages/service` | orchestration, transactions, auth, jobs, caching | above packages |
| `packages/agent` | provider adapter, tools, planning, repair, traces | contracts, service, i18n |
| `packages/mcp` | server/client adapters, resource and tool schema | contracts, service, agent |
| `apps/studio` | editor/library/presenter UI, client of service | contracts, model, design-tokens, scene, motion, renderer, i18n |
| `apps/server` | localhost API, service composition, job worker | service, storage, importer, exporter, agent, mcp |
| `apps/mcp-server` | stdio/HTTP entry, protocol assembly | mcp, service |
| `apps/cli` | diagnostics, demo, export, migrations | service, contracts |

Use adapter injection for font measurement/render worker and chart/diagram compilation in service pipeline; `layout` produces planned slots, visual compiler consumes slots, assembler in service resolves scene; no import cycle. Keep domain/presentation node identity stable. Store SQLite DB and blobs in app data (configurable directory, not source tree), all cache/artifacts/build output ignored. `tests/{unit,integration,e2e,visual,motion,i18n,mcp,export,security,eval,performance}` house shared tests; `fixtures/public` synthetic, `fixtures/private` ignored. `scripts` are cross-platform Node entrypoints. `docs/adr` decision records. `harness` checkpoints/evidence indices; raw logs in ignored artifacts. `.github/workflows` CI Linux and Windows, explicit browser install and frozen lockfile.

The exporter uses the public design token resolver for native chart colors. This keeps the Studio and PowerPoint series palettes aligned.

No blanket file-size cutoff replacing judgement: flag production modules above ~400 lines or functions above ~80 lines for review and extract cohesive responsibility when warranted; generated schemas and data excluded. Prefer small named functions, typed error/result, explicit interfaces at boundaries; no `any`, `@ts-ignore`, suppression without narrow justification. No duplicate utility copies, large inline style piles, 10 variants of same button, silent catch or global event bus. Use one design-token system, one state transition path, one revision authority, one scene compiler. Use lint/format/dependency/unused export and cycle checks with justified exceptions. Do not overengineer microservices or distributed queues for one user. Test business outcomes not implementation trivia. Include index map for agents, maintain ADRs and ownership boundaries.


Review checklist: docs/REVIEW_CHECKLIST.md. Use static analysis plus actual integration checks; do not make artificial LOC-only gates. Generated files must have reproducible generator and source; avoid checking in giant generated boilerplate without purpose. Maintain API/schema drift tests and no production import from fixtures or tests.
