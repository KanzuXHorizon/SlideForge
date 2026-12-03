# Visual Design Principles & Composition

SlideForge compiles every slide onto a **1920 × 1080 (16:9)** logical canvas with an **80px safe margin** on all sides, leaving a **1760 × 920** primary composition zone (`x: 80..1840`, `y: 80..1000`).

## 1. Visual Hierarchy (First 3 Seconds)

An audience scans a slide in order of scale, weight, and contrast:
1. **Primary Focal Point**: Slide headline (`54–76px` bold) or dominant visual/metric.
2. **Secondary Context**: Lead-in question/subtitle (`26px` accent-tinted) or body summary (`28–34px`).
3. **Supporting Structure**: Diagram nodes, chart series, or grouped cards (`20–36px`).
4. **Metadata / Attribution**: `visualData.footer` (`28px` at `y = 986`) or `sourceLabel` (`>=20px`).

If everything is bold and high-contrast, nothing has hierarchy.

## 2. Gestalt Principles in SlideForge

- **Proximity**: Group related labels, icons, and descriptions inside one card or node (`24px` internal padding, `24px` column gaps). Separate unrelated groups by clear open space.
- **Similarity**: Use identical border weight, badge size, and typography for peer options (e.g., A vs B in `compare-neutral`). Break similarity intentionally only to signal state (`active` vs `planned`, `before` vs `after`).
- **Direction & Continuity**: Left-to-right flow for sequential steps and `before-after` transformations; explicit arrowheads for causality (`flow_chart`, `architecture`).
- **Figure–Ground**: Keep background calm (`paper` or deep `navy`), reserve high-saturation accent fills (1–2 accent hues per slide, never random per-cell colors) for the active focal node, primary metric, or key transformation cue. Reserve full dark or vibrant accent backgrounds sparingly for deliberate narrative peaks (`title`, `section`, `headline2`, `photo-full-bleed`).

## 3. Intentional Whitespace vs Accidental Void

- **Intentional whitespace** frames a strong statement (`headline2`), gives breathing room around dense diagrams, and improves projection readability.
- **Accidental void** happens when a small heading sits alone in the top-left corner of an empty canvas, when compact copy sits in an oversized fixed container, or when tiny unlabelled icons float without context.
- **Content-Aware Primitives & Art Direction**:
  - Supply `artDirection` (`genre`, `colorStrategy`, `density`, `accentBudget`) or let `generate_deck` infer a genre (`executive-finance`, `scientific-academic`, `editorial-story`, `technical-architecture`, `keynote-launch`, `classroom-workshop`) and select matching theme + reduced-motion-safe choreography transitions.
  - Prefer content-hugged containers (`user_testimonial`, `code`, `compare-clean`) and full-width asymmetric splits (`action-number` single hero KPI, `standard` side-visual split, `research-method` top key finding banner -> 3-column aligned tracks -> `2/3` limitation + `1/3` source footer) instead of stretching small items across sparse cards.
  - Target `0.25..0.72` foreground canvas coverage (`measureSceneGeometry`) so non-statement body slides avoid `BOTTOM_VOID_IMBALANCE` (>45% dead lower canvas with <28% coverage).
- **Rule of thumb**: Aim for balanced vertical weight across `[120, 940]`. Use `visualData.subtitle` to anchor lead-in questions and anchor `items` on `headline2` closing slides instead of leaving a stranded title.

## 4. Optical Alignment & Consistency

- Keep header chrome (`x = 80`), body text, content grid (`80..1840`), and footer (`x = 96`) locked to the left structural rail unless using centered statement/hero compositions.
- **Shorten before squeezing**: Tighten copy to fewer, sharper words rather than shrinking type below readability floors or compressing gutters.
- **Typographic & Visual Consistency**: Keep headline casing, numeral precision, date formats, and Lucide icon style consistent across the whole deck, using crisp takeaway titles instead of generic topic labels where possible.
- Limit a single slide to **1 primary message** and **at most 3–5 visual chunks** (or <=6–8 concise nodes/rows). Split overloaded slides rather than shrinking text.
