# Semantic Iconography (Offline Lucide Engine)

SlideForge bundles **2,151 ISC-licensed Lucide icons** offline (`lucide-static`) and serves them across `icon-grid`, `textgrid_vertical_icons`, `cards`, `step_chevrons`, `stackDiagram`, `flow_chart`, `architecture`, and PPTX SVG embeds.

## 1. Discovering Icons

Call `search_icons({ query, limit, locale })` before assigning icons:
- Supports English concepts (`"study"`, `"messages"`, `"language"`, `"review"`, `"bag"`, `"speed"`, `"focus"`, `"clarity"`, `"security"`, `"database"`) and Vietnamese queries (`"học tập"`, `"dữ liệu"`, `"bảo mật"`, `"tập trung"`, `"ý tưởng"`, `"biểu đồ"`).
- Verify exact icon IDs from tool results instead of guessing names.

## 2. Selection & Consistency Rules

1. **Match actual meaning, not surface words**:
   - "Too many facts & numbers" → `layers` or `file-text`
   - "Speaking too fast" → `gauge` or `timer`
   - "Teacher feedback / look at audience" → `users` or `message-circle`
   - "Homework" → `book-open`
   - "Messages" → `message-square`
   - "English study" → `languages`
   - "Review" → `clipboard-check`
   - "Pack bag" → `backpack`
   - "One clear idea" → `lightbulb`
2. **One consistent family**: Never mix emojis (`🔥`, `✅`) or hand-drawn shapes with Lucide line icons on the same slide.
3. **Restraint**: Do not put an icon on every single slide or bullet. Use icons where visual encoding accelerates recognition (process steps, narrative pillars, architecture nodes, before/after anchors).
4. **Never substitute icons for labels**: An icon without a crisp text label is ambiguous (`slide-02` failure mode). Always pair icons with clear titles/sublabels.
