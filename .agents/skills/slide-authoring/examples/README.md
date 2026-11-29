# Executable Slide Recipes & Worked Repairs

Every `.json` file in this directory is an executable SlideForge slide recipe verified against `batch_commands` and `validate_slide`. Use them to learn structural patterns—never copy them verbatim for unrelated topics.

## Recipe Index

| File | Theme | Template & Layout | Pedagogical Focus |
|---|---|---|---|
| `01-opening-ab-comparison.json` | `minimal-swiss` | `stackDiagram` / `compare-neutral` | Unbiased A/B comparison with audience question (`visualData.subtitle`) |
| `02-icon-narrative-story.json` | `minimal-swiss` | `textgrid_vertical_icons` | Replacing cryptic shapes with labeled Lucide icon beats |
| `03-focused-process-flow.json` | `minimal-swiss` | `flow_chart` (`icon-above` + `status`) | Contrasting active focus vs set-aside tasks without rigid pipeline bias |
| `04-before-after-transformation.json` | `minimal-swiss` | `stackDiagram` / `before-after` | Directional transformation spread with central prompt |
| `05-editorial-closing-statement.json` | `minimal-swiss` | `headline2` / `light` | Anchored statement closing with eyebrow, body, and pillars |
| `06-research-evidence-chart.json` | `scientific-research` | `chart_line` / `split-left` | Multi-series trend with explicit `null` gap, endpoint labels, and threshold |
| `07-technical-architecture-diagram.json` | `modern-technology` | `architecture` / `default` | Typed `api`/`service`/`decision`/`database` nodes with labeled branches |
| `08-waterfall-financial-bridge.json` | `academic-professional` | `chart_waterfall` / `default` | Cumulative opening → changes → subtotal → closing total |
| `09-vietnamese-academic-lecture.json` | `academic-professional` | `research-method` / `default` | Full `vi-VN` diacritics, structured protocol grid, and footer |
| `10-branded-master-corporate.json` | `modern-technology` + brand/master | `textBoxGrid` / `bento` | Brand Kit logo placement, Slide Master progress + 3-zone footer |
| `11-photo-full-bleed-hero.json` | `editorial-premium` | `image` / `photo-full-bleed` | Edge-to-edge photo scrim overlay + lower-left title contrast |
| `12-open-metaphor-beats.json` | `minimal-swiss` | `textgrid_vertical_icons` / `open-metaphor` | Unboxed Lucide icon halos and open whitespace cadence |
| `13-dumbbell-comparison-chart.json` | `scientific-research` | `compare_horizontal_bars` | 2-series Before/After Dumbbell chart with unit + delta labels |
| `14-manifesto-closing-statement.json` | `editorial-premium` | `headline2` / `manifesto` | High-scale display manifesto statement with minimal accent rule |

## Worked Negative → Repaired Example

- **Weak Slide (Negative)**: `standard` slide with title `"Too much. Too fast."`, empty body, and 3 raw `shapes` (rect, `#` lines, circle clock) with zero text labels.
  - *Diagnosis*: Cryptic geometric symbols; audience cannot tell what the document, grid, or clock represent unless the speaker reads notes verbatim.
- **Repaired Slide (`02-icon-narrative-story.json`)**: `textgrid_vertical_icons` with 3 concise, source-grounded beats (`layers` = "Too many facts", `gauge` = "Spoke too fast", `users` = "Teacher's advice") + `visualData.subtitle` summarizing the lesson.
