# Shared-element transition review

The scoped change exercises MOT-03 and MOT-05 through the same scene renderer in Presenter and offline HTML. Authors reuse an exact scene target ID on the two slides and declare it on the incoming transition. The paired test uses a synthetic foreground rectangle moving from x=200 to x=940, growing from 220 to 300 logical pixels wide, and changing from warm orange to blue. The HTML browser test pauses at 300 ms of the 600 ms transition and measures x=285 and width=130 at half-size output. The midpoint fill is RGB 95, 76, 80.

The first offline preview exposed a native SVG height that displaced its canvas by 270 CSS pixels. The transition container now constrains both dimensions. The test checks that the entire canvas is 540 pixels high at a 960-pixel width, and that the rectangle stays at y=190. The second review showed one moving shape and a stable background. The reduced-motion sample shows the final blue rectangle and the incoming headline with no transition overlay.

| Image in `artifacts/cinematic-review/` | SHA-256 |
| --- | --- |
| shared-offline-mid.png | `d711fadeae261bae06e313062befc02638da2766f51d7f05ee0aa80534b4bab2` |
| shared-offline-reduced.png | `2a7d57bdc234192cb93c3a495926193abd059354de2957d9baf37e8d0d03ca69` |

The first verified subset supports single foreground primitives and preserves the whole-slide crossfade when matching fails. Comparable multi-mark charts, morph combined with per-slide build tracks, and PowerPoint viewer parity remain outside the verified subset. The author reviewed the frame images and diff in a separate pass. No clean release was claimed.
