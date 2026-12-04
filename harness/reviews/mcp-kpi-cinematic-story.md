# MCP-authored cinematic KPI story

An MCP stdio client created a synthetic Vietnamese two-slide presentation with a linked `31 giờ` statistic. The first slide centers the number with the 17-hour improvement in its headline. The following slide attaches the same number to the March data point. The focused series and linked value use one theme accent. The baseline is dashed, and the final chart retains its source and visible axes. Both slide validations report zero contrast failures.

The first protocol run showed only the whole-slide crossfade. The compiler now identifies the editable value separately from its label and existing animation target. The browser freezes its position at 300 ms of the 600 ms transition, with identical `31 giờ` text. Reduce Motion reveals the full incoming chart. An explicit negative test edits March to 32 and confirms crossfade fallback. The unmodified value on the introduction remains 31.

PowerPoint 16.0 opened the exported PPTX and created a 1280×720 video at 30 fps. The editable value on both slides is named `!!linked-stat:actual:value`. Chromium decoded the video, and an accent pixel check located the orange KPI at x=538–743 on the first slide, x=658–821 as it moved, and x=952–1011 in the final endpoint label. The sampled native morph brings in surrounding content at different times from HTML. The recorded frames establish this example's movement and arrival, while broader cross-viewer equivalence remains open. [PowerPoint CreateVideo](https://learn.microsoft.com/en-us/office/vba/api/PowerPoint.Presentation.CreateVideo)

| Artifact in `artifacts/cinematic-review/` | SHA-256 |
| --- | --- |
| `kpi-story-start.png` | `006a3305152cb998f9d2f7334449e2bb7d8695562108d2e04b06179d957e1862` |
| `kpi-story-mid.png` | `69ab4759944229d19faa68ca5a125d39836d2da65b84ce8702b40b41b12b6661` |
| `kpi-story-reduced.png` | `d0f5a048419aceb206bff62e79011b473987d9788e098a6b19053b92f5700701` |
| `kpi-story-powerpoint.mp4` | `693bf173f403f541a2db9613f81a30889cfe6274da441dc096d9e933adc123e6` |
| `kpi-office-2_15.png` | `a0851a6512270581ddd4bef1aeb95c9b65f351986eabd8b90fbee980d91be4df` |
| `kpi-office-3_2.png` | `1666f020ad08e549d84787612c2a216bf9ac0c0a683a70b0ca449ad44db6745a` |

Build, lint, all 9 MCP protocol tests, 10 motion tests, 16 Node export tests, 5 export browser tests, and the architecture check passed. The author separately inspected the HTML and Office frames and reviewed the diff. This synthetic story exercises DES-01, VIS-02, MOT-03, MOT-05, MOT-06 and EXP-02 locally. Independent visual review, image- and diagram-led stories, broader semantic color art direction and a clean release are still open.
