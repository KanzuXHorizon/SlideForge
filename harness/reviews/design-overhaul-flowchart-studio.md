# Studio flowchart authoring review

The Studio flowchart editor updates node labels, descriptions and roles, plus connection endpoints and labels. Removing a node also removes its incident connections from the draft. The existing slide save submits the strict `updateDiagram` command in its revision-checked batch. Existing ordered SmartItems seed an editable chain using the same read helper as the renderer. A graph edit blocks slide navigation while the draft is pending.

Playwright created a decision with labeled Pass and Overflow outcomes and verified the SVG. It reloaded, renamed a branch, checked undo and redo against the rendered SVG, switched the interface to Vietnamese and injected a concurrent revision. The stale save left the draft visible and preserved the newer saved graph. The review rechecked the diff and system behavior in the same agent context.

| Executed check | Result |
| --- | --- |
| `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs -g 'authors and revises'` | Baseline 1 for the missing controls. Implementation 0 after correcting selectors for native comboboxes and passing a string URL to the browser request API. |
| `pnpm build` and `pnpm typecheck` | Both 0 |
| `pnpm lint`, `pnpm test:architecture` and `pnpm test:text-layout` | All 0 |
| `pnpm test:e2e` | 0, four browser tests including the graph journey, keyboard focus, scoped Axe and stale revision protection |
| `pnpm test:i18n` | 0, two unit tests and one browser test |
| `pnpm test:mcp` | 0, four protocol tests including the persisted directed graph and SVG resource |

| Inspected browser capture | SHA-256 |
| --- | --- |
| `artifacts/polish/flowchart-studio/editor-en.png` | `8ef66039ee319dd7a445c3152b3e9fd66e9502a1ecbdff6e8ce8f357ccac8ed6` |
| `artifacts/polish/flowchart-studio/editor-vi.png` | `083a83d1f733d885a2bc8d4938c47631f9cbec9f49e95ab9946175a75b858d2d` |

The UI shows persisted graph changes after Save. Direct manipulation, routing overrides, ports and per-edge motion still need work. The installed Zod package emits harmless Rollup annotation warnings while modules are analyzed. Moving the read helper into a pure module and declaring the contract package side-effect-free kept the production bundle at 257.92 kB, compared with 254.19 kB before the editor.
