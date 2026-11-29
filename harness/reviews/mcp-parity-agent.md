# MCP Protocol, 67-Op Parity, and 32-Scenario Agent Evaluation Review

Reviewed against `spec/requirements.json`, `spec/mcp-tools.json`, `spec/action-parity.json`, `docs/MCP_ACTION_PARITY.md`, and `prompts/REVIEW.md`.

## Verified Scope
- **Shared Action Contract & MCP Server (`MCP-01`, `MCP-02`, `MCP-03`, `ACT-01`)**:
  - Extended `packages/contracts/src/commands.ts` and `packages/model/src/{index.ts,elements.ts}` with strict Zod schemas and pure transitions for all 67 operations in `spec/action-parity.json`, including deck/folder/tag/section/theme ops, element lock/group/align/distribute/layer/crop/asset ops, linked statistics/table/diagram ops, motion track/keyframe ops, sources, and translations.
  - Implemented all 49 tools (22 read + 27 write/job/session), 6 resource templates (`decks/{id}`, `decks/{id}/slides/{slideId}`, `templates/{id}`, `artifacts/{id}`, `skills/{name}`, and revision frames), and all 5 prompts (`create-academic-deck`, `review-slide`, `repair-deck`, `translate-deck`, `motion-review`) in `packages/mcp/src/{server.ts,tools-read.ts,tools-write.ts,resources.ts}`.
  - `pnpm test:mcp` (4/4) verified stdio and loopback Streamable HTTP transports, exact 49-tool registration matching `spec/mcp-tools.json`, full 67-op parity execution through MCP with Studio persistence equivalence, locked-element conflict (`code: 'conflict'`), stale-revision CAS conflict, malformed strict-schema rejection, scoped host approval enforcement, and HTTP bearer token / foreign-origin denial.
- **Autonomous Agent Runtime & Evaluation (`AGT-01`, `AGT-02`, `AGT-03`)**:
  - Added `repairSlideOffline` in `packages/agent/src/repair.ts` (preserving source text, numeric rows, and locked elements) and cancellation support (`signal.cancelled`) in `generateOffline`.
  - `pnpm eval` (`tests/eval/offline-agent.test.mjs` 6/6 + `tests/e2e/offline-agent.spec.mjs` 1/1) verified 6-, 12-, and 20-slide deterministic EN/VI generation, layout repair, and a 32-scenario evaluation suite (`artifacts/eval/offline-eval.json`): **20/20 routine (100.0% >= 90% target)**, **12/12 adversarial/failure-injection**, and **0 unauthorized actions**.

## Executed Commands (Windows)
- `pnpm build` — exit 0
- `pnpm typecheck` — exit 0
- `pnpm lint` — exit 0
- `pnpm test:architecture` — exit 0 (1/1)
- `pnpm test` — exit 0 (22/22)
- `pnpm test:mcp` — exit 0 (4/4)
- `pnpm eval` — exit 0 (6/6 + Playwright 1/1)

## Remaining Scope (Phase 3: G4, G7, G8, G9)
- Studio UI workflows for contextual editing, asset/crop/data editing, 200-slide navigation, dual presenter, a11y, bilingual i18n, and UI-to-MCP parity (`UI-01`..`UI-04`, `UX-05`..`UX-07`, `DATA-01`, `PRES-01`, `MOT-04`, `MOT-05`, `LOC-01`, `LOC-02`, `ACT-02`).
- Exports, PPTX timing/transition subset, offline HTML replay parity, and PPTX/clipboard import (`EXP-01`..`EXP-03`, `MOT-06`, `IMP-03`).
- Security negative tests, cross-platform reliability, performance benchmarks, release hygiene, and clean-checkout `pnpm verify` + `pnpm release:verify` (`SEC-01`, `REL-01`, `REL-02`, `PER-01`, `AUD-01`..`AUD-03`).
