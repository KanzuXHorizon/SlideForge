# Test & Verification Matrix

| Suite / Command | Scope | Final Result (2026-12-02, `3658f8e`) | Last Run |
|---|---|---|---|
| `node scripts/preflight.mjs` | Starter kit & registry hashes | PASS (49 reqs, 73 templates, 50 motion, 49 MCP tools) | 2026-12-02 |
| `node scripts/audit-kit.mjs` | Blueprints, contrast pairs, ops | PASS (12 blueprints, 23 pairs, min 5.22, 69 ops, 22 queries) | 2026-12-02 |
| `pnpm lint` | ESLint across apps/packages/tests/scripts | PASS | 2026-12-02 |
| `pnpm test` | Build + 10 integration/unit suites | PASS (67/67) | 2026-12-02 |
| `pnpm test:visual` | Text layout (45/45) + templates (16/16) + Playwright gallery (3/3) | PASS (45/45 + 16/16 + 3/3 E2E) | 2026-12-02 |
| `pnpm eval` | Offline agent 6/12/20 + 32-scenario eval + KPI/table/count routing + E2E | PASS (9/9 + 1/1 E2E) | 2026-12-02 |
| `pnpm test:mcp` | MCP stdio + HTTP + action parity | PASS (5/5) | 2026-12-02 |
| `pnpm test:export` | Native/PDF/PNG/SVG/HTML/PPTX formats + E2E | PASS (5/5 + 3/3 E2E) | 2026-12-02 |
| `pnpm test:architecture` | Package boundary & index import rules | PASS (1/1) | 2026-12-02 |
| `pnpm test:security` | Archive bounds, SVG/image sanitization, MCP auth, release hygiene | PASS (14/14) | 2026-12-02 |
| Desktop PowerPoint Playback | Live PowerPoint animation & slide transition playback | UNVERIFIED (not installed in environment) | - |
