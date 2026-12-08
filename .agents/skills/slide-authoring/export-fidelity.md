# Export Fidelity & Format Capabilities

SlideForge exports from the single canonical `Scene` across 6 formats (`export_deck` + `create_backup`). Always inspect and report `fidelity.diagnostics` honestly.

## 1. Format Matrix

| Format | Visual Parity | Editability | Speaker Notes | Motion / Builds |
|---|---|---|---|---|
| `.slideforge` (`create_backup`) | Lossless native model + assets | 100% native SlideForge | Preserved | Full timeline |
| `svg` | Exact canonical scene | Vector DOM | Excluded (audience-safe) | Optional `timeMs` frame |
| `png` | Exact 1920×1080 Chromium raster | Raster | Excluded | Static frame (single PNG when `slideIds: [id]`, ZIP bundle when multi-slide) |
| `pdf` | Exact 16:9 vector/font-embedded pages | Print/viewer | Excluded | Static frames |
| `html` | Exact offline self-contained viewer (CSP locked) | Viewer only | Excluded | Full click-stage snapshots |
| `pptx` | High parity via native OOXML shapes & charts | Native shapes, text, bar charts, waterfall shapes | Included when `includeNotes: true` | Basic transitions + `<p:timing>` click trigger |

## 2. Known PPTX Constraints & Diagnostics

- **`PPTX_ICONS_EMBEDDED_SVG`**: Lucide vector icons embed a crisp 4× transparent PNG as the primary `<a:blip>` image (for universal Google Slides, LibreOffice, and Keynote compatibility) paired with an OOXML `asvg:svgBlip` SVG extension (for scalable vector rendering in PowerPoint 365), while their container shapes remain native PowerPoint shapes.
- **Image Masks (`rounded`, `circle`, `pill`)**: Exported natively using OOXML `<a:prstGeom>` (`roundRect` / `ellipse`) directly around the source image bytes (preserving compact `.pptx` size in `textgrid_photos` and `image`). Complex masks (`arch`, `diamond`, `hexagon`) rasterize to a bounded 1× masked PNG.
- **Typography, Baselines & Opacity Parity**: SlideForge embeds `SlideForge Sans`, `SlideForge Serif`, and `SlideForge Mono` (regular, semibold, bold `.fntdata`) and anchors text boxes at top baseline (`valign: 'top', margin: 0` with font ascent offsets), aligns native tables with canonical scaled sizes (`SlideForge Sans` `13pt`/`12pt` on compact tables), and preserves `opacity` on lines, triangles, and diamonds. Always verify thin serif faces (`Lora`) at full 1920×1080 resolution in PowerPoint, not only downsampled thumbnails.
- **`PPTX_NATIVE_CHART_STYLE_MAY_DIFFER`**: `rows`-based and named-series charts emit editable native OOXML charts + embedded `.xlsx` workbooks with top legends (`legendPos: 't'`) while preserving the outer plot container and top-right source attribution label; axis intervals and rounding follow PowerPoint defaults.
- **`PPTX_WATERFALL_EDITABLE_SHAPES`**: `chart_waterfall` with `visualData.waterfall` exports as editable PowerPoint shapes + labels (preserving exact subtotal/total math and `positive`/`negative` semantic polarity).
- **`PPTX_TRACKS_STATIC` / `PPTX_ADVANCED_TRANSITION_OMITTED`**: Continuous keyframe tracks are flattened; `zoom`/`morph` transitions are omitted in PPTX.
- **`PPTX_VIEWER_UNVERIFIED`**: Successful `.pptx` generation is NOT proof of identical desktop PowerPoint rendering or animation/timing playback compatibility until OOXML timing and visual slides are inspected in an actual viewer. A static SVG/PNG render does not validate PowerPoint motion playback. Never suppress this diagnostic.

## 3. Direct Local File Delivery (`outputPath`) & Artifact Cache

- Over `stdio`, both `export_deck` and `create_backup` accept an optional absolute `outputPath` (non-UNC, no `..` traversal, extension matching `.pptx`/`.pdf`/`.html`/`.png`/`.svg`/`.zip` for multi-slide PNG/SVG, or `.slideforge` for backup) to write directly to disk without an intermediate `read_resource` + copy step.
- The temporary `slideforge://artifacts/{id}` LRU cache holds up to **64 entries** (8 MiB max per resource); for large multi-format export batches, pass `outputPath` directly or read temporary resources in batches of `<= 16` rather than leaving dozens unread.
