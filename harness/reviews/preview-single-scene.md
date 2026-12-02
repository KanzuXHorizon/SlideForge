# PER-01 · Reuse the compiled preview scene

Preview compiled each localized slide once for SVG and again for quality diagnostics. The service now compiles once per inspected slide and passes the same scene to the renderer and shared quality checks. Validation of the proposed edits still runs through the existing service path.

The existing `pnpm bench` continues to compare selected-slide and deck-wide previews. After the timed samples it now applies the proposed command and verifies every slide's preview hash and diagnostics against the saved deck. It also compares the selected SVG byte for byte with the normal saved-slide renderer. This strengthened benchmark passed before and after the optimization.

## Local measurement

Windows x64, Intel i7-13620H, Node 22.23.0, Chromium 151.0.7922.34. One standalone run on each version, with 12 timed samples per scope after warmup on a 24-slide deck. These are local benchmark measurements.

| Preview scope | Baseline p50 | Updated p50 | Baseline p95 | Updated p95 |
| --- | ---: | ---: | ---: | ---: |
| Full deck | 215.60 ms | 168.23 ms | 312.95 ms | 192.24 ms |
| Selected slide | 12.02 ms | 9.64 ms | 22.31 ms | 18.21 ms |

Reports are under `artifacts/performance/preview-before-3d3dfe9.json` and `artifacts/performance/preview-after-single-scene.json`. The complete release also reruns the benchmark and writes its own commit-bound ledger.
