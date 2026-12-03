# Phase 1 Root-Cause Fixes & Canonical vs PowerPoint 16.0 Parity Report

Date: 3 December 2026 · Baseline commit: `192bdbe` · Requirements: `EXP-01`, `DES-01`, `LAY-01`, `VIS-01`

## 1. Empirical Baseline Findings (`artifacts/intent-design-phase1/before/`)

Six representative decks (`scientific-research-vi`, `financial-review-en`, `dark-keynote-vi`, `less-is-more-v2`, `editorial-story-en`, `process-chevrons`) were exported from `192bdbe` as canonical 1920×1080 PNGs and opened read-only in Microsoft PowerPoint 16.0 COM for PNG export and shape/text bounds measurement:

1. **Embedded fonts & Vietnamese title width**: Embedded `SlideForge Sans` (`Inter`) and `SlideForge Serif` (`Lora`) loaded in PowerPoint 16.0. `scientific-research-vi` Slide 1 Vietnamese title width matched within 1.5 pt (`boundWidth = 505.75 pt` vs `shapeWidth = 507.30 pt`; pixel `dx_right = -1 px` at 1920×1080).
2. **Serif vertical baseline offset & badge misalignment**: `packages/exporter/src/pptx.ts` (`addMark` `case 'text'`) positioned boxes using `y: inch(bounds.y - 4)` with `valign: 'middle'`. Because `bounds.y` tracks tight glyph ink top while PowerPoint centers the full font line box, `Lora` serif titles shifted **+10 px downward** in PowerPoint (`financial-review-en` Slide 1 canonical `y = 453..531` vs PowerPoint `463..534`; `editorial-story-en` Slide 1 `453..531` vs `463..534`), and small uppercase `"A"`/`"B"` badges in `less-is-more-v2` Slide 1 dropped onto the bottom border.
3. **Table font fallback & cramped compact table strip**: `addTableGrid` omitted `fontFace` (falling back to `Calibri`) and hardcoded `12`/`11` pt, while `packages/visuals/src/tables.ts` compressed `<= 4`-row tables to `22`/`21` px (`tableHeight: 161 pt` in `financial-review-en` Slide 4).
4. **Line & polygon opacity omission**: `addMark` `case 'line'` and 3-/4-point `case 'polygon'` shapes in `pptx.ts` omitted `mark.opacity` transparency.
5. **Quote duplication & empty split column**: `user_testimonial` rendered `slide.body` both in `planSlide` above the card and inside the quote card (`editorial-story-en` Slide 3). `standard` slides with a large side-placed image shape left the opposite column empty below a full-width top strip (`editorial-story-en` Slide 2).
6. **Process chevron proportions**: `compileChevrons` (`packages/visuals/src/diagrams.ts`) fixed height at `340 px` regardless of text height and gave non-first chevrons minimal left-notch clearance.

## 2. Implemented Root-Cause Fixes

- **`packages/exporter/src/pptx.ts`**:
  - Replaced `bounds.y - 4` + `valign: 'middle'` with baseline-anchored `valign: 'top', margin: 0` using calibrated font-family ascent ratios (`0.947` for `sans`, `0.934` for `serif`/`mono`) from `mark.y`, plus text `opacity` transparency support.
  - Updated `addTableGrid` to emit `fontFace: 'SlideForge Sans'` and canonical `table.headerSize / 2` and `table.bodySize / 2` point sizes.
  - Preserved `mark.opacity` on `line` and 3-/4-point `polygon` marks.
- **`packages/scene/src/index.ts` & `packages/visuals/src/tables.ts`**:
  - Added `headerSize` and `bodySize` to `TableGrid`; scaled compact `<= 4`-row tables in spacious slots (`availH >= 420`) to `26 px` header / `24 px` body (`13 pt` / `12 pt` in PPTX) with balanced row padding.
- **`packages/layout/src/index.ts`**:
  - Suppressed redundant `slide.body` emission in `planSlide` for `user_testimonial` (since `compileMediaOrEditorial` renders `slide.body` inside the quote panel).
  - Added side-visual column detection for `standard` slides with a large side-placed `image` shape so title and body compose in the opposing editorial column.
- **`packages/visuals/src/diagrams.ts`**:
  - Sized `step_chevrons` height proportionally (`192..280 px`) to measured content, centered text+icon blocks vertically, and increased non-first chevron left-notch clearance to `tip + 24` (`50 px`).

## 3. Before vs After Verification (`artifacts/intent-design-phase1/after/`)

