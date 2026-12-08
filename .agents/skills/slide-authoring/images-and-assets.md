# Images, Media & Local Assets

SlideForge operates offline-first with strict asset sanitization and provenance tracking.

## 1. Sourcing Watermark-Free Photos & Safe Asset Ingestion

- **Search & download watermark-free stock photos** locally with `pnpm image:fetch -- --query "<keywords>" --count 2` (or `node scripts/fetch-stock-image.mjs --query "..." --orientation landscape --dry-run`). It defaults to zero-key CC0/CC-BY/Public Domain sources (**Wikimedia Commons** & **Openverse**) or **Unsplash** / **Pexels** when `UNSPLASH_ACCESS_KEY` / `PEXELS_API_KEY` is configured, blocks watermarked stock domains, verifies magic bytes, and writes provenance `.meta.json`.
- Import local PNG, JPEG, WebP, or sanitized SVG assets directly from disk via `import_asset({ filePath, requestId })` (preferred — avoids base64 context bloat) or via `import_asset({ bytesBase64, requestId })` / Studio upload.
- Inspect existing deck/workspace assets with `list_assets`.
- Attach images via `visualData.mediaMeta.assetSha256`, per-item `items[].imageAssetSha256` (for multiple example/use-case photos on one slide), `slide.reference.images`, or freeform `objectShape` (`shape: "image"`).

## 2. Media Layout Options & 7 Geometric Image Masks

All `mediaMeta.mask` and per-item `items[].imageMask` support **7 masks**: `none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`.

- **PPTX Mask Fidelity & Size**: `none`, `rounded`, `pill`, and `circle` export via native OOXML image geometry (`rect`, `roundRect`, `ellipse`) keeping the original compact JPEG/PNG bytes untouched. Complex clip masks (`arch`, `diamond`, `hexagon`) rasterize once at exact logical slide dimensions (`1×` PNG) without inflating `.pptx` size.
- **Freeform Multi-Element Grids (`authoring`)**: When building bespoke multi-tile photo boards (e.g., 4×3 grids with staggered per-tile entrance animations), use `template: { id: "authoring" }` (with `layout: "blank"` / `"freeform"`, or simply insert `insertElement` shapes). Whenever `shapes` / elements are authored—or `layout` is `"blank"` / `"freeform"`—SlideForge automatically omits the default placeholder box and `"Classic freeform authoring canvas"` text. Use `autoChoreograph` (`style: "cinema"`) to stagger all `shape:<uuid>` elements cleanly.

| Use Case | Template / Field | Behavior |
|---|---|---|
| Cover artwork alongside headline | `title` + `reference.images` (1–4 hashes) | Cover reflows text left (`900px`) and renders artwork cleanly on the right (`696x812` grid) |
| Full-bleed atmospheric photo hero | `image` + `layout: "photo-full-bleed"` + `mediaMeta` (`assetSha256`, `fit: "cover"`, `overlay: "gradient-left"\|"gradient-bottom"\|"dark-scrim"`) | Edge-to-edge photo with linear directional gradient scrim and high-contrast lower-left typography |
| Editorial 50/50 split photo + story | `image` + `layout: "photo-split-left"` or `"photo-split-right"` + `mediaMeta` (`fit: "cover"`, `mask: "none"\|"rounded"\|"circle"\|"arch"\|"pill"\|"diamond"\|"hexagon"`) | 50% crisp photograph (including circular/arch/diamond frames) + 50% dedicated headline & body column |
| Asymmetric Magazine Mosaic (3–4 photos) | `collage` + `items` (3 or 4 items with `imageAssetSha256` + optional `imageMask`) | Left tall hero photo (`52%` or `48%`) + stacked/paired right tiles with two-tier title + description captions |
| Multi-example / Use-case photo grid | `textgrid_photos` + `items` (2–6 items, each with `imageAssetSha256`, `imageMask`, `title`, `body`) | Renders each example/use-case photo in its own framed card with `cover` fit and clean two-line caption |
| Team / Speaker circular portraits | `team` or `long_bio` + `items` (`imageAssetSha256`, default `circle` portrait mask) | Circular portrait crop paired with role title and bio |
| Device frame + callouts | `product_laptop` + `items` (<=3 callouts) | Device viewport + feature bullets |

## 3. Image Rules & Honest Fallbacks

- Only insert images that carry genuine narrative, evidentiary, or illustrative weight. Never attach irrelevant decorative photos, and never reuse the same non-logo image across multiple slides (`DUPLICATE_NON_LOGO_IMAGE`).
- Do not use stock illustrations or fake static images to represent quantitative chart data—use `chart_*` templates.
- Respect aspect ratios (`fit: "cover"` for editorial frames or `preserveAspectRatio="xMidYMid meet"` for contained diagrams) and specify `mediaMeta.alt` / `mediaMeta.caption` for accessibility and attribution.
- If no authorized image asset is available locally, prefer typographic, icon-led (`textgrid_vertical_icons`), or conceptual diagram compositions rather than emitting ungrounded placeholder boxes in final deliverables.

## 4. Editorial Illustrations & Vector Motion
Choose an illustrated-explainer direction when a human scenario, classroom situation, or abstract role is the clearest way to make the message concrete. Keep the illustration tied to the slide's claim; use a real chart for quantitative evidence and a semantic diagram when relationships or sequence carry the meaning. Do not add a character or illustration just to fill whitespace.

- Use one dominant illustration with a small number of supporting cards or labels. Keep copy as editable text and retain the established deck theme; a navy/teal/mint palette is an optional treatment, not a required theme.
- Use a user-provided or licensed local illustration. Import SVG through the normal sanitized asset flow and keep its source/license and alt text. Treat an imported SVG as one placed asset unless the document explicitly models its parts as separate scene elements; do not promise that individual paths remain editable in Studio or PowerPoint.
- If parts need to animate independently, model those meaningful parts as separate scene elements with stable IDs and use supported motion presets. Do not rely on embedded SVG scripts, SMIL, external references, or CSS animation. Prefer a brief entrance or reveal that explains reading order; keep the static composition understandable and honor reduced motion.
- Before claiming animated PowerPoint support, inspect the generated PPTX fidelity report and verify the specific asset and motion combination in the supported export path. Unsupported tracks must stay explicitly static or use a verified native effect; never imply parity from the Studio/HTML preview alone.
- Prefer existing image/media, split, and card compositions. If the current template cannot express the needed relationship, use a semantic diagram or request a missing engine capability instead of flattening all slide content into a screenshot.
