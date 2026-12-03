---
name: export-fidelity
description: Implements and verifies native .slideforge, PPTX, PDF, SVG, PNG, and HTML exports. Use when editing packages/exporter, OOXML rendering, or export fidelity checks.
---
# export-fidelity
Use when the described domain is current; read relevant contracts from repository root: docs/EXPORT.md; docs/MOTION.md.

Workflow: Map native nodes and object IDs; validate XML and relationships, chart workbook, notes/timing, static frame, actual files/viewer; report each fallback.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No full-slide raster in editable mode, no unsupported playback claims. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
For scene polygons, inspect the editable DrawingML outline against the canonical vertices and preserve `mark.opacity` on lines/polygons. For text, anchor PPTX boxes at top baseline (`valign: 'top', margin: 0` + font ascent ratio) using embedded `SlideForge Sans/Serif/Mono` (checking full-res serif renders rather than thumbnails alone), and keep compact table sizes (`headerSize`/`bodySize`). For native charts, keep `legendPos: 't'` and preserve outer plot containers and top-right source attributions alongside native OOXML chart frames. Record canonical composition defects separately from viewer drift.
