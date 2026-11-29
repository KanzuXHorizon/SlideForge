# Measured text and geometry checkpoint

Partial LAY-01, LAY-02 and DES-01. Replaced character-count widths with Fontkit shaping on local Inter WOFF2 faces, including Vietnamese and Latin Extended. The real Chromium scene loaded the font, reported title bounds inside the safe area, and rendered the canonical 1920×1080 sheet. Visual inspection confirmed legible Vietnamese diacritics, signed chart labels and separation between title, body and chart. The geometry tests cover wide vs. narrow strings, Unicode normalization, long word reflow, invalid vertical density, and deliberate collision/edge failures.

The renderer embeds the same font faces used for measuring. Inter is distributed by Fontsource under OFL-1.1. Release packaging and full glyph coverage are still pending. Unsupported script glyphs use a conservative fallback estimate. This checkpoint does not cover the complete smart template set, scene hit testing, full overlap diagnostics, 4:3 or motion.

Public canonical artifact: `artifacts/manual-slice/canonical.png` SHA-256 `fa574b3d78a37570f9f69bcb48e1e8dd8fcf6d17bf3e51bb1cc2988813458a0c`.

Re-ran the private thumbnail comparisons after font embedding. The 18 normalized differences ranged from 0.0518 to 0.2301 with at least 207 non-background samples. `artifacts/private-raw-review/comparison.json` SHA-256 `11cb4533b83425c2c5741a71a4d52aa30034261e16b42b259942adcaf26fd40a`. `artifacts/private-raw-review/comparisons.png` SHA-256 `c5bf890e57c270362d351495a157bd449195e29b3acbe88f92ca985035108994`. This compares generated geometry with the private source. It does not establish exact placement or approval.

Windows executed build, typecheck, 15 regression tests, eight import tests, and both Playwright journeys successfully. WSL Linux x64 on Node 22.23.0 passed frozen install and eight public regression tests at earlier checkpoint `6965943`. The latest Windows checks and earlier Linux checks remain separate evidence.
