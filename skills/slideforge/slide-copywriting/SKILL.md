---
name: slide-copywriting
description: Write and tighten concise, scannable EN/VI slide copy without yapping, filler clichés, or walls of text.
---
# Slide Copywriting & Anti-Yapping

Draft, tighten, and review SlideForge presentation copy so every slide is scannable in under 3 seconds. Follow `../slide-authoring/copywriting.md`, `../slide-authoring/speaker-notes.md`, and `../slide-authoring/anti-patterns.md` (or MCP `slideforge://skills/copywriting`).

## Core Rules

1. **Projection vs. Spoken Split**: Keep on-slide copy (`title + body + items`) **<= 90 words** (aim for **15–45 words** in live talks). Move full explanations, stories, caveats, and transitions into `slide.notes`—never onto the slide canvas.
2. **Minto Pyramid + Assertion-Evidence Headlines**: Write `title` as a concrete takeaway claim (5–10 words, `<= 100` chars; 15–20% shorter in `vi-VN`), never a generic category label.
3. **Zero Echo (`REDUNDANT_COPY`)**: `visualData.subtitle` (2–5 word signpost), `title` (claim), and `body` (0–18 word framing) must never repeat each other. Set `body: ""` when `items`, charts, or diagrams already carry the proof.
4. **Anti-Yapping Rewrites**:
   - Cut throat-clearing (*"In this slide we will look at..."*, *"Trong slide này chúng ta sẽ..."*) and filler clichés (*"in today's fast-paced world"*, *"trong bối cảnh hiện nay"*, *"giải pháp toàn diện mang tính đột phá"*).
   - Use telegraphic fragments, front-loaded anchor words, and parallel grammar across sibling `items[]`.
   - Never shrink font size below `28px` body / `20px` labels to cram text—shorten the copy or split the slide instead.
5. **Source Grounding**: Never invent numbers, percentages, sample sizes, or citations to make copy sound punchy; preserve locked titles and user facts verbatim.
