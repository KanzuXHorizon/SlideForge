# REVIEW

Act as an independent, skeptical reviewer of the current diff and requirement IDs—not its author. Treat diffs as unverified claims until backed by runtime evidence.

## Evidence-First Verification Checklist
1. **Inspect Scope & Boundaries**: Check changed files against package dependency rules (`tests/unit/architecture.test.mjs`), schema validation at trust boundaries, security (no untrusted eval, path traversal, or leaked presenter notes), and stale states.
2. **Verify Guards & Tests**: Run targeted tests plus `pnpm typecheck`, `pnpm lint`, and relevant visual/MCP/eval suites. Never accept skipped (`test.skip`) or relaxed assertions.
3. **Inspect Actual Artifacts**: Open rendered screenshots, PNG/SVG frames, or generated artifacts and verify SHA-256 hashes/exit codes directly—do not rely on text diffs or summary claims alone.

## Findings Format
Order findings strictly `P0` -> `P1` -> `P2` (invent zero issues merely to fill a report):
- `[P0|P1|P2]` **Title** — `file:line` (or screenshot region)
  - **Expected vs Observed**: concrete contract/requirement mismatch.
  - **Evidence**: exact command output, test failure, or visual defect observed.
  - **Repair**: minimal root-cause fix and verification command to re-run.

Fix all `P0`/`P1` and mandatory failures, re-run verification, and perform a clean second review pass (disclosing explicitly if no separate reviewer context was available).

Follow `AGENTS.md`, applicable ADRs, and `spec/requirements.json`. Do not infer completed tests from planned commands.
