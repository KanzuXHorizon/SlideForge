# Typography & Multilingual Readability

SlideForge embeds **OFL-1.1** licensed local fonts and measures every string via `fontkit` before rendering SVG/PDF/PNG.

## 1. Installed Type Families

| Token | Font Face | Best Role |
|---|---|---|
| `serif` | **Lora** (400, 600, 700) | Display headlines in `academic-professional` and `editorial-premium`, mathematical captions |
| `sans` | **Inter** (400, 600, 700) | Projection body copy, UI labels, diagrams, and clean headlines in `modern-technology`, `scientific-research`, `minimal-swiss`, `dark-professional` |
| `mono` | **JetBrains Mono** (400, 600, 700) | Code listings (`code`), numeric timers (`countdown`/`timer`), and Swiss technical badges |

All three families include full **Vietnamese diacritic** glyphs (`ă, â, đ, ê, ô, ơ, ư`, stacked tone marks). Always normalize strings to Unicode **NFC** (`SlideForge` handles this automatically in layout/text).

## 2. Projection Readability Floors (Enforced by `validate_slide`)

| `textRole` | Minimum Size | Typical Size | Usage |
|---|---|---|---|
| `cover` / `heading` | **44 px** | 54–76 px | Slide titles & cover statements |
| `body` | **28 px** | 28–34 px | Body paragraphs, card titles, comparison text |
| `chart` | **20 px** | 20–26 px | Chart ticks, axis labels, diagram sublabels, badges, `visualData.subtitle` |
| `reference` | **18 px** | 18–28 px | `visualData.footer`, citations, source lines |

**Hard rule**: Never shrink body text below `28px` or labels below `20px` to cram content into a crowded layout. Instead:
1. Tighten copy to projection-ready phrasing (keep headlines <=110 chars, ~6–12 words).
2. Switch to `split-left` / `split-right` or a 2-column layout.
3. Split the slide into two focused slides.

## 3. Hierarchy & Tabular Numerals

- Keep headline size >= **1.25×** body size (`critiqueSlideDesign` flags `WEAK_HEADLINE_HIERARCHY`).
- Enable `tabularNums: true` (automatic on charts, KPIs, tables, timers, and calculators) so numeric columns align vertically.
- Keep `body` concise (`<= 320` chars schema limit; aim for <= 90 projection words per slide to avoid `DENSE_PROJECTION_COPY`). Put detailed prose in `notes`.
