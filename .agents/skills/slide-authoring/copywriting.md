# Slide Copywriting & Anti-Yapping Discipline

Slides are visual anchors for a 3-second scan, not documents or teleprompters. Every word on the 1920×1080 canvas must earn its pixels; everything else belongs in `slide.notes`.

## 1. The Core Law: Projection vs. Spoken Split

- **1 Slide = 1 Governing Claim**: If a slide argues two distinct points, split it into two slides.
- **Total On-Slide Budget**: Keep `title + body + items` **<= 90 words** (`validate_deck` flags `DENSE_PROJECTION_COPY` above 90). For live talks, aim for **15–45 words** per slide.
- **Move Prose to `slide.notes`**: Full sentences, background context, caveats, anecdotes, and spoken transitions go in `slide.notes`—never on the canvas.

## 2. Minto Pyramid + Assertion-Evidence Headlines

Combine **Answer-First** structure (Minto Pyramid) with **Claim + Visual Proof** (Assertion-Evidence):

- **Write Assertions, Not Topic Labels**:
  - *Bad (Topic)*: `"Q3 Onboarding Analysis"` / `"Phân tích Onboarding Quý 3"`
  - *Good (Assertion)*: `"Simplifying Step 2 Recovers 30% of Drop-Offs"` / `"Tinh gọn Bước 2 giữ lại 30% người dùng"`
- **Zero Redundant Echo (`REDUNDANT_COPY`)**: Give `subtitle`, `title`, and `body` distinct jobs:
  - `visualData.subtitle` (eyebrow, 2–5 words): Section or scope signpost (e.g., `Q3 FUNNEL AUDIT` / `HIỆN TRẠNG`). Omit if unnecessary.
  - `title` (<= 100 chars, ideal 5–10 words): The main takeaway claim.
  - `body` (0–18 words): One short framing line or constraint—**leave `body: ""`** when `items`, a chart, or a diagram already proves the title.

## 3. Slot Copy Budgets (Shorten Before Shrinking Fonts)

Never shrink font size below `28px` body / `20px` labels to cram text. Tighten the words instead:

| Field | Target Length | Hard Ceiling | Notes |
|---|---|---|---|
| `title` (cover / manifesto) | 3–8 words | `<= 72` chars | Punchy, memorable anchor |
| `title` (body slide) | 5–10 words | `<= 100` chars | Assertion-first; 15–20% fewer words in `vi-VN` |
| `body` | 0–15 words | `<= 18` words | Omit (`""`) when visual items carry the message |
| `item.title` | 2–5 words | `<= 40–48` chars | Front-load the key noun or verb |
| `item.body` | 5–12 words | `<= 90–110` chars | `<= 48` chars for `priority-focus` set-aside items |
| `textlist` bullets | 3–5 items | `<= 6` items, `<= 8` words each | Never paste multi-sentence paragraphs as bullets |

## 4. Five Anti-Yapping Rewrite Tactics

1. **Kill Throat-Clearing & Meta-Talk**: Delete `"In this slide we will look at..."`, `"It is important to note that..."`, `"Trong slide này chúng ta sẽ tìm hiểu..."`, `"Có thể thấy rằng..."`. Start directly with the action or fact.
2. **Use Telegraphic Fragments**: Drop filler articles and auxiliary verbs when clarity holds.
   - *Before*: `"We need to ensure that all security protocols are updated immediately before launch."` (13 words)
   - *After*: `"Update security protocols before launch."` (5 words)
   - *VI Before*: `"Chúng ta cần phải đảm bảo rằng toàn bộ quy trình bảo mật được cập nhật ngay."` (16 words)
   - *VI After*: `"Cập nhật quy trình bảo mật trước khi ra mắt."` (10 words)
3. **Front-Load Anchor Words**: Put the deciding verb, noun, or verified metric in the first 2–3 words so a scanning eye catches it immediately.
4. **Enforce Parallel Grammar**: Sibling items (`items[]`, `textlist`, `step_chevrons`) must share one grammatical pattern:
   - *Unbalanced*: `"Fast loading"`, `"Reduces server cost"`, `"We also secure data"`
   - *Parallel*: `"Load in <200ms"`, `"Cut server cost 35%"`, `"Encrypt data at rest"`
5. **Replace Prose With Structure**: If a draft has 3+ sentences explaining a sequence, tradeoff, or number, delete the paragraph and use `flow_chart`, `stackDiagram` (`compare-neutral` / `before-after` / `priority-focus`), `big-numbers`, or `chart_*`.

## 5. Banned AI-Slop & Filler Clichés

Reject empty hype adjectives and generic filler in both English and Vietnamese. Replace them with a concrete mechanism, constraint, or verified metric (never fabricated):

- **Avoid in `en-US`**: *"in today's fast-paced world"*, *"game-changer"*, *"holistic approach"*, *"leverage synergies"*, *"unlock unprecedented value"*, *"deep dive into"*, *"key takeaways include"*, *"seamless end-to-end"*.
- **Avoid in `vi-VN`**: *"trong bối cảnh hiện nay"*, *"đóng vai trò vô cùng quan trọng"*, *"giải pháp toàn diện mang tính đột phá"*, *"tối ưu hóa hiệu quả vượt trội"*, *"không thể phủ nhận rằng"*, *"có thể nói rằng"*.

## 6. 30-Second Self-Edit Pass (Before `validate_deck`)

- [ ] Does every slide `title` state an insight/claim rather than a generic category?
- [ ] Can `body` be trimmed to `<= 15` words or removed (`""`) without losing meaning?
- [ ] Does `title + body + items` stay well under 90 words (ideally 15–45 words for live talks)?
- [ ] Are sibling `items[]` parallel in structure and similar in length?
- [ ] Are spoken explanations, examples, and caveats placed in `slide.notes` instead of the slide canvas?
