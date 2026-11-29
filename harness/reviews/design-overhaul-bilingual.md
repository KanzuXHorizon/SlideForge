# Bilingual composition review

The previous renderer clipped longer titles and drew two full-height panels. A blank bilingual template supplied sample English and Vietnamese copy. The new compiler wraps each authored title and body with measured Inter metrics. The body baselines match, and the divider ends just below the longer column. An incomplete pair keeps its authored copy visible and receives a communication finding.

Studio edits and tags each column independently through the existing revision-checked slide batch. The browser test saved one language, saw the preflight finding, then saved both languages and confirmed the text and absence of the finding after reload. A separate review pass in the same agent context inspected the two 1920×1080 captures.

| Executed check | Exit and result |
| --- | --- |
| `node --test --test-name-pattern 'bilingual slides fit' tests/unit/text-layout.test.mjs` | 1 before implementation for clipped copy and 0 after |
| `pnpm build`, `pnpm typecheck`, `pnpm lint` and `pnpm test:architecture` | All 0 |
| `pnpm test:visual` | 0, 15 text/token tests, 6 template tests and 2 browser tests |
| `pnpm test:e2e` | 0, 6 browser journeys including incomplete and complete bilingual drafts |
| `pnpm test:i18n`, `pnpm test:export` and `pnpm test:mcp` | All 0 |
| `node scripts/polish-audit.mjs --tag bilingual-open` | 0, 168 locale variants passed the existing geometry checks |

| Inspected 1920×1080 PNG | SHA-256 |
| --- | --- |
| `artifacts/polish/bilingual-open/slides/bilingual-en-US.png` | `a9ede3f5559d3fc81302a06c2a550dacdd354017f76551670a434d64ed956eff` |
| `artifacts/polish/bilingual-open/slides/bilingual-vi-VN.png` | `ea83765271801a10712e1dc97a893bc84b7369882c7ad14a1f44590e0ac9d89d` |

The paired text stays explicitly authored. Import from the separate reviewed-translation workflow and automatic slide splitting for maximum-density text remain open.
