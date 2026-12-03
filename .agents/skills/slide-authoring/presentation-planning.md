# Presentation Planning & Source Grounding

Great slides begin with narrative structure, not template picking. Plan the deck before issuing write commands.

## 1. Intake Analysis

Capture these parameters before outlining slides:
- **Purpose & Context**: Live spoken talk (`live_talk`: sparse projection anchors + rich speaker notes) vs standalone analytical report (`self_reading`: self-contained labels, units, `split-left` narrative trays, and takeaways).
- **Defaults-First Short Briefs**: When a prompt omits theme, layout, or slide count, infer appropriate defaults from audience, mode, and deck type, state assumptions + unknowns concisely, and proceed. Only ask 1 concise bundled batch (max 3–4 questions) when a local logo path, copy lock, or core objective is genuinely ambiguous.
- **Audience & Expertise**: Executive, peer researchers, students, engineers, or general public. Match terminology and conceptual density.
- **Language & Script**: `en-US` or `vi-VN` (or explicit `bilingual`). Plan slightly shorter headlines in Vietnamese to accommodate diacritics and longer multi-syllable phrases.
- **Duration & Pacing**: ~1–2 minutes per slide for live talks (default **6–12 slides** when structure allows, one focused core idea per slide, zero filler slides); never cram 5 minutes of speech onto 1 slide.
- **Constraints & Rubrics**: Required slide count (pass `includeCover: false` to `generate_deck` or build exact N slides directly without an unrequested cover), exact-title locks vs flexible takeaway copy, required footer/author line, grading rubric items, or verbatim speaker notes.
- **Existing-Deck Adaptation**: When tailoring an archival presentation for a new audience, back up (`create_backup`) or copy it (`import_deck`) rather than overwriting the source in place; preserve existing Brand Kit, fonts, and validated facts.

## 2. Narrative Arcs by Presentation Type

Do not force personal stories, academic papers, or architecture reviews into a startup pitch deck:

| Presentation Type | Recommended Narrative Arc |
|---|---|
| Personal Reflection / Student Talk | Hook / Question → Turning-Point Experience → Core Principle → Concrete Practice → Memorable Takeaway |
| Academic Research / Defense | Research Question → Method & Sample → Evidence & Results → Limitations → Implications & Citations |
| Technical Architecture | System Context & Goals → Architecture Topology → Request / Data Flow → Trade-offs & Code → Benchmarks |
| Business / Financial Review | Headline KPI Summary → Period Bridge (`chart_waterfall`) → Segment Drivers → Action Plan |
| Startup Pitch / Product Proposal | Status Quo & Friction → Before → After Shift → Traction/Metrics → Roadmap → Decision Request |
| Executive Decision (BLUF) | Recommendation Up Front → 3 Supporting Pillars → Risks & Trade-offs → Resource Ask & Timeline |
| Workshop / Classroom Lecture | Learning Objective → Intuitive Hook → Formal Concept (`math`/diagram) → Guided Practice → Summary |

## 2B. Six High-Impact Opening Slide Patterns

Choose an opening hook matched to the presentation genre (never start a serious talk with a generic filler agenda):
1. **Bold Cover Statement (`title` / `cover`)**: Crisp thesis title + domain subtitle + presenter/date footer (`minimal-swiss` or `academic-professional`).
2. **Full-Bleed Visual Metaphor (`image` + `layout: "photo-full-bleed"`)**: High-resolution evocative photo + dark gradient scrim + short headline (`editorial-premium` or `dark-professional`).
3. **Hero Metric Shock (`action-number` or `big-numbers`)**: Open directly with one undeniable baseline number + right-hand context to earn immediate attention.
4. **Provocative Question (`headline2` + `layout: "manifesto"`)**: Oversized `76–92px` question or paradox with hairline divider—ideal for keynotes and reflection talks.
5. **Before → After Tension (`stackDiagram` + `layout: "before-after"`)**: Contrast current pain against desired state on Slide 1–2 when pitching change.
6. **Executive BLUF Summary (`textBoxGrid` + `layout: "bento"`)**: Put the final recommendation and 2–3 decision pillars upfront for time-pressed leadership reviews.

## 3. Source-Grounding & Exact-vs-Flexible Copy Discipline

Classify every claim mentally before placing it on a slide:
- **Exact-locked copy & counts**: When the user specifies an exact title, exact slide count, or exact wording/metrics, preserve them verbatim without adding an extra cover slide or inventing extra claims.
- **Baseline vs Target vs Achieved**: Explicitly tag unmeasured targets (`kind: "target"`, `baselineValue` distinct from `value`) and never invent achieved empirical results.
- **User-supplied facts & personal stories**: Preserve meaning, tone, and specific examples verbatim where required.
- **Verified dataset rows**: Represent exact numbers, units, and missing gaps (`null`) faithfully.
- **Assistant-generated framing**: Allowed only for concise structural headings, transitions, or clearly labeled illustrative examples—never disguised as empirical data, grades, citations, or quotes.

If data is missing, do NOT invent `87%` or `n = 500` to make a chart slide look busy. Switch to a qualitative narrative or conceptual layout instead.

## 4. Semantic `SlideIntent` Blueprint & Candidate Tradeoffs

Before calling `create_slide` / `batch_commands`, define a compact `SlideIntent` blueprint per slide (including at least 2 candidate archetypes when ambiguity exists, then compare via `preview_commands` before committing):

```yaml
slide: 3
role: Concrete application
objective: Contrast multitasking against finishing one task before starting the next
main_message: Pick one task, finish it, then move on
exact_title_locked: false
data_status: qualitative
candidates: [flow_chart (icon-above, 1 active), stackDiagram (priority-focus)]
chosen_archetype: flow_chart (icon-above nodes, 1 active + 4 planned)
layout_mode: default
on_slide_text: Title + short framing body (never echo title) + 5 task labels
speaker_notes: Verbatim spoken script + delivery cue (kept out of slide body)
density_target: Low-to-moderate (scannable in <4 seconds)
```

## 5. Deck Skeleton, Template Share & Asset Discipline

- **Placeholder Skeleton First**: For multi-slide decks, initialize the deck (`create_deck`), create stable-UUID placeholders via `create_slide` with `template: { id: "slidePlaceholder" }`, track every planned beat by its `slideId`, and replace each placeholder in-place via `switch_template` rather than duplicating slides blindly. Clear or replace every `slidePlaceholder` before delivery.
- **Template Proportion Cap (~1/3 Rule)**: In addition to avoiding 3 consecutive repeats (`maxConsecutiveSameTemplate < 3`), keep any single body template below roughly **1/3 of the deck** unless content structure genuinely requires uniformity, and vary `layout` (`split-left`, `bento`, `open-metaphor`, `priority-focus`) whenever repeating a template family.
- **Unique Non-Logo Imagery**: Each non-logo photograph (`assetSha256`) should appear at most once per deck so repeated imagery never creates template fatigue.
