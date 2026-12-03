---
name: raw-import
description: Implements safe, read-only bounded ZIP intake and extraction for reference decks. Use when modifying packages/importer, archive validation, or asset security limits.
---
# raw-import
Use when the described domain is current; read relevant contracts from repository root: docs/CONTRACTS.md; docs/SECURITY.md; docs/RESEARCH.md.

Workflow: Inspect inventory locally; map slideRefs order, themes, states primary, callouts, notes/assets; preserve semantic data and unknown-field report; compare thumbnails; test 3 original ZIPs and hostile fixtures.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No proprietary renderer reconstruction, no private data in logs/release. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
