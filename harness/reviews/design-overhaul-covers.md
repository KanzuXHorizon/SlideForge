# Measured title-cover review

The previous title cover dropped the fourth authored group and placed attached images after the text layout. The baseline test failed on the missing group. The shared plan now measures the headline and subtitle, wraps each supporting group and places attached artwork in its own region. Short covers use one header rule. The final Vietnamese render shows two more balanced title lines after review caught a one-word line in the intermediate render.

The unit and browser checks covered a short cover, long Vietnamese text, four full supporting groups and sanitized artwork decoded by Chromium. The existing scene still supplies title, body and artwork targets. The separate review pass in the same agent context inspected the actual three captures.

- `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:architecture`, `pnpm test:visual`, `pnpm test:motion`, `pnpm test:raw-visual` and `pnpm test:export` exited 0 during the slice.
- The final title-wrap change passed the targeted cover unit test and the Chromium artwork test.
- `node scripts/polish-audit.mjs --tag measured-covers-final` exited 0 and reported 168 locale variants passing the existing geometry checks.

| Inspected 1920×1080 render | SHA-256 |
| --- | --- |
| `artifacts/polish/measured-covers-final/slides/title-en-US.png` | `1ba1d82b3ce69a73b078c24c01146d34d41cb1c3a23392d205511f95602a64eb` |
| `artifacts/polish/measured-covers-final/slides/title-vi-VN.png` | `872482b3e8f62ff7eb51902372ac441245fe36b6a04776b56fb5a00ad4638321` |
| `artifacts/polish/measured-covers-final/editorial-artwork-vi.png` | `53bf2bb996294d65cc997538edfD4912d1622aa7375388a9ce9a7a59852fde42` |

Cover artwork retains the existing four-image render limit. More theme-specific compositions, phrase-aware Vietnamese wrapping and automatic splitting of overflowing cover copy remain open.
