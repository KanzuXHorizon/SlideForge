# Studio image editing and live preview benchmark

This review covers the local image authoring subset of UI-02, UI-03, UI-04, ACT-01, EXP-01, LOC-01 and PER-01. The baseline at `ed737e1` could insert images and edit their geometry. The browser crop test reproduced the missing controls with exit 1.

PowerPoint documents preserving proportions while cropping and adjusting the visible area. Beautiful.ai puts image replacement and adjustments with the image controls. SlideForge keeps the saved frame, uses margins for precise keyboard input, and shows a service-rendered preview before saving. [PowerPoint image crop](https://support.microsoft.com/en-us/office/graphics-visuals/crop-a-picture-to-fit-in-a-shape) · [Beautiful.ai photos with text](https://support.beautiful.ai/hc/en-us/articles/40185124152077-Photos-with-Text)

## What was verified

- Studio's bilingual **Shapes and images** panel previews crop margins without changing the revision. Opposing margins that leave an empty area disable Preview and Save. Reset returns the full frame and can be saved.
- Replacing a selected image preserves its element ID, geometry, crop and authored alt text. Browser checks exercised undo, redo and reload. Review the authored description when a replacement depicts something different.
- The SDK exercised `updateImageCrop`, `replaceAsset` and the optional image `alt` in `updateStyle`. Out-of-frame margins and unavailable replacement assets produced typed errors. Studio's preview has an accessible description and the SVG contains escaped alt text.
- The exported PPTX exposes an editable picture with the expected `a:srcRect` offsets and escaped `descr`. Desktop PowerPoint rendering and assistive-technology playback of this specific fixture remain unverified.

## Preview performance

The Studio preview client requests only the active slide when it has an explicit slide ID. Other consumers can request deck scope or use the existing default. The service still validates proposed edits against the same revision. Only the render and quality-report projection is narrowed.

The benchmark used Windows, Node 22.23.0 and Chromium 151.0.7922.34. It alternates the two scopes on the same 24-slide Vietnamese deck, discards 3 paired warm-ups and records 12 measured runs per scope. Every pair asserts the same rendered SVG, slide quality output and renderer hash. The saved revision remains unchanged.

| Service preview scope | Entries rendered | p50 | p95 |
| --- | ---: | ---: | ---: |
| Whole deck | 24 | 255.42 ms | 285.20 ms |
| Active slide | 1 | 13.60 ms | 18.87 ms |

The measured p95 decreased by 93.4%. This is service processing time. Browser transfer, parsing and image decode are outside the timed portion. The full benchmark also retains the existing scene compile and screenshot thresholds.

## Scoped UI rating

The implementer performed a separate visual and correctness pass using the repository review rubric. The score of **85/100** covers the sampled image inspector states. It does not supply the independent review required for release-wide design acceptance.

| Criterion | Score | Observation |
| --- | ---: | --- |
| Navigation and flow | 16/20 | Selection, crop and replacement share the same inspector. Replacement requires scrolling on the smaller viewport. |
| Typography and readability | 17/20 | Margin labels, percentage units and alt text remained legible in VI. The native file-picker chrome uses the browser language. |
| Hierarchy and alignment | 17/20 | Crop controls group into two columns and the slide stays visible. Insertion and selected-image editing share one disclosure panel. |
| Interaction and feedback | 13/15 | Non-mutating preview, validation, reset, and persistent history. On-canvas crop handles remain open. |
| Accessibility | 13/15 | Keyboard Tab advances across crop fields and axe reported zero violations in the sampled dark editor state. Manual screen-reader and IME checks remain open. |
| Consistency | 9/10 | The inspector uses existing spacing, focus and appearance tokens. |

## Reproduce

- `pnpm build`, `pnpm lint`, `pnpm typecheck` and `pnpm test:architecture` exited 0.
- `pnpm exec playwright test tests/e2e/studio-polish.spec.mjs -g "inserts a local image" --output artifacts/ui/image-editing` passed 1/1. Visual review inspected the 1280×720 light and 1920×1080 dark VI captures.
- `pnpm test:mcp` passed 5/5, `node --test tests/export/formats.test.mjs` passed 3/3, and `pnpm bench` exited 0.

| Artifact | SHA-256 |
| --- | --- |
| `studio-image-crop-vi.png` | `e5dfaac4108f15826c8faaf79186da7ad40c60b7703036ee268113dc8a3e896d` |
| `studio-image-crop-vi-dark.png` | `e0519adf17b4246bf243d9b1dae6a544b8ec5f4a5b7427b3a01cb78ae5968790` |

A reusable media picker, image drag/drop and cross-deck image portability still need product coverage. The next UI audit should cover a dense chart and template workflow as well as the image inspector.
