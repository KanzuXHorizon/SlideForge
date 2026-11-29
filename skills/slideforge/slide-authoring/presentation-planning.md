# Presentation Planning & Source Grounding

Great slides begin with narrative structure, not template picking. Plan the deck before issuing write commands.

## 1. Intake Analysis

Capture these parameters before outlining slides:
- **Purpose & Context**: Live spoken talk (needs sparse projection anchors + rich speaker notes) vs standalone analytical report (needs self-contained labels, units, and takeaways).
- **Audience & Expertise**: Executive, peer researchers, students, engineers, or general public. Match terminology and conceptual density.
- **Language & Script**: `en-US` or `vi-VN` (or explicit `bilingual`). Plan slightly shorter headlines in Vietnamese to accommodate diacritics and longer multi-syllable phrases.
- **Duration & Pacing**: ~1–2 minutes per slide for live talks; never cram 5 minutes of speech onto 1 slide.
- **Constraints & Rubrics**: Required footer/author line, grading rubric items, or verbatim speaker notes.

## 2. Narrative Arcs by Presentation Type

Do not force personal stories, academic papers, or architecture reviews into a startup pitch deck:

| Presentation Type | Recommended Narrative Arc |
|---|---|
| Personal Reflection / Student Talk | Hook / Question → Turning-Point Experience → Core Principle → Concrete Practice → Memorable Takeaway |
| Academic Research | Research Question → Method & Sample → Evidence & Results → Limitations → Implications & Citations |
| Technical Architecture | System Context & Goals → Architecture Topology → Request / Data Flow → Trade-offs & Code → Benchmarks |
| Business / Financial Review | Headline KPI Summary → Period Bridge (`chart_waterfall`) → Segment Drivers → Action Plan |
| Product Strategy / Proposal | Status Quo & Friction → Before → After Shift → Roadmap / Milestones → Decision Request |
| Educational Lecture | Learning Objective → Intuitive Example → Formal Concept (`math` / diagram) → Practice / Summary |

## 3. Source-Grounding Discipline

Classify every claim mentally before placing it on a slide:
- **User-supplied facts & personal stories**: Preserve meaning, tone, and specific examples verbatim where required.
- **Verified dataset rows**: Represent exact numbers, units, and missing gaps (`null`) faithfully.
- **Assistant-generated framing**: Allowed only for concise structural headings, transitions, or clearly labeled illustrative examples—never disguised as empirical data, grades, citations, or quotes.

If data is missing, do NOT invent `87%` or `n = 500` to make a chart slide look busy. Switch to a qualitative narrative or conceptual layout instead.

## 4. Semantic Slide Blueprint

Before calling `create_slide` / `batch_commands`, define a compact blueprint per slide:

```yaml
slide: 3
role: Concrete application
objective: Contrast multitasking against finishing one task before starting the next
main_message: Pick one task, finish it, then move on
visual_archetype: flow_chart (icon-above nodes, 1 active + 4 planned)
layout_mode: default
on_slide_text: Title + subtitle framing + 5 task labels with short state cues
speaker_notes: Verbatim spoken script + delivery cue (kept out of slide body)
density_target: Low-to-moderate (scannable in <4 seconds)
```
