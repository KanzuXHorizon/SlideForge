---
name: export-fidelity
description: Implement and verify native/PPTX/PDF/SVG/PNG/HTML exports.
---
# export-fidelity
Use when the described domain is current; read relevant contracts from repository root: docs/EXPORT.md; docs/MOTION.md.

Workflow: Map native nodes and object IDs; validate XML and relationships, chart workbook, notes/timing, static frame, actual files/viewer; report each fallback.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No full-slide raster in editable mode, no unsupported playback claims. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
For scene polygons, inspect the editable DrawingML outline against the canonical vertices. For text, compare line breaks, baseline and painted width on equal-size renders, then check the exported face and installed fonts before changing the point conversion. Record canonical composition defects separately from viewer drift.
