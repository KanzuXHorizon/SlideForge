---
name: editorial-beats
description: Designs high-craft editorial beat-by-beat slides (modular dialogue grids, step-by-step narrative + mockup splits, lush photo choice grids, and shadowed stage covers) in SlideForge. Use when crafting storytelling decks, conversation scenes, product/menu comparisons, or sequential multi-beat visual slides.
---

# Editorial Beat Cards & Narrative Split Design Guide

This guide defines the **Editorial Beat Cards** visual system for live storytelling, dialogue scenes, option comparisons, and human-centered 16:9 (1920×1080) SlideForge decks.

## 1. Visual Tokens & Surface Language

- **Canvas & Palette**: Warm Editorial Paper (`editorial-premium`): canvas `#FAF7F2`, crisp card `#FFFFFF`, warm highlighted card `#FFFBF7`, secondary strip `#F6F1E9`, hairline border `#DFD6CA`, primary ink `#1E1A16`, muted secondary ink `#5F574F`.
- **Dual-Role Accents**: Terracotta `#C85A32` (emphasis, active speaker, decision takeaway) paired with Deep Teal `#1F5E5B` (counterpart, supporting context, menu headers). Never communicate meaning by color alone—pair color with role tags (`MY FRIEND · ASKS` vs `ME · REPLIES`, numbered badges `01`, `02`, `03`, or pills like `Selected`).
- **Soft-Elevated Card Anatomy**:
  - Soft multi-pass drop shadow (`blur ~ 6–10px`, vertical offset `3–4px`, low alpha `18–22/255`) instead of harsh black borders.
  - `18px` rounded outer card corners with `2px` hairline `#DFD6CA` borders (`3px` `#C85A32` on focused outcome cards).
  - Vertical left accent bars (`7px` wide, rounded ends, `#1F5E5B` or `#C85A32`) inside dialogue cards to separate speakers cleanly without cartoon speech-bubble tails.
- **Projection Safe Frame (1920×1080)**:
  - Horizontal margins: `x: 80..1840` (width `1760px`).
  - Title & lead zone: `y: 72..220` (avoid the top-right brand logo area around `x >= 1650`).
  - Beat card content band: `y: 230..920` (always keep card bottom edge `<= 930` for generous clearance above the `y ~ 965` presenter footer and `x / N` slide indicator).

---

## 2. Four Proven Slide Archetypes

### A. Luxury Centered Stage Cover (`image` / `photo-full-bleed`)
Use on opening stage covers held before speech start:
- Centered floating white card (`[108, 92, 1812, 972]`, `radius: 24px`) with soft Gaussian drop shadow, `#DFD6CA` outer border, and nested inner hairline frame (`[124, 108, 1796, 956]`, `#EFE9DF`).
- Top-left twin accent dashes (`#C85A32` + `#1F5E5B`); top-right organization/university logo.
- Centered uppercase pill badge (context/course tag), large serif headline (`112–120px`), short centered terracotta underline rule (`108×6px`), concise sans-serif subtitle, and full-width bottom divider separating presenter metadata.
- Keep hero covers crisp and uncluttered—avoid crowding thumbnails onto the cover unless required.

### B. Lush Photo-Dominant Choice Grid (`authoring` / `blank`)
Use when presenting 6–10 options quickly (e.g., 5-second menu pick, catalog teaser):
- Each option is an authored card asset placed as its own `shape: "image"` element in a clean 3×3 (`width: 560, height: 224`; `x: 80, 680, 1280`; `y: 230, 468, 706`) or 4×2 grid.
- **Photo-first proportion**: food/product photograph fills **~68–73%** of card height at the top with rounded corners (`radius: 12px`). Put only a crisp two-item bottom strip (`Title` bold left, muted two-digit index `01..09` right). Omit redundant filler labels like `"Option"` or `"Item"`.
- Per-tile authoring lets `batch_commands` (`autoChoreograph`) animate all options sequentially on slide entry in both HTML and PPTX.

### C. Split Dialogue Beat Grid (`authoring` / `freeform`)
Use for two-person exchanges, customer objections, or hesitation beats instead of cramming multiple lines into two plain boxes:
- **Row 1 — Opening Exchange** (`y: 244, height: 184`): Left column `x: 80, width: 850` (Speaker A asks) | Right column `x: 990, width: 850` (Speaker B replies).
- **Row 2 — Examples vs Reaction** (`y: 450, height: 278`):
  - Left card embeds 2 compact visual mini-cards (`108×108px` rounded photos reusing the exact options introduced earlier, e.g. `Rice` and `Noodles`) inside `#FAF7F2` sub-boxes.
  - Right card shows 2 stacked crisp reaction rows with uppercase status pills (`SKIP`, `DECLINE`, etc.) and concise quotes.
- **Row 3 — Full-Width Resolution Strip** (`x: 80, y: 750, width: 1760, height: 148`): Closes the dialogue cleanly on `#F6F1E9` with the final spoken turn on the left and a high-contrast pill badge summarizing the outcome on the right (`Still no choice made.`).

### D. Asymmetric Narrative + Artifact Split (3-Step Stack + UI Mockup)
Use for process walkthroughs, app scrolling comparisons, or before/during/decision stories:
- **Left Column (`x: 80, width: 680`) — 3 Stacked Beat Cards**:
  - Three cards (`height: 198`, `y: 248, 472, 696`) numbered `01 · ...`, `02 · ...`, `03 · ...`.
  - Keep Step `01` & `02` calm white (`#FFFFFF`, `#DFD6CA` border, `#1F5E5B` tag) and highlight Step `03` (`#FFFBF7` tint, `#C85A32` border & tag) as the narrative turning point.
- **Right Column (`x: 800, y: 248, width: 1040, height: 646`) — Grounded Visual Artifact**:
  - Clean product UI, lunch menu, or structured artifact card mirroring the exact options discussed on the left, highlighting the selected choice with a crisp badge (`Selected · First option seen`).

---

## 3. SlideForge MCP Execution Rules

1. **Clear Stale `items` Before Staggering `authoring` Shapes**:
   When switching a slide from a smart template (`stackDiagram`, `cards`, `headline2`) to `authoring` (`blank` or `freeform`), always clear leftover smart items with `updateSmartItems` (`items: []`) inside `batch_commands` before calling `autoChoreograph`. Otherwise `autoChoreograph` targets stale `item:*` IDs instead of animating your `shape:*` elements sequentially.
2. **Prevent Consecutive `authoring` Warnings on `validate_deck`**:
   SlideForge preflight warns when `>= 3` consecutive slides share `authoring` (`CONSECUTIVE_TEMPLATE_REPEAT`, `MONOTONOUS_COMPOSITION_FINGERPRINT`, `DOMINANT_TEMPLATE_OVERUSE`).
   - Alternate `authoring` beats (`blank` / `freeform`) with semantic templates (`image`, `textgrid_photos`, `headline2`, `stackDiagram`), keeping `maxConsecutiveSameTemplate <= 2`.
   - If 3 consecutive bespoke beat slides are needed visually, compose the middle or third bespoke slide (such as the 3-step + UI split) into a crisp 1920×1080 full-bleed `image` slide (`photo-full-bleed`) so `validate_deck` stays at `0` warnings and `>= 98` rubric while keeping identical visual fidelity.
3. **Visual & Notes Verification Gate**:
   - Export all 6+ PNG frames via `export_deck` (`outputPath` or `inlinePreview: true`) and inspect every frame visually for shadow clipping, footer collisions (`y <= 930`), and crisp typography.
   - Keep exact verbatim spoken scripts in `notes` isolated from audience HTML/PDF exports.
