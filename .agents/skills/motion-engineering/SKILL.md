---
name: motion-engineering
description: Build and test motion tracks, timeline and playback.
---
# motion-engineering
Use when the described domain is current; read relevant contracts from repository root: docs/MOTION.md; spec/motion-presets.json.

Workflow: Validate graph/keys/targets; pure evaluator and stage reducer; fixed frame tests; render start/mid/end; test reduced-motion, scrub, restart, undo, export mapping.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No wall-clock-only tests, no false PPTX fidelity. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
