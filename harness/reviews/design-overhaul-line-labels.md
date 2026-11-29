# Line chart annotation review

Line and area charts can show measured endpoint labels with localized units, emphasize one series, hide the legend, and overlay a named numerical reference. Studio and MCP use the same revision-checked chart style command. Earlier endpoints include their category and have no leader extending through missing observations. The reference extends the vertical domain when required.

The baseline unit check failed on the absent endpoint label. The revised scene test checks close endpoint values, a trailing and an interior null, authored units, focus emphasis and collision-free label geometry. Studio added, reloaded and removed a reference while retaining the endpoint label. The real MCP SDK wrote the options and read the result through the SVG resource.

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture`, `pnpm test:visual`, `pnpm test:e2e`, `pnpm test:mcp` and `pnpm test:export` exited 0.
- `node scripts/polish-audit.mjs --tag line-annotations` exited 0. A separate visual pass in the same agent context checked the two full-size renders, including the missing 2024 point and the dashed 30 ms reference.

| Inspected render | SHA-256 |
| --- | --- |
| `artifacts/polish/line-annotations/slides/chart_line-en-US.png` | `e404b5a13541fea62519cfcB7d07aab34aca1bde4f463c8693b086580e8dbca0` |
| `artifacts/polish/line-annotations/slides/chart_line-vi-VN.png` | `2199bd617f9bd1e862299ff150351bc926033f4c8511d904629e3eec029f8916` |

Dense series can still exceed available label space. Arbitrary point annotations, multi-series data editing and native PowerPoint line-annotation fidelity remain open.
