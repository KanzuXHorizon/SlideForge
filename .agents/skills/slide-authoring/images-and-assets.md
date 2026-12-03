# Images, Media & Local Assets

SlideForge operates offline-first with strict asset sanitization and provenance tracking.

## 1. Sourcing Watermark-Free Photos & Safe Asset Ingestion

- **Search & download watermark-free stock photos** locally with `pnpm image:fetch -- --query "<keywords>" --count 2` (or `node scripts/fetch-stock-image.mjs --query "..." --orientation landscape --dry-run`). It defaults to zero-key CC0/CC-BY/Public Domain sources (**Wikimedia Commons** & **Openverse**) or **Unsplash** / **Pexels** when `UNSPLASH_ACCESS_KEY` / `PEXELS_API_KEY` is configured, blocks watermarked stock domains, verifies magic bytes, and writes provenance `.meta.json`.
- Import local PNG, JPEG, WebP, or sanitized SVG assets via `import_asset({ bytesBase64, requestId })` or Studio upload.
- Inspect existing deck/workspace assets with `list_assets`.
- Attach images via `visualData.mediaMeta.assetSha256`, per-item `items[].imageAssetSha256` (for multiple example/use-case photos on one slide), `slide.reference.images`, or freeform `objectShape` (`shape: "image"`).

## 2. Media Layout Options & 7 Geometric Image Masks

All `mediaMeta.mask` and per-item `items[].imageMask` support **7 masks**: `none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`.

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
