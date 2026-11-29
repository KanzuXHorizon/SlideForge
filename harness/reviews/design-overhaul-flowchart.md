# Directed flowchart review

The baseline used a six-node cap, center-to-center connectors and no edge labels. The explicit branch fixture failed on the missing Measure label before implementation. A second fixture verifies that eight disconnected nodes remain visible without inferred connections.

Flowcharts now lay out explicit endpoints in ranks, start and end shapes use a terminal style, and decisions use a diamond. Edges attach at the node boundary with orthogonal segments and an arrowhead. A valid labeled decision graph shows both outcomes. An explicit graph with omitted or empty edges keeps the nodes disconnected. Existing ordered SmartItems without a graph still produce a directed sequence.

The EN and VI full-size browser renders show the same two branches with readable labels, a distinct decision and clear arrows. The first review showed an oversized backing panel. The revised render uses the slide surface and keeps node and label contrast. A separate diff review and regression run used the same agent context.

| Executed check | Exit and result |
| --- | --- |
| `node --test --test-name-pattern 'flowchart renders' tests/unit/text-layout.test.mjs` | 1 before implementation and 0 after |
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` | All 0 |
| `pnpm test:visual` | 0, 12 text/token tests, 6 template tests and 2 browser tests |
| `pnpm test:export` | 0, formats integration and 3 browser tests |
| `pnpm test:mcp` | 0, 4 tests. Stdio parity writes a labeled decision graph, reloads its exact semantic data and reads the rendered labels through the SVG resource. |
| `node scripts/polish-audit.mjs --tag directed-flow-open` | 0, 168 locale variants passed the existing automated checks |

| Inspected render | SHA-256 |
| --- | --- |
| `artifacts/polish/directed-flow-open/slides/flow_chart-en-US.png` | `75a5ece8e892682f63f6b3f08c133bc1e61eb23f422f59731e5d71766c826604` |
| `artifacts/polish/directed-flow-open/slides/flow_chart-vi-VN.png` | `9ad7c9407f2fb9333aa92b067c4b037ec0311325448a3815247ee1d13484de57` |

Dense layouts and back edges have limited routing lanes. Long labels can still trigger truncation findings in narrow layouts. Per-edge motion targets, configurable ports and routing, Studio graph editing, and Venn label preservation remain open.
