# Deterministic motion checkpoint

Partial MOT-01, MOT-02 and MOT-04. The pure evaluator passed fixed-time tests for eased interpolation, delay, repeat boundaries, click-stage waiting, reduced motion, composed transforms, polyline sampling, overlapping tracks, dependency cycles, and missing targets. The Studio adds and removes basic effects and scrubs a saved slide through the same service and SVG renderer. The browser added a title fade, reloaded it and verified the 0, 200 and 400 ms frames, plus reduced-motion final opacity at time zero.

Visual review inspected the public midpoint render. The headline changed to half opacity while body text, labels, both bars, and the zero baseline retained the geometry of the static frame. The title returned to full opacity at the final sample. A valid intermediate state can have lower contrast during the fade.

Public 1920×1080 frame SHA-256:
- `artifacts/motion-slice/frame-0.png` — `66ca26d1fdcd4b4482aca0fd0fa2b0a1c67dbfeadeb49917d9215e8797d83a3d`
- `artifacts/motion-slice/frame-200.png` — `99b5f3eef35f4d840bac0655aa4e6c61460820943283944dda9da6f01bef1475`
- `artifacts/motion-slice/frame-400.png` — `fa574b3d78a37570f9f69bcb48e1e8dd8fcf6d17bf3e51bb1cc2988813458a0c`

Still open: full timeline controls, user-authored click stages, on-screen playback and transition composition, cross-stage dependencies, shared-key morph, full preset catalog, input playback/seek reconciliation, transform-aware selection, complete fidelity manifests, and exports. The present surface still shows static scenes. This checkpoint is not gate acceptance.
