# Build log
Starter kit created and preflight is runnable. Application NOT implemented; all release gates pending. Record actual commands/exits/commit/evidence in chronological order. No expected results counted as pass.

## Manual editor checkpoint

- Starter baseline `cf19af1`. Private fixture directory ignored and excluded from the index. Node 22.23.0 and pnpm 10.29.2 on Windows.
- `node scripts/preflight.mjs` and `node scripts/audit-kit.mjs` exited 0. These validate starter contracts. The local preflight checked the three original archive hashes.
- `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` and `pnpm test` exited 0. HTTP integration includes actual process restart. `pnpm test:e2e` exited 0 on Chromium after browser startup issues were fixed and a Windows Edge run passed during implementation.
- `pnpm audit --prod` exited 0. Full audit found one moderate dev-only minimatch advisory. The SQLite Node 22 runtime emits its experimental API warning.
- See `harness/reviews/manual-slice.md` for screenshot hashes, reviewed behavior and limits. CI is configured for Windows and Linux, and the Linux job has not run. The application still has no release candidate. Resume with `pnpm test` and `pnpm test:e2e`.
## Storage recovery checkpoint

- The clean Windows checkout at `5b76413` passed `pnpm install --frozen-lockfile`, lint, typecheck, architecture, integration and Chromium. The checkout was clean after verification.
- `pnpm test` exited 0 with four tests, including legacy migration, history after reopen, foreign database isolation and CLI WAL backup/recovery. `pnpm test:e2e` exited 0 with editor Undo and Redo across reload. See `harness/reviews/storage-recovery.md`.
- Next implement secure ZIP intake, native format and semantic RAW adapters. G1 is open. Linux and full product gates are still pending.
## Native archive and ZIP intake checkpoint

- `pnpm build`, `pnpm test:import` (five tests), `pnpm lint`, `pnpm test:architecture` and `pnpm audit --prod` exited 0. The native CLI roundtrip and all three originals passed the checks described in `harness/reviews/native-archive.md`.
- Next map ordered semantic content and source assets from RAW, with private thumbnail comparisons and native roundtrip. G1 stays open.