### Pixel & Office Bounds Parity
- **Cover baseline alignment (1920×1080)**:
  - `financial-review-en` Slide 1 (`SlideForge Serif`): Before `dy_top = +10 px, dy_bot = +3 px` -> After **`dy_top = 0 px, dy_bot = 0 px`**, `dx_right = +4 px`.
  - `editorial-story-en` Slide 1 (`SlideForge Serif`): Before `dy_top = +10 px, dy_bot = +3 px` -> After **`dy_top = 0 px, dy_bot = 0 px`**, `dx_right = +2 px`.
  - `scientific-research-vi` Slide 1 (`SlideForge Sans`): Before `dy_top = +1 px, dy_bot = 0 px` -> After **`dy_top = 0 px, dy_bot = 0 px`**, `dx_right = -1 px`.
- **Table font & size parity (`financial-review-en` Slide 4 `Table 0`)**:
  - Before: `Calibri` `12 pt` / `11 pt`, `tableHeight = 161 pt`.
  - After: `SlideForge Sans` `13 pt` / `12 pt`, `tableHeight = 201 pt`.

### PPTX Artifact SHA-256 Ledger (Before -> After)

| Deck | Before PPTX SHA-256 | After PPTX SHA-256 |
|---|---|---|
| `scientific-research-vi` | `81eb3e3200f9f344adaadc0c7598761624ea2a3463613ceab1c871860a6e2e77` | `a0d76bf9a33b182dfb10ccad1a11dcceef43dee576597bbae6410a3ce32cd876` |
| `financial-review-en` | `1ab34fdc703c18934a051867cc48b3355d8591e0855f1c9fee9d922de773ec18` | `14964d16df47b2f598c7013264c4d690077f36787fc2358bfdd330e69e9966ea` |
| `dark-keynote-vi` | `7ce0e4911c480b08aa592203c251e8d59191b1533e0f2b622861da1ac9c45cac` | `ea1e7014a341523bfbb2d906bb7b505f7c254845edff2cc2ad47d8c4a62cda12` |
| `less-is-more-v2` | `8b0f36192a7c72db35c35cdaad7ad4a19c1947822ca87bf940ae37e110993ec7` | `3f494e7a3d2539c1e0eb137a1b81243ed36387e6f09cf5f7a41e121ba0e2dd9d` |
| `editorial-story-en` | `d98076b7271388d4e2e637e8c9320f34f48a5aba8cfea9da3f389ce2b76def88` | `ccd906a52ef3d5a6fce70eb7503c0c65ee61d20bfd10787ad6cdbb58fee28226` |
| `process-chevrons` | `251e4c6ef6be7c0717116477a341a6921c1247ed3e66601046068e7cfe16ebba` | `25c13025a0969604d32ba1b96188031ef2d725bdbe140db009a777d196240f79` |

### Independent Visual Critique Summary & Remaining Phase 2/3 Design Gaps

An independent fresh-context reviewer inspected all 12 before/after comparison sheets and `office-metrics.json`:
- **Confirmed fixed**: table font & scale parity, baseline alignment (`shapeTop === boundTop`), centered `A`/`B` badges in `less-is-more-v2` Slide 1, `editorial-story-en` Slide 2 two-column split and Slide 3 quote deduplication, and proportional `step_chevrons`.
- **Minor remaining rasterization/offset deltas**: ~1–2 px stroke weight / header text differences from EMF/PNG icon rasterization and table cell padding.
- **Confirmed design & composition gaps reserved for Phase 2/3 (export fidelity ≠ design quality)**:
  1. **Canvas under-utilization / dead lower halves**: `dark-keynote-vi` Slide 3 (`4,5:1` solo card in upper-left), `process-chevrons` single ~75px ribbon with ~60% blank below, `scientific-research-vi` Slide 5 sparse references, `financial-review-en` Slides 2 & 5 empty lower halves, and repetitive left-aligned manifesto closings.
  2. **Flat visual hierarchy & small micro-copy**: `scientific-research-vi` Slide 2 (`research-method` 2×3 grid gives zero emphasis to `Kết quả`), `less-is-more-v2` Slide 1 oversized empty Option A/B boxes with border-straddling badges, and Slide 3 scale mismatch.
  3. **Wireframe placeholder & oversized quote box**: `editorial-story-en` Slide 2 generic card graphic and Slide 3 overly tall quote container.
  4. **Color & stylistic cohesion**: `dark-keynote-vi` Slide 2 bright rainbow chevrons clash with dark navy keynote palette; title and header bands repeat the same formula across genres.

## 4. Test & Build Checks Executed

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1): exited 0.
- `node --test tests/unit/text-layout.test.mjs tests/unit/templates.test.mjs tests/export/phase1-fidelity.test.mjs tests/export/office-fonts.test.mjs tests/export/chevron-geometry.test.mjs tests/export/formats.test.mjs`: 73/73 passed.
- `pnpm test`, `pnpm test:visual`, `pnpm test:export`: exited 0.
