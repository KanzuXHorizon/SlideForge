# Themes & Semantic Color Intelligence

A SlideForge theme is a complete design grammar (`displayFont`, `headerStyle`, `surfaceStyle`, `plotStyle`, `radius`, semantic tokens, and colorblind-aware palettes)—not just a background swap.

## 1. The 6 Built-In Theme Families

| Theme ID | Display Font | Header / Surface / Plot | Aesthetic & Best Domain |
|---|---|---|---|
| `academic-professional` | `Lora` (`serif`) | `accent-bar` / `bordered` (12px) / `framed` | Scholarly warm paper (`#F8F9FA`), navy ink (`#0B2545`), terracotta accent (`#A83C08`), harmonized indigo-slate series. Lectures, thesis defenses, reviews. |
| `editorial-premium` | `Lora` (`serif`) | `editorial-rule` / `open` (6px) / `open` | Warm ivory (`#FAF7F2`), charcoal ink (`#1C1917`), rust accent (`#9A3412`). Storytelling, essays, personal reflections, case studies. |
| `modern-technology` | `Inter` (`sans`) | `clean-pill` / `elevated` (16px) / `framed` | Crisp slate (`#F8FAFC`), cobalt accent (`#1D4ED8`). Software architecture, engineering, product strategy. |
| `scientific-research` | `Inter` (`sans`) | `scientific-rule` / `open` (4px) / `open` | Pure clinical white (`#FFFFFF`), deep teal accent (`#0F766E`). Lab findings, benchmarks, data-heavy evidence. |
| `minimal-swiss` | `Inter` (`sans`) | `swiss-index` / `swiss-sharp` (0px) / `open` | Warm paper (`#F7F6F3`), crisp white `#FFFFFF` cards, hairline `#D6D2C9` borders, vermilion (`#B91C1C`) accent. Modernist clarity, sharp comparisons, design talks. |
| `dark-professional` | `Inter` (`sans`) | `dark-accent` / `elevated` (14px) / `framed` | Obsidian canvas (`#0B1220`), luminous amber (`#F59E0B`) & cyan (`#38BDF8`). Projection halls, keynotes, demos. |

Apply themes via `applyTheme` / `apply_theme` with `{ id: "<themeId>", name: "<Theme Name>" }`.

## 2. Semantic Color & Contrast Rules

- **WCAG AA Compliance & Bright Brand Accents**: Normal text requires **>= 4.5:1** contrast; large text (`>=36px` or `>=28px` weight `>=600`) requires **>= 3.0:1**. `resolveSlideTheme()` preserves bright brand accents (e.g., `#F37021` orange on `#FFFFFF`) for bars, rules, and badges while deriving dark `onAccent` (`#0B1220`), WCAG-safe `accentAccessible` for light-surface text, and fresh `accentSoft` via `softTint()` (preventing stale mint tints from leaking). Never place small white text on bright orange. `validate_slide` verifies every rendered mark's `fill` vs `backgroundFill`.
- **Semantic Role Discipline**:
  - Neutral comparison (`layout: "compare-neutral"`): Identical border weight and muted neutral badges (`A` vs `B`) so neither choice is visually favored prematurely.
  - Transformation (`layout: "before-after"`): Muted `surface` for Before → crisp high-contrast `accent` frame + directional arrow for After.
  - Flow status (`status: "active"` vs `"planned"` vs `"done"`): Accent highlight solely on the current focus node; calm neutral surfaces for waiting nodes.
  - Sequential tonal ramps (`step_chevrons` via `deriveTonalRamp()`): Use a single theme-anchored progression with uniform white-text contrast (`>= 5.2:1` WCAG) across every step—never cycle clashing rainbow hues or flip text polarity halfway through a sequence.
  - Custom item accents (`item.accentColor`): `open-metaphor` halos and icon badges automatically derive a harmonious tinted fill (`softTint`) and ring border (`mixHex`) while enforcing WCAG contrast.
  - Charts: Use `theme.series` for distinct categories, `positive`/`negative` for waterfall gains vs losses, and `seriesRoleColor` with `chartStyle.focusSeriesIndex` to spotlight one primary series while subordinating context lines (`>= 3.0:1`).
- Never scatter random hex fills across shapes when theme tokens suffice.

## 3. 60–30–10 Allocation, Color Harmonies & Projection Rules

- **60–30–10 Balance**: Keep **60%** calm canvas background (`paper`/`surface`), **30%** structural ink, cards, and borders (`ink`/`muted`/`border`), and **10%** intentional accent (`accent`) reserved strictly for focal KPIs, active states, and primary series.
- **6 Color Harmony Archetypes**:
  1. **Monochromatic Tonal Ramp** (`deriveTonalRamp()`): Single hue stepped cleanly from deep anchor to soft tint (`step_chevrons`, sequential stages) with uniform white-text contrast (`>= 5.2:1`).
  2. **Analogous Calm**: Adjacent cool hues (`teal` + `slate` in `scientific-research`) for multi-series charts without visual noise.
  3. **Complementary Focus**: Neutral slate canvas + warm contrasting accent (`#1D4ED8` cobalt or `#B91C1C` vermilion) to make one callout pop instantly.
  4. **Split-Complementary Editorial**: Warm paper `#FAF7F2` + charcoal `#1C1917` + rust `#9A3412` (`editorial-premium`) for human, narrative warmth.
  5. **Dark-Stage Luminous**: Deep obsidian `#0B1220` + luminous amber `#F59E0B` & cyan `#38BDF8` (`dark-professional`) for projection halls and demos.
  6. **Colorblind-Safe Series**: Pair distinct luminance steps + direct data labels/markers (`chart_line`, `chart_column`) so meaning never depends on red-green hue alone.
- **Projection Room Durability**: Bright rooms wash out faint pastels and hairline 1px strokes; enforce `>= 4.5:1` body contrast, bold `>= 2px` chart strokes, and dark scrims behind white text on photos.
