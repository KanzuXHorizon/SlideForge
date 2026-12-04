---
name: motion-engineering
description: Builds and tests deterministic motion tracks, click-stage timelines, and reduced-motion playback. Use when modifying packages/motion, spec/motion-presets.json, or motion specs.
---
# motion-engineering
Use when the described domain is current; read relevant contracts from repository root: docs/MOTION.md; spec/motion-presets.json.

Workflow: Validate graph/keys/targets; align genre transition choreography (`artDirection.genre` cadence with `cut`/`fade`/`push`/`wipe`/`morph`, omitting cover entry transitions); pure evaluator and stage reducer; fixed frame tests; render start/mid/end; test reduced-motion, scrub, restart, undo, export mapping. In PPTX timing exports, emit OOXML `accel`/`decel` easing on `<p:cTn>`, outward directional `wipe(left|right|up|down)` for connectors and `wipe(right)`/`wipe(up)` for horizontal/vertical charts, `<p:animMotion>` + fade envelopes for signal packets (`diagram:packet:*`), and `p159:morph` with `!!sharedKey` names. In HTML exports, drive `opacity`, transforms, `strokeDashoffset` (`strokeProgress`), `clipPath` (`clipProgress`/`bar-grow`), and `pathPoints` via 60fps WAAPI while keeping full-bleed backgrounds and progress chrome static.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No wall-clock-only tests, no false PPTX fidelity. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
