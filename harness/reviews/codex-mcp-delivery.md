# Codex MCP delivery review

2 December 2026 · MCP-01, MCP-02, ACT-02 · Windows targeted verification, working tree based on `038bea0`.

An earlier Codex smoke exported valid artifacts, but resource reads failed after the server exited. The server now returns an expiry for temporary resources. In configured stdio sessions, ordinary exports and backups return a local file path. The PNG review option returns an MCP image block without saving a permanent preview file. The CLI sets the destination, and HTTP clients continue to use bounded resources.

- Regression tests first failed on missing expiry and local delivery discovery. After the change, `pnpm build`, `pnpm test:mcp` (6/6), `pnpm lint`, `pnpm typecheck`, `pnpm test:architecture` (1/1), `node --test tests/unit/skill-contracts.test.mjs` (4/4), both starter audit scripts, and `git diff --check` exited 0. The repeat build exposed a string widening error in newer PowerPoint exporter edits. After constraining the existing trend type to `line` and `area`, rebuild, MCP (6/6) and `node --test tests/export/formats.test.mjs` (7/7) passed.
- Codex CLI 0.158.0 app-server called the configured stdio server directly. It validated the existing five-slide Vietnamese deck at revision 1, received five inline PNGs and exported PDF, PPTX and a PNG ZIP. All three local files opened for byte verification after the process exited. The PNG archive contained five frames identical to the visually inspected preview. PowerPoint 16.0 opened the exported PPTX read-only and reported five slides and one native chart on slide four.
- A separate self-review pass checked that export locations are configured at server startup and that HTTP cannot use the stdio location. The new tests cover the portable resource, inline image and local file paths, rejection of incompatible preview parameters, and separate file names on repeat exports.

| Output | SHA-256 |
| --- | --- |
| PDF | `1cfeae5f9e0c0d06dcb34d4e97cd7553d14fc62e16db420dc6dabb84f3801102` |
| PPTX | `d24ce6ba5cdc4f8b823cd50af10c93b44bd5b3d8650ce53980b26f3e5c133eca` |
| PNG ZIP | `c381b43d18c6017eb0febbbd32a8f8a99a3aa7ece2be45b67af4ad0c687f1527` |

An existing hosted SlideForge connector had an unreachable tunnel. This verification used local stdio without a tunnel. Desktop Codex image display and clean-checkout release verification remain outside the recorded results. Restart the slice with `pnpm build` followed by `pnpm test:mcp`.
