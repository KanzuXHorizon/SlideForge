# Studio focus, appearance, and viewport review

Requirements exercised are UI-02, UI-04 and LOC-01. The scoped fixture is a saved Vietnamese title slide in Studio on Windows, Node 22.23.0 and Chromium 151.0.7922.34. Baseline product code is `2ca2096`. Existing release coverage remains in the release audit.

## Product research

- PowerPoint documents separate normal and sorter views, plus keyboard navigation between panes. This supports preserving the user's chosen slide view when switching to a different working mode. [PowerPoint views](https://support.microsoft.com/en-us/powerpoint/training/choose-the-right-view-for-the-task-in-powerpoint) · [Keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/powerpoint/use-keyboard-shortcuts-to-create-powerpoint-presentations)
- Beautiful.ai lets authors preview several layouts for existing content. SlideForge's existing alternatives preview already covers that interaction. This iteration gives authors more canvas space to inspect the applied layout. [Beautiful.ai slide editing](https://support.beautiful.ai/hc/en-us/articles/43350069148557-Create-and-Edit-your-Slides-with-Slide-AI)
- Gamma documents manual and AI editing modes and an Original/Modified comparison. Its approach informed the decision to make context changes explicit and reversible. [Gamma editing modes](https://help.gamma.app/en/articles/8033284-how-do-i-edit-my-content-with-ai)
- WCAG 2.2 focus visibility and target size guided the keyboard and automated accessibility checks. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)

These are documented capabilities. The before-and-after measurements use the same local SlideForge flow.

## Browser benchmark

All sizes are viewport CSS pixels. Each layout row was observed in both system appearance settings.

| Check | Baseline | Updated |
| --- | ---: | ---: |
| 1280×720 document vertical overflow | 5 px | 0 px |
| 1920×1080 document vertical overflow | 0 px | 0 px |
| 1920×720 document vertical overflow | 150 px | 0 px |
| 1920×720 slide bottom relative to viewport bottom | 106 px below | 40 px above |
| 1280×720 preview width in the regular editor | 660 px | 668 px |
| 1280×720 preview width in focus mode | Unavailable | 1060 px, 59% wider than the updated regular editor |
| Editor follows both OS color schemes | 1/2 | 2/2 |
| Horizontal document overflow across all six configurations | 0 px | 0 px |
| Axe violations on the six sampled editor states | 0 | 0 |

The engine baseline from `pnpm bench` had warm compile p50/p95 of 3.92/6.98 ms and render plus capture p50/p95 of 67.12/83.28 ms, 30 samples each. This patch addresses viewport layout and editing UX. Engine timing variation is recorded by the release run.

## Review and rating

The implementer made a second pass through the rendered screenshots and interaction tests using `prompts/REVIEW.md`. This is a scoped heuristic rating using the repository's UI/UX rubric. Independent audit and moderated usability testing remain unverified.

| Criterion | Baseline | Updated | Evidence and remaining deductions |
| --- | ---: | ---: | --- |
| Navigation and flow /20 | 15 | 18 | A labeled toggle restores grid or rail. Focus mode requires returning to the normal editor to change slides. |
| Typography and readability /20 | 15 | 17 | Dark field labels and placeholders use semantic colors. A long VI deck title truncates at 1280 px and is available through the title tooltip. |
| Hierarchy and alignment /20 | 12 | 18 | Slide now fits the shorter viewport. The inspector still presents multiple similarly weighted disclosure panels. |
| Interaction and feedback /15 | 10 | 13 | Unsaved drafts survive mode changes. The mutating palette is disabled while edits are pending. Focus mode presents the saved slide. |
| Accessibility /15 | 10 | 12 | A visible focus ring and axe passes in both schemes. Real IME composition, screen-reader behavior and broader editor states remain unverified in this slice. |
| Consistency /10 | 7 | 9 | Matching surface, field and alert colors across light and dark. Appearance follows system settings. |
| **Total /100** | **69** | **87** | **Sampled desktop editing flow** |

The first dark implementation briefly interpolated button background colors against the new text colors, producing contrast findings during the system appearance switch. Backgrounds now switch together. Large slide images fit against the measured available editor row, including when the toolbar consumes extra height. The focus toggle hides mounted panels so React retains drafts, while editor errors remain visible above the canvas.

## Reproduce and inspect

- `node scripts/preflight.mjs`, `node scripts/audit-kit.mjs`, initial `pnpm bench` and baseline `pnpm test:e2e` exited 0. The baseline viewport regression command exited 1 and captured the overflowing canvas and light-only interface under `artifacts/ui/baseline/`.
- `pnpm build`, `pnpm lint` and `pnpm typecheck` exited 0. `pnpm exec playwright test tests/e2e/accessibility.spec.mjs --output artifacts/ui/updated` passed 2/2. It checks the six fixture configurations, keyboard focus, the unsaved draft, and restoration of grid mode.
- The working images can be reproduced with that Playwright command. Visual review included the cropped 1920×720 baseline, 1280×720 dark Studio, 1920×1080 light Studio, and the focused view. These SHA-256 values identify the local captures.

| Capture | SHA-256 |
| --- | --- |
| studio-vi-1280x720-dark.png | `2a6f41abc3912fa9cda6e878a06e63c9ab6249777809276f8ed01812968a9bee` |
| studio-vi-1920x1080-light.png | `79d827a7a659637b5104952fd824b0d57209590407afa2d3d1a0e97503408ba9` |
| studio-vi-1920x720-light.png | `73ed2214d4abdda21f3d9be3c52ac7dafb0cdc722a0d017490434abd75db7955` |
| studio-focus-1280x720-dark.png | `5bcc057ab6613abac71dbb49a8fa26754c1797db207d755179ad25d1a48fb98e` |

The benchmark should also be extended to a dense chart and template workflow before scoring the entire editor.

## Local image insertion follow-up

This slice exercises UI-02, UI-03, LOC-01 and the existing localhost access policy. Open **Shapes and images**, choose a PNG, JPEG, WebP or SVG file, then select **Insert image**. The localhost adapter applies the existing image byte limit, session and origin checks before calling the asset service. The service validates the content and gives the asset a local provenance and content hash. Studio then commits the existing revision-checked `insertElement` command. The default frame preserves the image ratio within 480×270 logical pixels at x=80, y=608. The existing geometry fields move or resize the image.

The browser assertion reproduced the missing file picker on `98eda31` with exit 1. After implementation, its targeted run exited 0. It verifies that an unsupported file leaves the revision unchanged, insertion stores the descriptor, reloading renders embedded image bytes, undo removes the element, redo restores it, and the file picker has a Vietnamese label. The PNG fixture is generated by Chromium. Visual review confirmed that it renders after reload on the canvas and in the thumbnail. Screenshot SHA-256 is `183f203688acd64b3f42bb58a8d16bd92b1026d942c81c4a127ec3831842d1ce` under `artifacts/ui/local-image/`.

Review identified an irrelevant fill control when selecting an image, which was removed in the same slice. Crop editing, replace-in-frame, per-image alt-text authoring and a reusable media picker remain open. The upload is a separate asset-service call and may leave an unattached local blob if a concurrent revision prevents the subsequent slide edit.
