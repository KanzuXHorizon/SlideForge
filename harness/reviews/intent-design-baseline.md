# Intent-driven design audit, 3 December 2026

EXP-01 and DES-01. Local baseline at start of audit: 86 PPTX paths, 83 distinct SHA-256 values. PowerPoint 16.0 opened each distinct file read-only and exported all 350 slides at 1280 × 720. Every PNG count matched the Office slide count. Original paths and hashes are in artifacts/intent-design-audit/inventory.json. Render counts are in render-log.jsonl, with slide PNGs in each hash directory. The inventory covers supplied material, including diagnostic and motion-only samples. Its size does not measure professional quality.

## Independent baseline critique

The reviewer inspected all 14 canonical/Office pairs in the finance, Vietnamese research and editorial generalization decks.

- Finance slide 2 has smaller KPI text in Office. Slide 4 has tiny figures in a short strip in both views.
- Science slide 1 has a title width of 660 pixels in the scene and 579 in Office on a common 1280 × 720 canvas. The 76-unit title exports at 38 pt, consistent with 144 scene units per inch. Inter and Lora were absent from the Windows font registry. Substitution remains a hypothesis. The serif covers retained their width within two pixels but moved down about seven pixels.
- Science slide 3 gives a secondary series greater saturation in Office.
- Editorial slide 2 leaves its content area empty beside a generic illustration. Slide 3 repeats its quotation in the subtitle and panel. Both defects exist in the canonical scene.

## Controlled polygon repair

A native preset replaced arbitrary polygons of five or more vertices with a fixed chevron. On the three-step process specimen it cut through the beginning of all six text lines. The exporter now writes the scene vertices as an editable closed DrawingML path, with the scene paint. Both renders are in artifacts/intent-design-audit. A separate reviewer confirmed all six lines remain on their fills. This specimen still has oversized steps, repeated descriptions and excess empty space above the sequence.

- Before PNG SHA-256: 431900f8302a51fff7fec5a845c7d80cc3803df7b6b57277e37d948629700280
- After PNG SHA-256: bd1cb2d403d3470ed28957ac08c621985f9bc2fd324a72acaa6a47710849d838
- Regression before implementation: node --test tests/export/chevron-geometry.test.mjs exited 1 (zero closed custom shapes, expected three).
- After implementation: TypeScript project build passed. All eight node export tests passed. Full gate and clean checkout remain outstanding.

Resume with the science title and serif vertical-position cases. Capture installed face, resolved face, baseline and actual bounds before changing unit conversion. Pair the remaining baseline slides with canonical sources when provenance permits; identify unavailable source revisions explicitly. Original benchmark design, composition and selection, independent acceptance across genres, parity and release verification remain open.
