# Images, Media & Local Assets

SlideForge operates offline-first with strict asset sanitization and provenance tracking.

## 1. Safe Asset Ingestion

- Import local PNG, JPEG, WebP, or sanitized SVG assets via `import_asset({ bytesBase64, requestId })` or Studio upload.
- Inspect existing deck/workspace assets with `list_assets`.
- Attach images to slides via `slide.reference.images` (array of verified `sha256` hashes) or freeform `objectShape` (`shape: "image"`).

## 2. Media Layout Options

| Use Case | Template / Field | Behavior |
|---|---|---|
| Cover artwork alongside headline | `title` + `reference.images` (1–4 hashes) | Cover reflows text left (`900px`) and renders artwork cleanly on the right (`696x812` grid) |
| Full-bleed atmospheric photo hero | `layout: "photo-full-bleed"` + `mediaMeta` (`assetSha256`, `fit: "cover"`, `overlay: "gradient-left"\|"gradient-bottom"\|"dark-scrim"`) | Edge-to-edge photo with linear directional gradient scrim and high-contrast lower-left typography |
| Editorial 50/50 split photo + story | `image` + `layout: "photo-split-left"` or `"photo-split-right"` + `mediaMeta` (`fit: "cover"`, `mask: "none"\|"rounded"\|"circle"`) | 50% crisp photograph + 50% dedicated headline & body column |
| Hero image + caption | `image` + `reference.images[0]` or `mediaMeta.assetSha256` + `items[0]` | Renders verified image inside framed slot with caption below |
| Multi-image showcase | `textgrid_photos` / `collage` + `reference.images` | Renders each attached hash in its own grid card with caption |
| Device frame + callouts | `product_laptop` + `items` (<=3 callouts) | Device viewport + feature bullets |

## 3. Image Rules & Honest Fallbacks

- Only insert images that carry genuine narrative, evidentiary, or illustrative weight. Never attach irrelevant decorative photos.
- Do not use stock illustrations or fake static images to represent quantitative chart data—use `chart_*` templates.
- Respect aspect ratios (`preserveAspectRatio="xMidYMid meet"` in SVG, proportional scaling in PPTX) and specify `mediaMeta.alt` / `mediaMeta.caption` for attribution.
- If no authorized image asset is available locally, prefer typographic, icon-led (`textgrid_vertical_icons`), or conceptual diagram compositions rather than emitting ungrounded placeholder boxes in final deliverables.
