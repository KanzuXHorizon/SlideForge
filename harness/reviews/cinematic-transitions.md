# Cinematic transition review

## Findings

- The layered flow builder generated `withPrevious` tracks without dependencies for click builds. The existing planner correctly rejected the timeline. All layers now use the click stage as the timing anchor, with separate offsets for connectors, nodes, and chart bars.
- Reduced-motion evaluation advanced delayed tracks individually. It now settles each activated stage at once, while pending click stages remain pending.
- Drawing two partially transparent pages exposed the viewer background during crossfade and zoom. The outgoing slide now stays opaque until the incoming full-slide blend is complete. Native presenter SVG and offline HTML consume the same transition playback samples.
- Native presenter SVG still renders morph as a whole-slide crossfade. The renderer receives mounted pages, so its current path has no per-object correspondence. PPTX transition markup does not prove shared-element playback in native presenter or HTML. Keynote's documented behavior suggests testing persistence with the same object changing position before widening the eligible set. [Apple Keynote](https://support.apple.com/guide/keynote/tanff5ae749e/mac)

## Evidence

The new click-build regression reproduced a missing-dependency error before the fix. Build of the MCP server dependency graph passed. `pnpm test:motion` passed 9 tests including deterministic coverage of all 50 presets. `pnpm test:presenter` passed the two-window browser test. Chromium paused the actual SVG transition at the sampled times. The pixel at (8, 8) showed the expected opaque blend despite the magenta page background. Reduced motion disabled the transition and showed the incoming page.

| Image in `artifacts/cinematic-review/` | RGB | SHA-256 |
| --- | --- | --- |
| start.png | 16, 32, 56 | 2d11bc67eea2fa0267ad7b96a5b5a317e2337c3d95ecae79c81a30ba7c8f2d82 |
| mid.png | 57, 66, 80 | 22b8a9383403922ce62b28b67fc709c0d4df62afa6f18a32fd325a78c0fd9a89 |
| end.png | 98, 100, 104 | bb1590565137c415924f206368c6090e95c9dcb3e4eb57567abe5c86a929cbec |
| reduced.png | 98, 100, 104 | 64fef0e9157b087369a66eebf7c9a5ceebba44f76e1418e2d71091f4909a4166 |

Working tree review only. This slice exercises MOT-01, MOT-03 and MOT-05. It does not certify all export viewer behavior, shared-element morph, or an agent-authored cinematic deck.
