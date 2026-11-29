# Offline iconography and semantic diagram engine review

Installed `lucide-static` (v1.84.0, ISC license, 2,151 offline SVG icons) in `packages/visuals` and created `packages/visuals/src/icons.ts`, providing `searchIcons` (with EN/VI synonym lookup), `getIconMeta`, `resolveRoleIcon`, and `iconMarks` (with outline/solid styles, container badges `none | circle | square | rounded`, and scaled SVG primitive emission).

Extended `diagramNodeSchema` (`packages/contracts/src/visuals.ts`) with semantic node roles (`database`, `storage`, `api`, `server`, `service`, `queue`, `actor`, `document`, `milestone`, `module`, `component`, `external`, `input`, `output`, `state`, `process`), optional `icon`, and `variant`. Added `strokeLinecap` / `strokeLinejoin` support to `packages/scene` and `packages/renderer`. Upgraded `packages/visuals/src/flowchart.ts` (`semanticNodeMarks`) and `packages/visuals/src/diagrams.ts` (`compileArchitecture`) to render database cylinders, decision diamonds, start/end pills, icon-leading technical cards, and labeled elbow connectors.

Visual inspection of `architecture-sample.png` initially caught two bugs: an SVG path transform issue on paths beginning with lowercase `m` (e.g., `cog`) and a truncated `"Enqueue"` edge label. Fixed both in `transformSvgPathD` and `flowchart.ts`, added start-coordinate assertions in `tests/unit/text-layout.test.mjs`, and re-verified the updated `architecture-sample.png` render.

## Verification runs

- `pnpm audit --prod` exited 0 (0 vulnerabilities).
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:architecture` (1/1) exited 0.
- `pnpm test:visual` passed (`test:text-layout` 24/24, `test:templates` 6/6, Playwright `templates-visual.spec.mjs` 3/3).
- `pnpm test:export` passed (2/2 format tests + 3/3 Playwright export specs).
- `pnpm test:mcp` passed (4/4 protocol/parity/security tests).
- `node scripts/polish-audit.mjs --tag icons-diagrams` exited 0 (84 templates / 168 locale variants, 0 quality fails).

## Visual inspection (1920×1080)

Inspected `flow_chart-en-US.png`, `flow_chart-vi-VN.png`, and `architecture-sample.png`: decision diamonds, start/end pills, database cylinders with top ellipse caps, Lucide node icons (`plug`, `cog`, `layers`, `file-text`), arrowheads, and full `"Enqueue"` / `"REST"` / `"Log"` / `"Write"` edge labels render cleanly.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/icons-diagrams/slides/flow_chart-en-US.png` | `c6f476fea61c2cbf641900357582e1b600b8bd484860ca29aa05ecb584ec2451` |
| `artifacts/polish/icons-diagrams/slides/flow_chart-vi-VN.png` | `3ce361fe6761e7c60d3683d8c135b30c9fa47b4425ceba1033a47B362f159639` |
| `artifacts/polish/icons-diagrams/architecture-sample.png` | `9e860365fb879827b953b8370a60a5d5112af082aa289d8893ef4f3bf3813536` |
