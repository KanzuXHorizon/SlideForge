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

- **`PPTX_ICONS_EMBEDDED_SVG`**: Lucide vector icons are grouped into crisp inline SVG images embedded inside the slide while their container shapes remain native PowerPoint shapes.
- **`PPTX_FONTS_NOT_EMBEDDED`**: Inter, Lora, and JetBrains Mono are not embedded inside `.pptx` zip packages; PowerPoint substitutes missing local fonts if not installed on the target OS.
- **`PPTX_NATIVE_CHART_STYLE_MAY_DIFFER`**: `rows`-based charts emit editable native OOXML `<c:barChart>` + embedded `.xlsx` workbooks; visual styling follows PowerPoint defaults.
- **`PPTX_WATERFALL_EDITABLE_SHAPES`**: `chart_waterfall` with `visualData.waterfall` exports as editable PowerPoint shapes + labels (preserving exact subtotal/total math).
- **`PPTX_TRACKS_STATIC` / `PPTX_ADVANCED_TRANSITION_OMITTED`**: Continuous keyframe tracks are flattened; `zoom`/`morph` transitions are omitted in PPTX.
- **`PPTX_VIEWER_UNVERIFIED`**: Successful `.pptx` generation is NOT proof of identical desktop PowerPoint rendering or animation/timing playback compatibility until OOXML timing and visual slides are inspected in an actual viewer. A static SVG/PNG render does not validate PowerPoint motion playback. Never suppress this diagnostic.
