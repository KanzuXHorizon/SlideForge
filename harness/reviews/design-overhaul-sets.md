# Set diagrams and explicit membership review

The old Venn scene always rendered overlapping circles with an English Overlap label. It clipped long set names and left out set descriptions. The baseline test failed because the circles implied a relationship despite empty intersection data.

The revised scene uses measured wrapping shared with slide text. The editor saves named intersections against stable set IDs through the existing visual data command. A declared two-set membership uses a labeled schematic. Unspecified and more complex memberships use an editable set list with any declared memberships in full. Preflight reports missing set IDs. The schematic includes a caption explaining that areas carry no counts.

The EN and VI renders show full titles, descriptions and the shared membership label at 1920×1080. The test exercises default and split compositions, one long grapheme sequence, missing IDs and a three-set membership list. The UI reloads the exact checked sets and authored label. The MCP SDK submits the same typed visual payload and confirms both persistence and the SVG resource.

| Executed check | Exit and result |
| --- | --- |
| `node --test --test-name-pattern 'set diagrams' tests/unit/text-layout.test.mjs` | 1 on baseline, 0 after changes and the three-set follow-up |
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` | All 0 |
| `pnpm test:visual` | 0, 13 text/token tests, 6 template tests and 2 browser tests |
| `pnpm test:e2e` | 0, five browser tests including the membership editor, form validation and reload |
| `pnpm test:mcp` | 0, 4 protocol tests including set data through the existing batch command |
| `pnpm test:export` | 0, formats integration and 3 browser tests. PPTX XML shows editable ellipse primitives, opacity and the full text. |
| `node scripts/polish-audit.mjs --tag explicit-sets` | 0, 168 locale variants passed the existing automated geometry checks |

| Inspected browser capture | SHA-256 |
| --- | --- |
| `artifacts/polish/explicit-sets/slides/vennDiagram-en-US.png` | `b481fa6d691c80ff3afe5b6d4447e2f215213ad660ab6ec0fb3dbc2b0924af8e` |
| `artifacts/polish/explicit-sets/slides/vennDiagram-vi-VN.png` | `b8cf5acc58b8fd9c788ed25d4e63a3484c312eb7f456a4ab0709962e9a6ef6a6` |

The review used a separate pass in the same agent context. Maximum-density text can still exceed the slide height and needs general composition reflow. No automatic split occurs. Native Office visual inspection and the wider design overhaul remain open.
