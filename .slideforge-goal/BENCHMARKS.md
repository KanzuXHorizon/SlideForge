# Benchmarks Plan

## 1. Mandatory Regression Benchmark: Less Is More (5 slides)
- **Baseline**: `artifacts/benchmarks/less-is-more/baseline/slide-01..05.png` (from `artifacts/pen301-performance-2/`).
- **Improved Target**: `artifacts/benchmarks/less-is-more/improved/slide-01..05.png`, `.svg`, `.pdf`, `.pptx`, `contact-sheet.png`, `before-after-comparison.png`.
- **Constraints**:
  - Preserve all 5 original speaker notes and delivery cues verbatim.
  - Preserve `Nguyễn Thái Hảo | SE220990` footer.
  - Zero fabricated grades, survey numbers, or unsupported claims.
  - Slide 1: Unbiased A/B comparison + visible audience question.
  - Slide 2: Meaningful 3-part narrative visual (facts/numbers, fast/forgot details, teacher feedback) + lesson learned.
  - Slide 3: Focused single-task vs set-aside task flow with semantic Lucide icons, without implying a strict mandatory order.
  - Slide 4: Before → After transformation + central question from notes.
  - Slide 5: Deliberate closing statement with strong typographic hierarchy and anchor pillars.

## 2. Generalization Benchmark Suite (5 Diverse Presentations)
1. `scientific-research-vi` (`scientific-research`, `vi-VN`, 5 slides — cover, research-method, chart_line with missing gap, table-v2, citation-list).
2. `technical-architecture-en` (`modern-technology`, `en-US`, 5 slides — cover, architecture diagram with database/api/queue/decision, code listing, chart_column, summary cards).
3. `financial-review-en` (`academic-professional`, `en-US`, 5 slides — cover, big-numbers KPIs, chart_waterfall with opening/subtotal/total, before-after stackDiagram, closing statement).
4. `editorial-story-en` (`editorial-premium`, `en-US`, 4 slides — cover with real local SVG/PNG asset, hero image slide, quote/testimonial, headline2).
5. `dark-keynote-vi` (`dark-professional`, `vi-VN`, 4 slides — cover, step_chevrons with Lucide icons, action-number KPI, closing statement).
