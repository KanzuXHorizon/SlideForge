# Visual Quality Assurance & Inspect–Repair Loop

Technical validity (`ok: true`) does **not** prove visual design quality. Every nontrivial presentation must pass all 5 validation layers and visual inspection.

## 1. The 5 Validation Layers

1. **Structural**: Valid UUIDs, template IDs, icon IDs, asset hashes, revision guards (`validate_slide`, `validate_deck`).
2. **Geometry**: Zero `LAYOUT_OVERFLOW`, `SAFE_AREA_VIOLATION`, `TEXT_COLLISION`, or `TRUNCATED_VISUAL_TEXT`.
3. **Content & Grounding**: Source facts preserved, `INCOMPLETE_DECISION_BRANCHES` / `INVALID_SET_REFERENCE` / `TIMELINE_DURATION_MISMATCH` / `UNTRANSLATED_VISUAL_BOILERPLATE` resolved, no fabricated numbers or unmeasured targets presented as achieved.
4. **Visual Design & 100-Point Deck Rubric**: Evaluated via `validate_deck` (`preflight.rubric`, 10 dimensions × 10 = 100 points + `compositionFingerprints` + `hardFailures`) and visual inspection of full-resolution `render_slide` SVGs / `export_deck` PNGs (`humanVisualReviewRequired: true`). Also checks anti-slop and calibrated geometry cues including `REDUNDANT_COPY` (echoing title/subtitle/body), `UNDERUSED_PANEL` (empty or >62% dead-space panels), `BOTTOM_VOID_IMBALANCE` (>45% dead bottom canvas with <28% coverage on body slides), `OVERCROWDED_CANVAS` (>84% coverage with >45 words), `IMAGE_ASPECT_MISMATCH` (>1.45× aspect distortion on un-cropped image frames), `GENERIC_TOPIC_TITLE` (bare topic labels instead of McKinsey Action Titles), `EXCESSIVE_LETTER_SPACING` (>0.25em), and `BIASED_COMPARISON_ACCENT`. Candidate generation and `repair_slide` score rendered variants with `evaluateDraftSlide` across visual weight, coverage, and zero-blocker fit. Confirm brand rendering, source claims, and export behavior with fresh rendered evidence; never equate a high rubric score or downsampled contact-sheet thumbnail with professional design quality.
5. **Export Fidelity & PowerPoint Verification**: Checked against `export_deck` `fidelity.diagnostics` (`export-fidelity.md`) and real PowerPoint opening when `.pptx` is targeted.

## 1B. Presentation Design Laws (Tufte · Duarte · McKinsey · Projection)

- **Duarte 3-Second Glance Test**: Every slide must communicate its focal point and conclusion within 3 seconds at `1920×1080` projection scale.
- **McKinsey Action Titles**: Replace bare labels (`"Overview"`, `"Results"`, `"Tổng quan"`) with single-sentence takeaway titles (`GENERIC_TOPIC_TITLE` flags bare topic labels).
- **Tufte Data-Ink & Whitespace**: Keep 20–35% deliberate negative space; remove redundant labels (`REDUNDANT_COPY`) and avoid packed >84% canvases (`OVERCROWDED_CANVAS`).

## 2. 7-Point Render Checklist & Visual Inspection Protocol

