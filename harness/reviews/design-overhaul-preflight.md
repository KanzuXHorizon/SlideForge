# Design preflight and Studio caption review

The changed slice contributes to DES-01, VIS-03, LOC-02 and the Studio navigation journey. The baseline was `b0d4e1e`. The review used a separate diff and runtime pass in the same agent context.

## Findings and repairs

- The previous critique and deck preflight could produce a perfect aesthetic score from the absence of a small set of diagnostics. Both HTTP responses now include `designReview: "heuristic-unreviewed"`. The deck retains `ready` for technical preflight and the slide exposes `technicalStatus`. Studio shows the two statuses together. The old `score`, `overallScore` and approximate `whitespaceRatio` fields were removed from these local API responses. Studio was migrated in the same slice.
- The negative fixtures exercise a weak title-to-body type contrast, an empty panel, repeated headlines, invalid edge endpoints, missing decision branches, and a clipped Venn label. Intentional ellipsis remains valid. The Studio browser calls preflight with a missing Vietnamese translation and verifies fallback and shared visual-label findings. Renderer text marks carry truncation metadata where the shared visual text helper clips content.
- At 1280×720 and 1920×1080 the caption previously crossed the selected thumbnail's bottom border. Rail and grid virtualization now reserve more vertical room. The revised rail render shows the full caption line inside the border with horizontal ellipsis for long titles. The 200-slide navigation journey passes. The screenshots show usable feedback in English and Vietnamese. The new audit refresh also recovers from an injected request failure.
- The reviewed split column chart still shows intermediate gridlines without numeric ticks. This is the next verified defect to address in the shared chart compiler.

## Executed checks

| Command | Exit and result |
| --- | --- |
| `node scripts/preflight.mjs` and `node scripts/audit-kit.mjs` | Both 0, starter kit only |
| `node --test tests/unit/text-layout.test.mjs` before implementation | 1, two new assertions failed against the score-based baseline |
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` | All 0, architecture 1/1 |
| `pnpm test:visual` | 0, 9 text/token tests, 6 template tests and 2 browser tests |
| `pnpm test:e2e` | 0, 3 browser tests, including 200-slide navigation and the preflight journey with zero Axe violations |
| `pnpm test:i18n` | 0, two unit tests and one browser test |
| `pnpm test:mcp` | 0, four protocol tests including the 67-operation roundtrip |
| `git diff --check` | 0 |

| Inspected browser capture | SHA-256 |
| --- | --- |
| `artifacts/polish/phase-c/preflight-en.png` | `d74e3f0cd0217e7a36780832a655a40521f9b246fd657ec1cca8c905c01a3db3` |
| `artifacts/polish/phase-c/preflight-vi.png` | `5d2c1913746fdbc905d1cc8eac36651931f7dacbf6201d34787c28e01139006b` |

These are the hashes observed during the preflight slice. A subsequent chart test regenerated the working paths before the Studio smoke output moved to its own directory.

Preflight currently covers known geometry, accessibility and communication cases. Complete checks for missing assets and glyphs, chart and diagram semantics, and every content omission need additional evidence. Shared visual labels can still require translation. The broader product and visual review is open. Resume with `pnpm test:visual` after reproducing tick spacing and labeling on representative column and line plots.
