# DESIGN_SYSTEM_SPEC

## Core 6 Theme Families (`packages/design-tokens/src/themes.ts`)
1. `academic-professional` (`Lora` / `Inter` / `JetBrains Mono`, `accent-bar`, `bordered` 12px, `framed`)
2. `editorial-premium` (`Lora` / `Inter` / `JetBrains Mono`, `editorial-rule`, `open` 6px, `open`)
3. `modern-technology` (`Inter`, `clean-pill`, `elevated` 16px, `framed`)
4. `scientific-research` (`Inter`, `scientific-rule`, `open` 4px, `open`)
5. `minimal-swiss` (`Inter`, `swiss-index`, `swiss-sharp` 0px, `open`)
6. `dark-professional` (`Inter`, `dark-accent`, `elevated` 14px, `framed`)

## Brand Kit & Slide Master Layer (`theme.brand` & `theme.master`)
- **Logos**: `primaryLogoSha256` (light slides) & `darkLogoSha256` (dark/cover slides), placed at `top-right | bottom-right | bottom-left | none` with `logoMaxHeight` (`24..96px`).
- **Master Header**: `style: 'theme' | 'minimal' | 'none'`, optional section/context `label`, optional `showProgress` top progress bar.
- **Master Footer**: 3 zones (`left`, `center`, `right`) + automatic slide numbering (`showSlideNumber`, `showTotalSlides`).
- **Suppression**: `master.suppressOn` (`cover`, `divider`, `statement`, `photo`) + per-slide `visualData.masterOverride`.

## Composition & Surface Archetypes
- `compare-clean`: Equal unbiased columns with per-item `accentColor` top bars and clean typographic markers.
- `priority-focus`: Asymmetric Hero Focus (left) + calm Set-Aside grid (right), zero false arrows.
- `visual-before-after`: Miniature cluttered slide mockup → directional arrow → miniature serene single-idea slide.
- `open-metaphor`: Unboxed 76px Lucide icon halos on open canvas.
- `bento`: Asymmetric 3- or 4-card editorial bento grid.
- `manifesto`: High-scale centered display statement (76–92px) with restrained accent rule and negative space.
- `photo-full-bleed` / `photo-split-left` / `photo-split-right`: Full-bleed scrim or 50/50 split photography.
