# SlideForge Reference Gallery

Curated visual reference sheets generated directly by `scripts/generate-reference-gallery.mjs` against real `Studio` compilation and 1920×1080 Playwright PNG export:

- `artifacts/reference-gallery/themes-gallery.png` — All 6 built-in theme families (`editorial-premium`, `academic-professional`, `minimal-swiss`, `scientific-research`, `modern-technology`, `dark-professional`) rendered cleanly across 3-item `bento` compositions.
- `artifacts/reference-gallery/archetypes-gallery.png` — Adaptive layouts showcase:
  - `stackDiagram` / `compare-clean` (unbiased equal comparison with optional color accents)
  - `textgrid_vertical_icons` / `open-metaphor` (unboxed concentric halo + 72px Lucide glyphs)
  - `stackDiagram` / `priority-focus` (52% left hero focal card vs calm deferred stack)
  - `stackDiagram` / `visual-before-after` (miniature cluttered word-wall mockup vs serene focal slide)
  - `image` / `photo-full-bleed` (cover framing + gradient scrim + automatic WCAG text inversion)
  - `headline2` / `manifesto` (high-scale display typography + Brand Kit logo + Slide Master progress bar & 3-zone footer)
- `artifacts/reference-gallery/dataviz-gallery.png` — 2-series `compare_horizontal_bars` Dumbbell Chart, missing-period `chart_line` with threshold & end labels, and `table-v2` with `highlightRow`, hairline rules, `summaryRow`, and `sourceLabel`.

To regenerate the gallery after theme or layout changes:

```bash
pnpm build && node scripts/generate-reference-gallery.mjs
```
