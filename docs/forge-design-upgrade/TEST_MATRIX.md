# Test & Verification Matrix

| Suite / Command | Scope | Baseline Result (2026-12-02) | Last Run |
|---|---|---|---|
| `node scripts/preflight.mjs` | Starter kit & registry hashes | PASS (49 reqs, 73 templates, 50 motion, 49 MCP tools) | 2026-12-02 |
| `node scripts/audit-kit.mjs` | Blueprints, contrast pairs, ops | PASS (12 blueprints, 23 pairs, min 5.22) | 2026-12-02 |
| `pnpm typecheck` | All packages + studio TS strict | PASS | 2026-12-02 |
| `pnpm lint` | ESLint across apps/packages/tests/scripts | PASS | 2026-12-02 |
| `pnpm test` | Build + 10 unit/integration suites | PASS (62/62) -> PASS (63/63) | 2026-12-02 |
| `pnpm test:architecture` | Package boundary & index import rules | PASS (1/1) | 2026-12-02 |
| `pnpm test:templates` | Template variants, anti-slop, proportional timeline, EN/VI scenes | PASS (14/14) -> PASS (15/15) | 2026-12-02 |
| `pnpm eval` | Offline agent 6/12/20 + 32-scenario eval + BL-06 exact count/routing + E2E | PASS (8/8) -> PASS (9/9 + 1/1 E2E) | 2026-12-02 |
| `pnpm test:mcp` | MCP stdio + HTTP + action parity | PASS (5/5) | 2026-12-02 |
| `pnpm test:visual` | Text layout + templates + Playwright gallery | NOT RUN YET IN UPGRADE | - |
| `pnpm test:export` | Native/PDF/PNG/SVG/HTML/PPTX formats + E2E | NOT RUN YET IN UPGRADE | - |
| `pnpm verify` / `check-evidence.mjs` | Full milestone verification gate | NOT RUN YET IN UPGRADE | - |
