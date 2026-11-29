# Studio workspace and inspector UI polish review

Refined `apps/studio/src/studio.css` with explicit `--ui-*` tokens matching `uiTokens.light` WCAG AA contrast, elevated 16:9 canvas stage framing over a radial studio backdrop, grouped white inspector cards (`Slide content`, `Design theme & Layout variant`, `Template and content groups`, `Design critique & preflight`, etc.), a pill save-status indicator, and a 212px slide rail with single-line Vietnamese navigation controls (`Hình thu nhỏ`, `Đi đến`) and 2-line wrapped thumbnail captions.

## Verification runs

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:architecture` (1/1) exited 0.
- `pnpm test:e2e` passed (8/8 Playwright specs).
- `pnpm test:a11y` passed (1/1 Playwright Axe WCAG 2.0/2.1 AA check, 0 violations in EN and VI at 1280×720, zero horizontal overflow).
- `pnpm test:presenter` passed (1/1 two-window sync & privacy spec).
- `pnpm test:i18n` passed (2/2 unit tests + 1/1 Playwright localization spec).

## Visual inspection (1280×720)

Inspected `artifacts/ui/studio-en.png` and `artifacts/ui/studio-vi.png`: all topbar controls and Vietnamese rail tabs (`Hình thu nhỏ | Dàn ý | Lưới`, `Đi đến`) fit cleanly on single lines without clipping, the 16:9 canvas stage stands out cleanly from UI chrome, and inspector sections read as cohesive workspace cards.

| Inspected 1280×720 capture | SHA-256 |
| --- | --- |
| `artifacts/ui/studio-en.png` | `d50dc03cd39f3c0a72bd22b37bdcbab4d62f5304c037d83f23fa319f0511cb1d` |
| `artifacts/ui/studio-vi.png` | `2b7271b3fed289bb32c7e16b8fc33f9df5895e3d58a9ccb385ca6490317caffa` |
