---
name: pptx-reverse
description: Safely reverse-reads PowerPoint-edited .pptx files, syncs edits into SlideForge without losing progress, preserves transitions, animations, and notes, and verifies PowerPoint/Google Slides icon compatibility. Use when importing, syncing, or debugging round-tripped .pptx files.
---
# PPTX Reverse-Read, Sync & Cross-Viewer Repair

Use this skill whenever a user has manually edited a `.pptx` in Microsoft PowerPoint, Google Slides, or LibreOffice Impress and wants to bring edits back into SlideForge, inspect OOXML transitions/animations, or repair compatibility issues without losing their work.

## Mandatory Safety Rules

1. **Backup First**: Before patching or overwriting any user-edited `.pptx`, copy it to `*.backup.pptx` so manual PowerPoint layout, `p159:morph` transitions, and custom timing adjustments can never be lost.
2. **Respect PowerPoint-Only Extensions**: PowerPoint Desktop writes `p159:morph` transitions and wraps SVGs in `<a:blip><a:extLst><a:ext><asvg:svgBlip r:embed="..."/></a:ext></a:extLst></a:blip>` (often dropping the primary `r:embed` on `<a:blip>`). Never strip `<asvg:svgBlip>` or PowerPoint transitions blindly.
3. **Never Overwrite Semantic Decks Blindly**: When syncing edits back to an existing SlideForge semantic deck (`studio.sqlite`), apply surgical `batch_commands` (`updateSlide`, `updateSmartItems`, `updateNotes`, `setTransition`, `updateMotion`) against `expectedRevision` rather than replacing semantic templates with flattened `importPptx` shapes.

## What `readPptxDeck` / `import_deck({ format: "pptx" })` Extracts

`packages/importer/src/pptx.ts` (`readPptxDeck`) safely parses Office XML via `saxes` (rejecting DTDs/external refs) and preserves:
- **Slide Text & Speaker Notes**: Title, body, and private `notesSlide` text.
- **Shapes, Media & Charts**: Unrotated `rect`/`roundRect`/`ellipse` shapes, embedded images (both primary `<a:blip r:embed>` and PowerPoint `<asvg:svgBlip r:embed>`), and native OOXML charts (`rows` + `reference.charts`).
- **Transitions (`readTransition`)**: `<p:transition>` including `p159:morph`, `fade`, `push` (`l`/`r`/`u`/`d`), `wipe`, `zoom`, and `cut` with `dur`/`spd` duration mapping.
- **Animations (`readMotion`)**: `<p:timing>` `mainSeq` entrance (`entr`) and exit (`exit`) stages (`onEnter` and `onClick` `clickEffect`), mapped cleanly via `<p:spTgt spid="..."/>` back to `title`, `body`, `shape:<id>`, `artwork`, and `chart` targets without `MOTION_CONFLICT`.

## Two Safe Workflows

### Workflow A — Preserve PowerPoint-Only Edits + Fix Google Slides Icons
Use when the user edited a `.pptx` in PowerPoint (e.g., added `p159:morph`, adjusted timing waves, tweaked wording) and needs it to work in Google Drive / Google Slides too:
1. Back up the `.pptx` to `*.backup.pptx`.
2. Inspect `ppt/slides/slide*.xml`, `ppt/slides/_rels/slide*.xml.rels`, and `ppt/media/*`.
3. If any `<a:blip>` lacks a non-SVG `r:embed` (or points to `.svg`), rasterize those SVGs with `rasterizeSvgs()` (`packages/exporter/src/rendered.ts`) to 4× transparent PNGs, attach `r:embed` pointing to the PNG on `<a:blip>`, and keep `<asvg:svgBlip r:embed="..."/>` pointing to the `.svg` for PowerPoint 365.
4. Ensure `[Content_Types].xml` declares both `png` and `svg`.
5. Delta-sync any copy/note/motion changes back into the SlideForge deck via `batch_commands` so Studio stays in sync.

### Workflow B — Full SlideForge Round-Trip Import & Re-Export
Use when bringing an external `.pptx` into SlideForge Studio for semantic editing, validation, or HTML/PDF/PPTX re-export:
1. Call `import_deck({ format: "pptx", bytesBase64, requestId })` or `studio.importPptx(bytes)`.
2. Inspect `report` (`slides`, `shapes`, `assets`, `charts`, `transitions`, `animatedSlides`, `skipped`, `limitations`).
3. Review imported `transition`, `motion`, and `notes` on each slide; upgrade flattened slides to semantic templates (`switch_template`) where desired while preserving `notes` and `motion`.
4. Validate (`validate_deck`) and re-export (`export_deck({ format: "pptx", includeNotes: true })`). SlideForge's exporter automatically emits dual 4× PNG primary `<a:blip>` + `<asvg:svgBlip>` vector extensions so icons render cleanly in both PowerPoint and Google Slides.

## Verification Checklist
- Zero `<a:blip>` tags missing `r:embed` or pointing directly to `.svg`.
- All `.png` icon fallbacks start with valid PNG header (`89504e47`).
- Every slide's `<p:transition>`, `<p:timing>` (`clickEffect` count), and `notesSlide` relationships remain intact.
- `validateDeck` passes (`ok: true`) and `studio.slideSvg(deckId, slideId, { timeMs: 0 })` renders cleanly for imported motion decks.
