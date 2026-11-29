# Test Evidence

All checks below ran after final code and skill edits and exited 0:

| Command | Scope / Result |
|---|---|
| `pnpm build` | Exit 0 (`tsc -b apps/server apps/cli apps/mcp-server && vite build apps/studio`) |
| `pnpm typecheck` | Exit 0 (`apps/server`, `apps/cli`, `apps/mcp-server`, `tsconfig.studio.json`) |
| `pnpm lint` | Exit 0 (`eslint apps packages tests scripts`) |
| `pnpm test:architecture` | Exit 0 (1/1 passed — dependency boundaries & public index imports) |
| `pnpm test` | Exit 0 (46/46 passed — integration, recovery, backup, native, archive, assets, text-layout, motion, design-tokens) |
| `node --test tests/unit/skill-contracts.test.mjs` | Exit 0 (4/4 passed — skill mirroring, MCP tool name verification, all 9 executable JSON examples validated & rendered, stdio MCP resources & context) |
| `pnpm test:visual` | Exit 0 (`test:text-layout` 28/28, `test:templates` 6/6, Playwright `templates-visual.spec.mjs` 3/3) |
| `pnpm test:motion` | Exit 0 (6/6 passed — 50 motion presets, timelines, chart animation) |
| `pnpm test:mcp` | Exit 0 (4/4 passed — stdio negotiation, 67-op action-parity matrix, scoped host, Streamable HTTP) |
| `pnpm test:export` | Exit 0 (`formats.test.mjs` 2/2, Playwright `export.spec.mjs` 3/3) |
| `pnpm test:i18n` | Exit 0 (`localization.test.mjs` 2/2, Playwright `localization.spec.mjs` 1/1) |
| `pnpm eval` | Exit 0 (`offline-agent.test.mjs` 6/6 incl. 32-scenario autonomy eval, Playwright `offline-agent.spec.mjs` 1/1) |
| `node scripts/run-benchmarks.mjs` | Exit 0 (6/6 decks compiled, `validateDeck.ok === true`, `preflightDeck.ready === true`, `blockingCount: 0`, `warningCount: 0`) |
| `pnpm audit --prod` | Exit 0 (0 known production vulnerabilities) |
| `pnpm doctor` | Exit 0 (`preflight.mjs` + `audit-kit.mjs` PASS) |
