# Build log
Starter kit created and preflight is runnable. Application NOT implemented; all release gates pending. Record actual commands/exits/commit/evidence in chronological order. No expected results counted as pass.

## Manual editor checkpoint

- Starter baseline `cf19af1`. Private fixture directory ignored and excluded from the index. Node 22.23.0 and pnpm 10.29.2 on Windows.
- `node scripts/preflight.mjs` and `node scripts/audit-kit.mjs` exited 0. These validate starter contracts. The local preflight checked the three original archive hashes.
- `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` and `pnpm test` exited 0. HTTP integration includes actual process restart. `pnpm test:e2e` exited 0 on Chromium after browser startup issues were fixed and a Windows Edge run passed during implementation.
- `pnpm audit --prod` exited 0. Full audit found one moderate dev-only minimatch advisory. The SQLite Node 22 runtime emits its experimental API warning.
- See `harness/reviews/manual-slice.md` for screenshot hashes, reviewed behavior and limits. CI is configured for Windows and Linux, and the Linux job has not run. The application still has no release candidate. Resume with `pnpm test` and `pnpm test:e2e`.
