# MCP editorial photo transition review

A local stdio client authored two Vietnamese slides with the Apollo 17 photograph AS17-148-22727. The opening uses a full-bleed crop, a dark scrim and a white headline. The second slide places the same photograph next to an explanation and the source caption. Both use the same asset hash and a centered cover fit. Light Academic Professional and Dark Professional were rendered and inspected. The latter keeps the dark palette across the transition. [NASA original photo and attribution](https://science.nasa.gov/resource/the-blue-marble/)

The MCP protocol test initially reproduced a full-slide fade. Both image layouts now expose `artwork:photo` while preserving their own captions and foreground layers. Chromium sampled the shared photo viewport at 300 ms of a 600 ms transition. Its logical viewport is x=40, y=60, width=1400 and height=924. SVG uses centered cover sizing at that viewport to preserve the photo aspect. The test checks photo placement beneath copy and checks that a masked variant degrades to crossfade rather than producing a false match.

A native PowerPoint 16.0 video showed the globe flattened. The visible picture frames had the expected slide sizes but both source crop rectangles were zero. PptxGenJS uses image `w/h` to derive the source ratio before it assigns the output frame in the sizing options. The exporter now supplies the asset ratio separately. A temporary fade control and a corrected native control confirmed that the problem was in the image crop, rather than the decision to use Morph. The final unmodified MCP export preserves native Morph and gives both pictures the editable name `!!artwork:photo`. Chromium decoded its exported Office video. At 2.30 seconds, the estimated globe width-to-height ratio is 0.982, compared with 1.379 in the defective initial video. The estimate uses bright pixels inside the same globe region and is a shape comparison, not a color or brightness measurement. [PptxGenJS image sizing](https://gitbrent.github.io/PptxGenJS/docs/api-images.html)

| Artifact in `artifacts/cinematic-review/` | SHA-256 |
| --- | --- |
| `blue-marble-nasa.jpg` | `a68408d781f529434e210cf261c43fb529754659e300bbc9385a71441ecc0a83` |
| `dark-image-story-mid.png` | `90b6ea8eb3d2c6eb10275c9c925500e0a2bef96e80e7b07d728603e800cdc458` |
| `photo-final-office-2_3.png` | `bafe00152bc96eec385777fefc5f3b7a1cbdfa7186cbaa5cd5565137cc39f4c8` |
| `image-story-final-powerpoint.mp4` | `2e26d123e5fbb8a90bfeb03700bbe9256c04025454e09496939f03599f26055b` |

Build, lint, architecture, 10 MCP tests, visual suite, 16 Node export tests, 5 export browser tests and the two-window Presenter test passed. Source credits were visually verified. Presenter and offline use the same shared SVG renderer. Verification covers an unmasked, uncropped image-led pair and one real Office playback. The author inspected the images and checked the diff separately. Morph with different assets, advanced crop masks, multi-node diagram persistence, broader color consistency and clean release verification remain open.
