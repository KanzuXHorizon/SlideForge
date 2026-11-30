# Visual Quality Assurance & Inspect–Repair Loop

Technical validity (`ok: true`) does **not** prove visual design quality. Every nontrivial presentation must pass all 5 validation layers and visual inspection.

## 1. The 5 Validation Layers

1. **Structural**: Valid UUIDs, template IDs, icon IDs, asset hashes, revision guards (`validate_slide`, `validate_deck`).
2. **Geometry**: Zero `LAYOUT_OVERFLOW`, `SAFE_AREA_VIOLATION`, `TEXT_COLLISION`, or `TRUNCATED_VISUAL_TEXT`.
3. **Content & Grounding**: Source facts preserved, `INCOMPLETE_DECISION_BRANCHES` / `INVALID_SET_REFERENCE` / `UNTRANSLATED_VISUAL_BOILERPLATE` resolved, no fabricated numbers.
4. **Visual Design & 100-Point Deck Rubric**: Evaluated via `validate_deck` (`preflight.rubric`, 10 dimensions × 10 = 100 points + `compositionFingerprints` + `hardFailures`) and human/vision inspection of `render_slide` SVGs or `export_deck` PNGs (`humanVisualReviewRequired: true`). Also checks anti-slop cues including `UNDERUSED_PANEL` (empty or >62% dead-space panels), `EXCESSIVE_LETTER_SPACING` (>0.25em), and `BIASED_COMPARISON_ACCENT`. Confirm brand rendering, source claims and export behavior with their own evidence.
5. **Export Fidelity & PowerPoint Verification**: Checked against `export_deck` `fidelity.diagnostics` (`export-fidelity.md`) and real PowerPoint opening when `.pptx` is targeted.

## 2. Visual Inspection Protocol

For every slide (both contact-sheet overview and 1920×1080 individual slide scale):
- **Hierarchy & First-Glance Clarity**: Can a viewer grasp the main point in 3 seconds? Is headline >= 1.25× body?
- **Composition & Whitespace**: Is whitespace intentional rather than an empty void (`UNDERUSED_PANEL` or stranded small title)? Are elements aligned to the grid?
- **Visual Encoding**: Do icons match exact semantics and harmonious halo tints? Are `before-after` shifts directional and `compare-neutral` options balanced? Do `cycle_diagram`/`step_circular` arcs have clockwise arrowheads, `gears` mesh cleanly, `puzzle` pieces interlock, and `pyramid`/`target` leader lines connect clearly to labels? At projection size, verify that each authored item and each supporting detail appears. Inspect changes in item count and a long localized label before accepting an adaptive layout.
- **Data & Labels**: Are axes, units, sources, and values legible (>=20px)? Any clipped Vietnamese diacritics?
- **Deck Rhythm**: Does `preflight.storyAudit` show varied templates (`maxConsecutiveSameTemplate < 3`) and cohesive theme usage?

## 3. Root-Cause Repair Loop

When inspection finds a flaw:
1. Diagnose **why**: wrong template, missing `visualData.subtitle`, overcrowded copy, wrong `layout` mode, poor icon choice, or engine layout defect.
2. Repair via `switch_template`, `update_slide`, `update_diagram`, `update_dataset`, or `repair_slide` (bounded retries, preserving user locks & facts). Use `preview_commands` (`renderSlideId`) or Studio's Live Layout Alternatives Preview to compare rendered variants side-by-side before committing a revision.
3. Re-run `validate_deck` and re-render (`render_slide` / PNG) to confirm the fix caused zero regressions.
