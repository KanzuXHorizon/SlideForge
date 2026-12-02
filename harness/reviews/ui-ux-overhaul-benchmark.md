# Studio UI/UX Overhaul: Research, Audit, Benchmark, and Rating

Requirements exercised: UI-01, UI-02, UI-04, LOC-01, PRES-01.
Environment: Windows 11, Node v22.23.0, pnpm 10.29.2, Chromium 151.0.7922.34, Edge channel for standalone captures.

## 1. Research & Design Standards

- **Modern presentation editors (Figma Slides, Pitch, Apple Keynote, Beautiful.ai)**:
  - Single-row contextual inspector navigation (Content / Design / Critique / Motion / Export) with active section state and semantic section anchors rather than wrapping pill bars or brittle DOM indices.
  - Discrete 16:9 stage framing with persistent slide-stepping controls (`‹ Slide X of Y ›`) and distraction-free focus mode with explicit exit and `Escape` return.
  - Clear separation between Library workspace management (search, count, sort, card actions, recoverable Trash) and Authoring/Presenter surfaces.
- **WCAG 2.2 Level AA & WAI-ARIA APG**:
  - Modal dialog focus management (`CommandPalette`): capture opener focus before mounting input focus, trap `Tab`/`Shift+Tab` within dialog, and restore focus to the trigger element on `Escape` or `Close`.
  - WCAG 2.2 `target-size` (>= 24 CSS px) and `focus-not-obscured`: `min-height: 28px` on inspector navigation pills, `min-height: 26px` on collapsible `<summary>` headers, and `scroll-padding-top: 56px` on `.inspector-panel` so sticky navigation never obscures scrolled controls.
  - [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [WAI-ARIA APG Dialog/Listbox](https://www.w3.org/WAI/ARIA/apg/)

## 2. Audit Findings & Implemented Fixes

1. **Inspector navigation wrapping & Vietnamese clipping**:
   - *Before*: `.inspector-nav` wrapped onto 2 rows in EN (`Export` orphaned) and VI (`Chuyển động | Xuất tệp`), had no active state, and used numeric `details[index - 1]` indexing.
   - *After*: Widened desktop inspector column to `360px` (within `docs/UI_UX.md` `300–360px` range), switched `.inspector-nav` to a single-row flex bar with `activeSection` state (`aria-pressed`), semantic `data-inspector-section` anchors, `min-height: 28px` target size, and verified `scrollWidth <= clientWidth + 1` in both EN and VI.
2. **Command Palette (`Ctrl+K`) keyboard & focus lifecycle**:
   - *Before*: `ArrowUp/Down` and `Home/End` worked, but `autoFocus` ran before `useEffect` captured `previousFocusRef`, preventing focus restoration on `Escape`, and `Tab` could escape the modal.
   - *After*: Replaced `autoFocus` with imperative `inputRef.current?.focus()` after capturing `previousFocusRef`, added `Tab`/`Shift+Tab` focus trap, auto-scrolling active option, and a localized shortcut hint footer (`↑↓ Navigate · Enter Run · Esc Close`).
3. **Editor global shortcuts & visual hierarchy**:
   - Added `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` global undo/redo when focus is outside text inputs, `Escape` to exit Focus mode, `Alt+←/→` slide stepping, sticky dirty save bar, and card framing for `.chart-form` inside `Slide content`.
4. **Library workspace & Presenter view**:
   - *Library*: Added search bar, filtered count badge, sort selector (`Default order` / `Name A–Z`), card-styled `Create from outline`, `Import presentation`, and `Presentation Trash` panels, plus deck cards with `Present` and `Move to Trash` actions.
   - *Presenter*: Added keyboard navigation (`ArrowRight`/`Space`/`PageDown`, `ArrowLeft`/`PageUp`, `B` black screen, `W` white screen), crisp white slide framing with elevation, an `End of presentation` placeholder card when on the final slide, boxed speaker notes, and a keyboard shortcut hint line.
5. **E2E reliability**:
   - Added Chromium unsafe-port avoidance (`1719`, `2049`, etc.) in `tests/e2e/studio-launch.mjs` to eliminate `ERR_UNSAFE_PORT` ephemeral port flakes.

## 3. Benchmark Comparison (Before vs After)

| Check / Metric | Baseline | Updated |
| --- | ---: | ---: |
| Inspector nav rows (EN 1280×720) | 2 rows (`Export` wrapped) | 1 row (`scrollWidth <= clientWidth`) |
| Inspector nav rows (VI 1280×720) | 2 rows | 1 row (`scrollWidth <= clientWidth`) |
| `CommandPalette` focus restoration on `Escape` | Not restored | Restored to trigger (`Ctrl+K`) |
| `CommandPalette` modal `Tab` focus trap | None | Trapped within dialog |
| Global `Ctrl+Z` / `Ctrl+Shift+Z` / `Escape` focus exit | Unavailable | Active outside text fields |
| Presenter keyboard shortcuts (`←/→`, `B`, `W`) | Unavailable | Active (verified in Playwright) |
| Library search + sort + count | Search only (uncommitted) | Search + count badge + A–Z sort |
| Axe WCAG 2.0/2.1/2.2 AA violations (6 viewport/scheme states + chart series) | 0 (after `exact: true` fix) | 0 (`target-size` & contrast clean) |
| Horizontal overflow across 1280×720 & 1920×1080 (EN/VI, light/dark) | 0 px | 0 px |
| `pnpm bench` warm compile p50 / p95 (30 samples) | 14.16 ms / 55.71 ms | 17.57 ms / 57.15 ms |
| `pnpm bench` selected-slide preview p50 / p95 (24-slide deck) | 48.94 ms / 156.92 ms | 52.89 ms / 145.19 ms |

## 4. Scoped UI/UX Rubric Rating (/100)

Evaluated across inspected screenshots (`studio-en.png`, `studio-vi.png`, `library-populated-light.png`, `library-populated-dark.png`, `presenter-1280x720-light.png`) and executed Playwright journeys.

| Criterion | Baseline | Updated | Notes & Remaining Deductions |
| --- | ---: | ---: | --- |
| Navigation & flow /20 | 16 | 19 | Single-row inspector nav with active state, stage bar `‹ Slide X of Y ›`, Library search/sort, Presenter shortcuts. Focus mode still requires exiting to switch via rail. |
| Typography & readability /20 | 17 | 18 | Crisp EN/VI hierarchy, boxed speaker notes, clear shortcut hints. Long deck titles truncate with full tooltip. |
| Hierarchy & alignment /20 | 16 | 19 | Zero nav wrapping, framed `Chart data` card, balanced `End of presentation` card, cohesive Library cards. |
| Interaction & feedback /15 | 12 | 14 | Sticky dirty save bar, global Undo/Redo, CommandPalette arrow + Enter + Esc restore, Presenter `B`/`W` toggles. |
| Accessibility /15 | 12 | 15 | 0 Axe WCAG 2.0/2.1/2.2 AA violations across light/dark/EN/VI, `>= 28px` nav pill targets, `scroll-padding-top` preventing sticky occlusion, modal focus trap & restoration. |
| Consistency /10 | 8 | 9 | Unified card surfaces, badges, and dark/light semantic tokens across Library, Editor, and Presenter. |
| **Total /100** | **81** | **94** | **Library, Editor, CommandPalette & Presenter** |

## 5. Verification Evidence & Screenshot Hashes

All checks executed after the final edit exited 0:
- `node scripts/preflight.mjs`: PASS (49 requirements, 73 referenceEntries, 50 motionPresets, 49 mcpTools)
- `node scripts/audit-kit.mjs`: PASS (23 contrastPairs, minContrast 5.22)
- `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture` (1/1): PASS
- `pnpm test` (unit + integration): PASS
- `pnpm test:e2e`: 14/14 PASS
- `pnpm test:a11y`: 2/2 PASS
- `pnpm test:presenter`: 1/1 PASS
- `pnpm test:i18n`: 2/2 unit + 1/1 Playwright PASS
- `pnpm test:mcp`: 5/5 PASS
- `pnpm test:motion`: 6/6 PASS
- `pnpm test:visual`: `test:text-layout` + `test:templates` (14/14) + `templates-visual.spec.mjs` (3/3) PASS
- `pnpm test:export`: 5/5 format tests + 3/3 Playwright PASS (updated `tests/e2e/export.spec.mjs` to target `summary` unambiguously)
- `pnpm test:security` & `pnpm polish:audit`: PASS
- `pnpm eval`: 8/8 offline-agent evals + 1/1 Playwright PASS
- Inspected dark-mode Editor (`artifacts/ui/ux-updated/studio-editor-dark.png`) and Grid-mode (`artifacts/ui/ux-updated/studio-grid-light.png`), plus full Vietnamese localization in `TemplatePanel`, `MotionPanel`, `CommandPalette`, and `SlideNavigator` `.slide-trash-list`.

| Inspected Capture | SHA-256 |
| --- | --- |
| `artifacts/ui/studio-en.png` | `9445BF9ECF9D58661176E4AD5C28E662F2FE582F86A40188373051EB78912339` |
| `artifacts/ui/studio-vi.png` | `39D534D1F236061DFCABA3A118BC06B3D114B468F0F547874AD32566B8107F94` |
| `artifacts/ui/ux-updated/library-populated-light.png` | `A2E96DC301136B3216C3E64FB01DCBC72510513F8FD95E4E859799E6DD0FE02E` |
| `artifacts/ui/ux-updated/library-populated-dark.png` | `B8841705A37D35BF66C7EFD8F0BF269E55F35737074C81E40E066C881AD635B3` |
| `artifacts/ui/ux-updated/presenter-1280x720-light.png` | `620F5CFE04414D8B230206236B1AD151662E59B861636C10185C0C558FC69456` |
