# Cross-deck slide copy review

Requirements exercised are UX-06, UI-04, ACT-01, ENG-02 and LOC-01. The checkout at `bf3fed1` had the MCP operation, but the Studio rail had no destination picker. The Playwright assertion for the copy action reproduced that omission with exit 1. The old service branch only collected descriptors from RAW reference image arrays, which omitted ordinary image elements and semantic media.

PowerPoint's reuse workflow copies selected slides and applies destination styling by default. Google Slides documents a keyboard path for importing slides and an explicit theme choice. Studio shows the selection count, destination and theme behavior before committing. The dialog appends the selected slides in source order. [PowerPoint reuse slides](https://support.microsoft.com/en-us/powerpoint/reuse-import-slides-from-another-presentation) · [Google Slides keyboard workflow](https://support.google.com/docs/answer/1634140?hl=en)

## Evidence

- A real VI Studio session copied two selected slides into a separate presentation and exposed a link to open it. The destination received a new slide identity and preserved notes, attached image bytes, crop geometry, and alt text. Source data remained byte-for-byte equal in the API result. A destination undo removed the copied slides.
- The browser test edited the destination after the dialog loaded. The stale write produced a conflict and the deck retained one slide. Reloading the destination list preserved the selected ID and allowed the copy at the new revision.
- The SDK preview proposed the same copied slide ID as commit. The stale source revision was rejected. Repeating the accepted request returned the original destination revision. Its native backup imported and rendered an accessible image in a fresh in-memory database.
- The Studio test inspected an exported PPTX and found embedded SVG media and the copied image's description. It also verified the live SVG after opening the destination.
- Escape closed the modal and restored focus to the trigger. Ctrl+K kept the native modal in control. After a successful copy, keyboard focus moved to the destination link. Axe reported zero violations in the sampled 1920×1080 dark state.
- One measured Windows Chromium run recorded **61 ms** from the Playwright click call to observed success feedback for two slides. The sample includes browser automation and the local request. It is a latency observation for this fixture.

## Scoped rating

The implementer separately reviewed the light and dark screenshots and repeated the interaction checks. The **86/100** heuristic score covers this copy workflow. Deck-wide or independent design review remains open.

| Criterion | Score | Observation |
| --- | ---: | --- |
| Navigation and flow | 17/20 | The copy action sits with slide actions and opens the destination after confirmation. Placement is at the end in Studio. |
| Typography and readability | 17/20 | VI labels and theme disclosure fit the modal at 1280 px. The service conflict message still comes through in English. |
| Hierarchy and alignment | 18/20 | One primary action, visible selection count and a destination field with proper grouping. |
| Interaction and feedback | 13/15 | Loading, stale state recovery, success and undo are exercised. A stale source requires reopening the source presentation. |
| Accessibility | 12/15 | Visible focus, native modal, Esc and axe pass. Keyboard-only multiselect, real screen-reader and IME checks remain open across the larger sorter journey. |
| Consistency | 9/10 | Studio surface, focus and button tokens hold in both appearances. |

## Reproduce

- `node scripts/preflight.mjs`, `pnpm typecheck`, `pnpm lint`, `pnpm build` and `git diff --check` exited 0 during the slice. `pnpm exec playwright test tests/e2e/slide-management.spec.mjs -g "copies selected slides" --output artifacts/ui/slide-copy` passed 1/1. `pnpm test:mcp` passed 5/5.
- The VI captures below are stored under `artifacts/ui/slide-copy/`.

| Capture | SHA-256 |
| --- | --- |
| `cross-deck-copy-vi.png` | `ec6de5e1ac6d5c65a5a6bae993f759638ab5a1fa885576c77a5b62af09dff9d6` |
| `cross-deck-copy-vi-dark.png` | `03731fdc006967c78de2ac75955fec10e22fd1dae8cab706ac5950eddfd75099` |

Mixed source-language interpretation, destination positioning in Studio, and independent review still need product evidence. The next UX rating should also cover a dense chart and template workflow.