Inspect every rendered slide at both contact-sheet overview and full 1920×1080 projection scale against this 7-point checklist:
1. **Requested content complete & error-free**: All user claims, verified numbers, and brand/logo marks are present with zero runtime/validation errors and zero leftover `slidePlaceholder` drafts.
2. **Zero clipping, overflow, truncation, or tiny type**: No text clipped at bounds (`TRUNCATED_VISUAL_TEXT`), no overlap (`TEXT_COLLISION`), and all text meets readability floors (`body >=28px`, labels `>=20px`, contrast >=4.5:1 / >=3.0:1 large) with clean Vietnamese diacritics.
3. **Uncluttered spacing & legibility**: Axes, category labels, callout leaders, and multi-column headers have breathing room; tighten phrasing before squeezing font size.
4. **Balanced composition (no empty voids)**: Whitespace feels deliberate rather than hollow (`UNDERUSED_PANEL` or stranded small headings).
5. **Visual structure matches meaning**: Chosen layout fits relationship (process, comparison, hierarchy, trend) with consistent Lucide icons, harmonious `softTint` halos, directional clockwise arrowheads (`cycle_diagram`/`step_circular`), meshing `gears`, interlocking `puzzle`, and clean `pyramid`/`target` leader lines.
6. **Cohesive hierarchy, grid & accent discipline**: Can a viewer grasp the takeaway headline (>=1.25× body) in 3 seconds? Are axes/units/sources visible, titles and numerals consistent, and only 1–2 accents used per slide?
7. **Deck rhythm & unique imagery**: Neighboring slides vary in template/composition (`maxConsecutiveSameTemplate < 3`, balanced `~1/3` share cap), `preflight.storyAudit` confirms cohesive flow, and no non-logo photograph is duplicated across slides.

*Note on motion*: Static 1920×1080 SVGs verify layout at a single instant—when using `motion` builds or transitions, sample `render_slide({ timeMs })` across start/mid/end states (plus reduced-motion fallback) and treat PPTX playback as unverified until tested in PowerPoint (`export-fidelity.md`).

### Per-slide acceptance

Record the revision, takeaway, first focal point, and any visible issue for each slide. Apply the same check to small decks, smoke tests, and generated drafts. If the rendered slide is hard to scan, compare two semantic layouts with `preview_commands` before accepting it.

| Visible symptom | Repair to try |
| --- | --- |
| A short paragraph sits under a heading and leaves the rest of the canvas idle | Turn a single strong claim into a statement slide. For two distinct ideas, separate them into labeled groups with enough type contrast to scan each group. |
| A process mixes sequence numbers and measurements in the same label | Use short action labels for the steps. Put time or quantities on a separate line and confirm the sequence reads in order. |
| A chart has legible numbers but the takeaway or units are hard to find | Use a concise takeaway near the plot and state the unit. Check that the chart teaches something beyond reading the labels aloud. |
| The closing action is buried in captions | Make the next action readable at projection size. Keep the supporting steps close enough to read as a group. |

Use automatic diagnostics to identify technical fixes alongside the visual review. If an image cannot be inspected or a material defect remains, mark the affected slide as a draft and state the specific issue.

When handing off PPTX, inspect renders from the target presentation viewer if available. Compare text legibility and shape geometry with the SlideForge preview. If a native shape changes enough to obscure content, try an equivalent semantic layout and check the exported file again. Opening a file successfully checks readability of the package; retain visual evidence from the viewer for slide quality.

## 3. Bounded Evaluator–Optimizer Repair Loop (Max 3 Iterations)

When inspection finds a flaw, run a disciplined convergence loop:
1. **Diagnose Root Cause**: Classify the defect (`wrong template`, `OVERCROWDED_CANVAS`, `BOTTOM_VOID_IMBALANCE`, `GENERIC_TOPIC_TITLE`, `missing subtitle`, `wrong layout mode`, or `asset aspect mismatch`).
2. **Compare & Deduplicate (`preview_commands`)**: Test up to 2–3 distinct semantic candidates via `preview_commands` (`renderSlideId`) or `repair_slide`, never re-evaluating an already-tested `(template, layout)` pair.
3. **Convergence & Regression Guard**: Commit via `batch_commands` (`expectedRevision` + fresh `requestId`) **only** when the candidate clears all blocking checks, improves visual clarity (`scoreDelta >= 0`), and preserves `lockedElements` + user facts. If no improvement occurs within 3 passes or a no-progress plateau is reached, stop and report the exact blocker rather than spinning or degrading the deck.
