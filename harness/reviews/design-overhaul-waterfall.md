# Cumulative waterfall review

The existing editable numeric rows now compile to an opening amount, subsequent signed changes and a final balance calculated from those rows. Adjacent stages connect at the previous stage's ending level. The opening and closing stages share full-height, square styling and explicit labels. Changes carry signed values and start from the correct previous amount. A zero stage has a line marker, and an empty dataset yields no chart marks.

The negative test failed against the prior compiler, which lacked stage connector and bar-baseline geometry. The fixture now verifies bar-edge attachment, carried levels, a negative change, a zero balance and the empty input. In both inspected charts the changes +45, −25 and +15 carry the opening 100 to a final 135. The Vietnamese example uses localized data labels with the same values. The renderer clips neither labels nor connectors in these captures.

| Command | Exit and result |
| --- | --- |
| `node --test --test-name-pattern 'waterfall connects' tests/unit/text-layout.test.mjs` | 1 on baseline, 0 after implementation |
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` | All 0 |
| `pnpm test:visual` | 0, 11 text/token tests, 6 template tests, 2 browser tests |
| `pnpm test:motion` | 0, 6 tests |
| `pnpm test:export` | 0, one integration test and three browser tests |
| `node scripts/polish-audit.mjs --tag waterfall` | 0, 168 locale variants passed automated geometry checks |

| Inspected 1920×1080 PNG | SHA-256 |
| --- | --- |
| `artifacts/polish/waterfall/slides/chart_waterfall-en-US.png` | `bc58ab8f27b3c9f437a27a8debd3c38feac8829f03ee01a1acb46402f3727279` |
| `artifacts/polish/waterfall/slides/chart_waterfall-vi-VN.png` | `5af139d42917a07af585c72cb2022809f0627dd56beb6ce48689dc72f91441dc` |

The model still needs explicit editable subtotal stages. The current native PowerPoint exporter uses a general bar chart for row-backed charts and does not encode cumulative waterfall geometry. The existing export check verifies regression coverage for its current paths. The broader visual language, optional surfaces, and richer chart settings also remain open.
