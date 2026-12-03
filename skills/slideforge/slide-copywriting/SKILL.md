---
name: slide-copywriting
description: Writes and tightens concise, scannable EN/VI slide headlines, body copy, and speaker notes without filler clichés or walls of text. Use when drafting or trimming slide text and projection copy.
---
# Slide Copywriting & Anti-Yapping

Draft, tighten, and review SlideForge presentation copy so every slide is scannable in under 3 seconds. Follow `../slide-authoring/copywriting.md`, `../slide-authoring/speaker-notes.md`, and `../slide-authoring/anti-patterns.md` (or MCP `slideforge://skills/copywriting`).

## Core Rules

1. **Projection vs. Spoken Split (`live_talk` vs `self_reading`)**:
   - In `live_talk` mode, keep on-slide copy **15–45 words** (`<= 90` hard max) and move explanations, stories, caveats, and transitions into `slide.notes`.
   - In `self_reading` mode, keep headlines self-contained with explicit units, baselines, and narrative side-trays (`split-left`), while still avoiding prose walls (`<= 90` words).
2. **Minto Pyramid + Assertion-Evidence Headlines**: Write `title` as a concrete takeaway claim (5–10 words, `<= 100` chars; 15–20% shorter in `vi-VN`), never a generic category label or echoed raw prompt instruction.
3. **Zero Echo (`REDUNDANT_COPY`)**: `visualData.subtitle` (2–5 word signpost), `title` (claim), and `body` (0–18 word framing) must never repeat each other. Set `body: ""` when `items`, charts, or diagrams already carry the proof.
4. **Anti-Yapping Rewrites**:
   - Cut throat-clearing (*"In this slide we will..."*, *"Trong slide này chúng ta sẽ..."*) and filler clichés (*"in today's fast-paced world"*, *"trong bối cảnh hiện nay"*, *"giải pháp toàn diện mang tính đột phá"*).
   - Use telegraphic fragments, front-loaded anchor words, and parallel grammar across sibling `items[]`.
   - Never shrink font size below `28px` body / `20px` labels to cram text—shorten the copy or split the slide instead.
5. **Source Grounding & Missing Data Discipline**: Never invent numbers, percentages, sample sizes, ROI, or citations; preserve locked titles and user facts verbatim. When data is missing or unverified, rephrase qualitatively or mark it explicitly as pending/target (`kind: "target"`).
