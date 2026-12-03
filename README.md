# SlideForge

An independent local-first presentation studio in development. The first checkpoint supports creating a presentation, editing its slide text and numeric chart, saving, reopening and presenting the saved slide. The acceptance plan also covers an MCP server and host, motion, bilingual editing, import and export.

## Run the Studio

With Node.js 22.18+ and pnpm 10.29.2, run `pnpm install --frozen-lockfile` and `pnpm dev`. Open the loopback URL printed by the server. Decks are stored in the local application data directory. Set `SLIDEFORGE_DB` to use a different SQLite file and `SLIDEFORGE_PORT` to use a different port.

Run `pnpm doctor`, `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` and `pnpm test` for the current checks. Install a browser with `pnpm exec playwright install chromium` and run `pnpm test:e2e` after building for the browser journey.

Undo and redo use persisted slide revisions. After building, `pnpm local-data backup <database> <new-file>` creates a validated local snapshot. Use `pnpm local-data restore <snapshot> <new-file>` to recover to a new file, then open it with `SLIDEFORGE_DB`. The destination filesystem needs to support hard links.

Use `pnpm local-data export-native <database> <deck-id> <new-file.slideforge>` to export the supported editable deck data. Use `pnpm local-data import-native <database> <file.slideforge>` to import it. The deck ID appears in the editor URL. The native package contains a deck snapshot. For revision history, use the SQLite backup command.

`pnpm local-data import-raw <database> <local-reference.zip>` imports supported RAW text, notes, chart values and images locally. Open the imported presentation from the library. The command reports which parts it can reconstruct.

The Studio can import a local `.pptx` file, edit supported shapes and chart data, and export editable PPTX, PDF, PNG, SVG and standalone HTML snapshots. Download the fidelity report alongside the export to see its scope. After building, run `pnpm demo` to generate synthetic local samples.

On Windows, run `scripts\start-report-trial.cmd` to open the recurring-report example in a separate local database. See the [Vietnamese and English trial guide](docs/REPORT_TRIAL.md) and [pilot protocol](docs/REPORT_PILOT.md).

`pnpm verify` runs the registered verification commands and writes a commit-bound report to `artifacts/verification/EVAL_REPORT.json`. `pnpm release:verify` also requires a clean checkout. Open mandatory acceptance coverage makes either command exit nonzero.

## Local MCP

After building, configure a trusted host to start `node` with the absolute path to `apps/mcp-server/dist/index.js` and set `SLIDEFORGE_DB` to the Studio database if you use a custom path. The stdio server speaks MCP on stdout. To opt into local Streamable HTTP, configure `SLIDEFORGE_MCP_TOKEN` in your local environment and run `pnpm mcp:http`. The endpoint listens on loopback only and requires that bearer token.

For Codex, register the server with `codex mcp add slideforge --env SLIDEFORGE_MCP_EXPORT_DIR=<absolute-export-directory> -- <absolute-node-executable> <absolute-mcp-entrypoint>`. Quote arguments containing spaces. The optional trusted export directory lets `export_deck` return files you can open after the server stops. For visual review, request `format: "png"`, a single `slideIds` entry, and `inlinePreview: true`. See the [MCP contract](docs/MCP.md) for resource and preview limits.

`pnpm mcp:host <settings.json>` lists tools in an explicit allowlist. Call an allowed tool with `pnpm mcp:host <settings.json> <tool-name> '<arguments-json>'`. An operation marked `approval-required` also needs `--approve`. Use an absolute stdio executable path. HTTP settings refer to a token environment variable by name. Run `pnpm test:mcp` for actual SDK protocol tests.

## First run (Vietnamese)
1. Extract this ZIP into a NEW project folder (e.g. `D:\Projects\SlideForge`). Keep the folder structure. Install/update Codex using its official instructions; confirm it supports Goals. Install a supported Node.js LTS (Node 22 or newer if verified compatible); run `node scripts/preflight.mjs` and `node scripts/audit-kit.mjs` from root. Preflight checks kit contents and original ZIP hashes; it is NOT a product test.
2. Open this directory in Codex, initialize git only after reading `.gitignore`, keep all `fixtures/private` data local. Do not upload the ZIP/repo containing private originals. `GOAL.md` is the canonical Goal; the separately delivered GOAL prompt file has identical text. Paste its one-line `/goal ...` command in a Goal-capable Codex surface (or paste the objective without `/goal` in an existing Goal field). Do not run `/goal` in PowerShell.
3. Codex reads AGENTS.md and follows the gate sequence. Normal product decisions are delegated; explicit permission, spending, secrets or destructive actions are not. Goal completion is evidence-driven, not a timer. If session budget/approval stops work, reopen same project and use `/goal resume` if supported and active, or set the same objective again. It reads durable state, not conversation memory.
4. Follow PLANS for the gates that introduce `pnpm demo`, `pnpm verify` and `pnpm release:verify`.

## Reading order
- `AGENTS.md`: compact repository operating contract; `GOAL.md`: completion objective; `PLANS.md`: execution plan and acceptance checkpoints.
- `docs/PRODUCT.md`, `docs/REPOSITORY.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, `docs/TEMPLATES.md`, `docs/MOTION.md`, `docs/LOCALIZATION.md`, `docs/UI_UX.md`, `docs/AGENT_RUNTIME.md`, `docs/MCP.md`, `docs/EXPORT.md`, `docs/QUALITY.md`, `docs/EVALUATION.md`, `docs/SECURITY.md`, `docs/RESEARCH.md` (load just-in-time). `docs/adr/` contains accepted design decisions and how to revise them.
- `spec/requirements.json` is the machine-readable required local capability registry; `spec/templates.json`, `spec/motion-presets.json`, `spec/tokens.json`, `spec/mcp-tools.json` are original contracts. `spec/schemas/` contains starter JSON Schemas. Implementation may refine schemas through versioned ADR/migrations; no quiet scope reduction.
- `.agents/skills/` are original engineering skills. `skills/slideforge/` are original runtime slide-agent skills. `prompts/` contains execution/review/recovery templates. Read appropriate skill, not all at once.
- `harness/` is persistent evidence and checkpoints. `fixtures/private/` contains the three exact supplied RAW ZIPs for local import tests; `.gitignore` excludes them. `fixtures/public/` contains synthetic test data. The release must omit private fixtures, metadata, thumbnails and assets. `scripts/preflight.mjs` validates this kit. `scripts/check-evidence.mjs` rejects missing/failing/stale-shaped release ledger; it cannot establish truth without running product tests. Implement `pnpm verify` to run actual commands and produce evidence.

## Scope
Feature parity is measured against 73 observed reference entries (including lifecycle/classic roles), plus motion, localization/translation, academic and visual extensions; not a copy of proprietary UI, source or internal formats. Native player supports motion; PPTX requires an explicitly tested supported subset with loss reports. No guarantee that a single agent session completes this large engineering project, that aesthetics exceed all commercial products, or that measured autonomy reaches 90% before testing. Mandatory tests cannot be waived by an aesthetic score.

## V3 audit additions
Read docs/FINAL_AUDIT_V3.md for evidence and limits. The binding refinements are docs/USER_JOURNEYS.md, docs/SLIDE_DESIGN_SYSTEM.md, docs/MCP_ACTION_PARITY.md, spec/layout-rules.json, spec/action-parity.json and fixtures/public/v3-journeys.json. The acceptance IDs are in the registry and current implementation evidence is under harness.
