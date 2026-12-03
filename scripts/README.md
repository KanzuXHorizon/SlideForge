# Executable Harness & Scripts Index

`node scripts/preflight.mjs` checks kit integrity, original fixture hashes and registry shape. `node scripts/check-evidence.mjs [report]` checks release ledger structure, HEAD and evidence hashes; fails until actual implementation has produced complete evidence. Both are real scripts, neither executes future app tests. G0/G8 implement actual `pnpm` commands and secure evidence generation. Never manually fabricate a report to pass structural verification.

V3: `node scripts/audit-kit.mjs` verifies static slot bounds, non-overlap, contrast pairs and operation/tool/requirement mapping. Not real UI/render tests. `check-evidence.mjs` requires tracked clean checkout, exact registry command and designated nonempty evidence artifact; actual runner and independent review remain mandatory.

## Script Directory by Purpose

| Category | Script | Purpose | `package.json` Alias |
|---|---|---|---|
| **Preflight & Contracts** | `preflight.mjs` | Verify starter kit integrity, fixture hashes, and spec registries | `pnpm doctor` |
| **Preflight & Contracts** | `audit-kit.mjs` | Verify slot bounds, contrast ratios, and operation/MCP/requirement parity | `pnpm doctor` |
| **Preflight & Contracts** | `audit-layout-variants.mjs` | Audit template layout variant coverage and geometry rules | — |
| **Preflight & Contracts** | `generate-capability-manifest.mjs` | Regenerate `spec/capability-manifest.json` from engine registries | — |
| **Verification & Release** | `verify.mjs` | Run full multi-gate verification (`build`, `typecheck`, `lint`, unit, E2E, export, security) | `pnpm verify` |
| **Verification & Release** | `verification.mjs` | Shared verification runner helpers and command assertions | — |
| **Verification & Release** | `check-evidence.mjs` | Validate release evidence ledger, SHA-256 hashes, and clean HEAD | — |
| **Verification & Release** | `release-verify.mjs` | Execute full release verification pipeline | `pnpm release:verify` |
| **Verification & Release** | `release-audit.mjs` | Run final release audit and report checks | `pnpm test:release-audit` |
| **Verification & Release** | `polish-audit.mjs` | Run UI/visual polish audit checks | `pnpm polish:audit` |
| **Benchmarks & Evals** | `run-benchmarks.mjs` | Run multi-deck quality/rubric benchmark suite (`artifacts/benchmarks/summary.json`) | — |
| **Benchmarks & Evals** | `benchmark-corpus.mjs` | Generate and score generalization corpus decks | — |
| **Benchmarks & Evals** | `eval-brief-ab.mjs` | Run A/B brief-thinking evaluation (`baseline` vs `upgraded`) | — |
| **Benchmarks & Evals** | `forge-bench.mjs` | Micro-benchmark layout, rendering, and export performance | — |
| **Office & PowerPoint** | `verify-pptx-powerpoint.mjs` | Cross-verify exported `.pptx` slides via PowerPoint render comparison | — |
| **Office & PowerPoint** | `powerpoint-smoke.ps1` | Windows PowerPoint COM export & slide PNG smoke verification | — |
| **Office & PowerPoint** | `powerpoint-playback-smoke.ps1` | Windows PowerPoint COM transition/animation playback smoke test | — |
| **Office & PowerPoint** | `report-office-edit.ps1` | Automate PowerPoint round-trip edit verification on report fixtures | — |
| **Office & PowerPoint** | `build-office-fonts.py` | Build/inspect Office-compatible font metrics and mappings | — |
| **Demo, Trial & Ops** | `demo.mjs` | Generate demo presentations (`artifacts/demo/`) | `pnpm demo` |
| **Demo, Trial & Ops** | `report-demo.mjs` | Generate report source demo fixtures for E2E/export tests | `pnpm demo:report` |
| **Demo, Trial & Ops** | `generate-reference-gallery.mjs` | Render reference template gallery screenshots | — |
| **Demo, Trial & Ops** | `fetch-stock-image.mjs` | Search & download watermark-free CC0/Unsplash/Pexels/Wikimedia photos with SHA-256 metadata | `pnpm image:fetch` |
| **Demo, Trial & Ops** | `mcp-tunnel.mjs` | Launch authenticated MCP Streamable HTTP tunnel | `pnpm mcp:tunnel` |
| **Demo, Trial & Ops** | `report-trial.mjs`, `report-pilot-rehearsal.ps1`, `start-report-trial.cmd` | Run guided pilot/trial workflow rehearsals | — |
