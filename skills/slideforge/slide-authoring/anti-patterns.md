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
| **Dead Container Void** | Giant bordered rectangles whose inner copy fills <10% height with >60% empty dead space (`UNDERUSED_PANEL`) | Feels hollow and template-stamped | Tighten panel height to measured content or switch to `open-metaphor` / `priority-focus` |
| **Excessive Letter-Spacing** | Stretched tracking >0.25em on labels or headings (`EXCESSIVE_LETTER_SPACING`) | Breaks word recognition at projection distance | Keep eyebrow tracking <=0.12em and body tracking at `0` |
| **Rainbow Diagram Clutter** | Unrelated bright rainbow fills on ordered stages (`pyramid`, `funnel`, `target`, `cycle_diagram`) | Visual noise obscures progression and hierarchy | Rely on SlideForge's theme-native tonal progression (`tonalPalette`) |
| **Mismatched Icon Halo Tint** | Custom `item.accentColor` paired with clashing default `accentSoft` halo | Creates distracting color dissonance | Let `softTint` derive a harmonious background tint and ring automatically |
| **Disconnected Diagram Callouts** | Floating labels or undirected rings lacking leaders/arrowheads (`cycle_diagram`, `target`, `pyramid`) | Forces viewer to guess mapping and flow direction | Use leader lines, anchor dots, tangent arrowheads, and explicit directional cues |
| **Unresolved Placeholder Slide** | Leftover `slidePlaceholder` draft left in a finalized deck (`UNRESOLVED_PLACEHOLDER_SLIDE`) | Exposes unfinished work-in-progress chrome to the audience | Replace every `slidePlaceholder` via `switch_template` or remove via `trash_slide` before finalizing |
| **Dominant Template Overuse** | One template+layout exceeds ~1/3 of a multi-slide (>=6 slide) deck (`DOMINANT_TEMPLATE_OVERUSE`) | Makes the presentation feel template-stamped even without 3 consecutive repeats | Vary `layout` (`split-left`, `bento`, `open-metaphor`, `priority-focus`) or switch archetypes |
| **Duplicated Non-Logo Photos** | Identical photo `assetSha256` reused across multiple slides (`DUPLICATE_NON_LOGO_IMAGE`) | Dilutes visual storytelling and signals stock filler | Keep brand logos in `theme.brand`; use distinct verified `assetSha256` photos per slide |
| **Redundant Title / Body Echo** | `slide.body` or `visualData.subtitle` restates `slide.title` or duplicates each other (`REDUNDANT_COPY`) | Wastes vertical space and creates visual noise | Keep takeaway in `title`; reserve `subtitle` for concise signposting and `body` for new context |
| **False Equal-Spaced Timeline** | Unequal durations rendered on equal spacing without disclosure | Misleads audience on relative time allocation | Pass `visualData.timeline` with `mode: "proportional"` and numeric `duration`s, or omit durations so sequence discloses not-to-scale |
| **Low-Contrast Brand Accent Text** | White small text on bright orange or bright orange text on white canvas | Fails WCAG AA and washes out on projectors | Use `theme.accent` for bars/rules with dark `onAccent` and `theme.accentAccessible` for text |

## Ordered Anti-Slop Polish Pass & Severity Triage

Before editing a messy deck, diagnose first and polish in strict dependency order:
- **Severity Triage**: Classify `validate_deck` output as **Heavy** (`blockingCount > 0`), **Light** (`warningCount > 0`), or **Healthy** (`0/0` — polish typography/rhythm only).
- **Content over Chrome**: Strip gratuitous gradients, decorative sparkles, empty badges, and heavy box shadows; let real data, photography, and typography carry the slide.
- **Ordered 7-Pass Polish**: Apply fixes in order—(1) Copy & Action Titles → (2) Layout & Whitespace → (3) Typography & Hierarchy → (4) Color & Contrast → (5) Icons & Media → (6) Motion & Timing → (7) Export Fidelity—rather than random ad-hoc tweaks.
