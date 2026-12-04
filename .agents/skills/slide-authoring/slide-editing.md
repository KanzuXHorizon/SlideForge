# Surgical Slide Editing & Adaptation

When modifying an existing deck, change only what is requested—never blindly regenerate an entire deck or discard locked elements, verified data, or presenter notes.

## 1. Read Context Before Mutating

1. Inspect both the target slide (`get_slide`) and the surrounding deck (`get_deck`):
   - Check `slide.locked`, `slide.lockedElements`, and `slide.notes` so locked assets, copy, and delivery cues are never overwritten.
   - Inspect the deck's active `theme`, `brand`, `master`, and adjacent slides' templates/layouts so edits preserve visual rhythm (`maxConsecutiveSameTemplate < 3`).
2. Inspect schemas before writing:
   - Call `get_template` / read `slideforge://templates/{id}` and `get_template_examples` before switching a template or writing unfamiliar `visualData` properties.
   - **Never author computed caches**: `Scene` marks, pixel bounding boxes, and theme-resolved contrast colors are computed by the compiler. Author only semantic inputs (`title`, `body`, `items`, `rows`, `chartStyle`, `visualData`, `notes`, `motion`).

## 2. Safe Edit, Switch & Preview Workflow

1. **Adapting existing decks**: Back up (`create_backup`) or duplicate the presentation before heavy restructuring instead of mutating an archival source deck in place.
2. **Dry-run risky layout switches**: Call `preview_commands` with `expectedRevision`, atomic `commands`, and `renderSlideId` to inspect the candidate 16:9 draft without mutating committed deck revisions. Use the canonical command union: switch templates with `{ operation: "switchTemplate", slideId, template: { id: "image" } }` (`template`, not `templateId`); set layout separately with `{ operation: "setSlideLayout", slideId, layout: "photo-split-left" }`. Set `previewFormat: "png"` for inline visual inspection. If validation fails, correct the named field and retry without applying the draft. If a valid command still fails, inspect the live tool schema and service contract, identify whether the error comes from input validation or rendering, and fix the source instead of retrying the same payload.
3. **Commit with optimistic concurrency**: Pass `expectedRevision` and a unique `requestId` to `switch_template`, `update_slide`, `update_dataset`, `update_diagram`, or `batch_commands`.
4. **Preserve facts across template switches**: When switching layouts (e.g., `textlist` → `stackDiagram`, `chart_column` → `split-left`), keep all verified metrics, `visualData.sourceLabel`, `visualData.footer`, asset `sha256` refs, and `slide.notes`.
5. **Re-render after every material change**: Call `validate_slide` and `render_slide` against the saved `revision` and `locale`, inspect the SVG/PNG frame directly, and clear any unresolved draft issues (max 3 repair passes per slide).

## 3. Splitting, Combining & Removing Slides

- **Splitting an overloaded slide**: Create the follow-up slide with `create_slide({ ..., afterId })`, partition `items` or `rows` evenly with crisp distinct headlines, preserve every factual datum and speaker note across the pair, and verify slide order via `get_deck` / `reorder_slides`.
- **Combining sparse slides**: Merge complementary claims into one cohesive layout (`stackDiagram`, `dashboard`, or `table-v2`) without exceeding `<= 90` projection words, then remove the redundant slide safely.
- **Recoverable deletion**: Use `trash_slide` (recoverable with `restore_slide`) when pruning candidates during iteration rather than wiping content blindly.
- **Clear draft placeholders**: Never leave unresolved `slidePlaceholder` slides in a finalized deck; replace each draft placeholder with its target template via `switch_template` before validation and export.
