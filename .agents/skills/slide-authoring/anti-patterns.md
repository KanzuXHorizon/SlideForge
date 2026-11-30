# Anti-Patterns & AI Slop Catalog

Detect and eliminate these patterns during `Plan`, `Critique`, and `Repair`.

| Anti-Pattern | Symptom | Why It Fails | Repair |
|---|---|---|---|
| **Card-Grid Monoculture** | >=75% of body slides use multi-card boxes (`CARD_MONOCULTURE`) or repeat exact `(titleZone, surfaceMode, archetype)` (`MONOTONOUS_COMPOSITION_FINGERPRINT`) | Destroys narrative rhythm and forces relationships into generic boxes | Mix `open-metaphor`, `priority-focus`, `bento`, `photo-split-*`, `chart_*`, `compare-clean`, and `manifesto` |
| **Repetitive Subtitle Stack** | Every slide copies identical top-left title + subtitle + cards stack (`REPETITIVE_SUBTITLE_STACK`) | Mechanical "template-stamped" feel | Vary title positions (`cover-center`, `lower-left`, `split-*`, `manifesto`) and omit filler subtitles |
| **Cryptic Unlabeled Shapes** | Giant circle/clock/hash vectors with zero text (`Too much. Too fast.` baseline) | Audience cannot decode the message without reading speaker notes | Use `textgrid_vertical_icons` with semantic Lucide icons + concise labels |
| **Bare Box-and-Arrow Chain** | Identical grey rectangles with plain arrows for non-linear ideas | Implies rigid sequence and fails to show focus/status | Use `flow_chart` with `variant: "icon-above"`, `status: "active"\|"planned"`, and framing subtitle |
| **Biased A/B Comparison** | Option B accented in bright color when asking audience "A or B?" | Gives away the answer before the speaker asks | Use `stackDiagram` with `layout: "compare-neutral"`. Keep the two prompts at equal visual weight and reveal the answer after the audience responds |
| **Stranded Closing Title** | Small heading + tiny accent bar in 85% empty canvas (`Do less. Do it better.` baseline) | Looks unfinished and lacks closing weight | Use `headline2` with `layout: "manifesto"` and a concrete closing action. Add supporting copy only when it helps the audience apply the message |
| **Abstract Placeholder Transformation** | Empty bordered rectangle + small square on arrow (`Keep what matters` baseline) | Communicates zero concrete insight | Use `stackDiagram` (`layout: "before-after"`) with a representative example and a revised version the audience can read. Use `visual-before-after` when showing relative text density is the point |
| **Fabricated Data / Fake Charts** | Invented `%`, `n=500`, or decorative charts for qualitative prose | Violates source grounding and misleads audience | Remove chart; use qualitative comparison, diagram, or narrative layout |
| **Emoji / Mixed Icon Slop** | Mixing Unicode emojis with outline icons or random decorative icons | Looks amateurish and inconsistent | Search consistent Lucide icons via `search_icons` and only add icons where meaningful |
| **Text Wall / Speech Dump** | Full spoken paragraph pasted into `slide.body` | Unreadable at projection distance; competes with speaker | Move prose to `slide.notes`; keep projection words <=90 and body >=28px |
| **Dashboard Cosplay** | KPI badges, progress bars, and glowing cards forced onto a personal story or lecture | Wrong genre and distracting chrome | Choose `editorial-premium`, `academic-professional`, or `minimal-swiss` with restrained open layouts |
