# SlideForge review against Beautiful.ai

30 November 2026 · Baseline `89ef1e0` with local changes · Review scope LAY-01, LAY-02, DES-01, UX-05, DATA-01, AGT-02, EXP-01 and EXP-02.

SlideForge can produce a professional short classroom deck with a prepared semantic structure. The project still falls short of Beautiful.ai's documented breadth and ease of iterating on a slide. This review used the supplied six-slide FPT deck, SlideForge's source and local tests, and Beautiful.ai's public product documentation. A same-content comparison built and run inside both products remains open.

## FPT deck

All six original renders and all six revised renders were inspected. The original files and the revised editable deck are in separate local artifact folders. The revised deck preserves all six notes verbatim, slide order, deck identity, and branding. The slide 5 notification text is an illustrative rewrite for this class talk.

| Slide | Baseline finding | Revised output |
| --- | --- | --- |
| 1 · Less Is More | Four metadata groups repeat parts of the talk, and decorative geometry competes with the left-hand copy. | Retained author and course metadata. Kept the supplied artwork. Some geometry still runs behind the text. |
| 2 · Audience question | Two different accents suggest a preferred answer. Option labels repeat as badges. | The question leads. Both options share the same treatment, align on the same body baseline and determine the card height together. |
| 3 · Too much. Too fast. | Three open icon groups communicate the story. The extra progress line adds persistent chrome. | Kept the narrative and visual emphasis on teacher feedback. Removed the progress line across the deck. |
| 4 · One task at a time | Excessive letter spacing and heavy cards compete with the priority. A fixed cutoff can omit authored details. | Open rows show the secondary items in order. The main task leads in size. Row heights adapt to wrapped text. |
| 5 · Keep what matters | Generic line shapes are recognizable as a dense slide but provide little copy the audience can apply. | Provides a readable example and a one-sentence revision. Both panels fit the content while preserving aligned titles and text. |
| 6 · Do less. Do it better. | The label repeats the role of an already prominent close. | Retained the closing thought, supporting line, and manifesto scale. Removed the generic label. |

`artifacts/less-is-more-fpt-reviewed/contact-sheet.png` contains the revised deck. The columns in `before-after.png` are original and revised. The columns in `powerpoint-comparison.png` are SlideForge and PowerPoint 16.0. PowerPoint opened and exported all six pages to PNG at 1920×1080. Visual inspection found smaller glyphs and slight baseline differences in PowerPoint. The PPTX requests Inter for this deck and retains editable text. The exporter reports that fonts are unembedded. The PDF is the reference when exact typography matters.

## Design and implementation gaps

| Area | Beautiful.ai benchmark | SlideForge evidence and next acceptance check |
| --- | --- | --- |
| Adaptive layout | Smart Slides automatically realign, resize, and animate as content changes. The vendor advertises more than 300 layouts. [Smart Slides](https://www.beautiful.ai/smart-slides) | The registry exposes 90 entries across several roles. Entry count measures coverage differently. The FPT review verified reflow for three composition variants. Test every advertised variant with default, long Vietnamese, max-count and empty content, and require each control to produce a meaningful scene change for its supported inputs. |
| Iteration on existing slides | Slide AI previews multiple structures using the same content and supports preserving exact text. [Slide AI](https://support.beautiful.ai/hc/en-us/articles/43350069148557-Create-and-Edit-your-Slides-with-Slide-AI) | Studio exposes compatible variants from its catalog. MCP can preview the rendered result of a proposed change without saving through `preview_commands`. The next editor journey needs a side-by-side comparison, followed by a single revision-checked commit. Verify locks, notes, items, data references and motion targets across a variant change. |
| Brand design | The Brand Kit editor documents separate visual controls with a live preview. [Brand Kit](https://support.beautiful.ai/hc/en-us/articles/48232447962637-Creating-Your-New-Brand-Kit) | SlideForge has persisted brand and master fields and a theme preset picker. Preset changes now retain both records. Studio still needs controls and preview for logos, footer alignment, typography, and per-slide overrides. |
| Content-aware editing | The properties panel exposes controls tied to the selected element and its template. [Properties panel](https://support.beautiful.ai/hc/en-us/articles/360018389872-Understanding-the-Properties-Panel) | Studio provides text, chart, graph and shape inspectors. Its current canvas renders an SVG image. Verify direct text edits with Vietnamese IME, selection with shared hit testing, and content-specific inspector controls through actual browser journeys. |
| Agent and skill quality | The vendor documents authoring, rendering and reviewing each slide before saving through MCP. [MCP workflow](https://support.beautiful.ai/hc/en-us/articles/44246954338829-Beautiful-ai-MCP-v2-Quick-Setup-FAQ) | The local mirrored guides and executable examples exercise tool and layout contracts. The built-in offline planner still chooses from a short list and relies on technical checks. Add holdout outlines for two different genres and both locales with a review of rendered slides, claim grounding, and editable content. |
| Export | The vendor documents editable PowerPoint output through its add-in. [PowerPoint add-in](https://support.beautiful.ai/hc/en-us/articles/9147390961677-PowerPoint-Add-In) | Native, PDF, editable PPTX and PNG outputs exercised on FPT. Desktop font dependencies, advanced transitions and chart appearance require format-specific verification. Verify long VI/EN runs in actual PowerPoint with and without the expected fonts. |

## Engine changes and regression coverage

- The agreed item ranges drive the layout planner, diagram rendering, critique, and Studio editing. Incomplete comparisons remain editable. Comparison preflight reports missing inputs, and oversized comparisons surface overflow rather than passing after omission.
- Chart renderers use authored numeric input. Empty charts show a localized state and preflight reports `MISSING_DATA`. Offline repair preserves the chart and returns the data error without committing a revision.
- Preflight identifies the actual longest composition run and its slide IDs. The rubric uses the typography-floor code emitted by validation, and the hard-failure list comes from blocking issues. The score supports triage. It cannot establish aesthetics, export fidelity, factual accuracy or brand correctness by itself.
- The local skill and MCP mirror now give the same guidance on unbiased polls, concrete before/after examples, measured reflow, and manual visual review. The same tool and golden recipe checks exercise both copies.
- Studio lists catalog variants, covers a supported split layout in Playwright by comparing actual SVG responses, and applies themes without clearing brand/master fields. Shape names use typed EN/VI labels for imported text and image elements.
- The first catalog sweep compared 378 variant/locale pairs on curated fixtures. It identified 70 unchanged scenes from inherited options and three word cloud geometry failures. After the registry and word cloud fixes, the stronger truncation check found 26 more cases in nine diagram families. Measured wrapping and label placement cleared all 308 remaining variant/locale pairs, with no unchanged scenes or validation failures.
- A Vietnamese contact sheet was visually reviewed for those nine diagram families. The gear template still uses rings, the puzzle modules sit apart, and the cycle lacks directional cues. These remain design gaps even when label checks pass.
- The MCP audit reproduced a render request for Vietnamese returning the same snapshot URI as English. It also found that a historical slide validation used current-revision content in its critique. Frame resources now encode explicit locale, and validation compiles diagnostics and critique from one deck revision. The draft SVG preview uses the same rendered locale and theme as its quality checks. The protocol test checks note privacy, no revision change and compatibility with existing source-locale resource URIs. [MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/v2/api/%40modelcontextprotocol/server/server/mcp)

## Remaining priorities

1. Expand the variant audit from curated samples to empty, maximum-size, localized, and media-backed cases. Include actual browser edits and image review on high-density fixtures. Improve diagrams whose shapes still underrepresent their meaning, starting with gears, puzzle modules and cycles.
2. Build Studio alternatives on the existing read-only preview. Rank layouts by content relationship and measured fit. Show why each failed candidate fails, then preserve revisions and source fields from preview through apply.
3. Make chart and widget data provenance visible. The numeric chart family addressed here has a missing-input state. Diagram placeholders, widget defaults, word-cloud weighting, and data limits still need a separate acceptance sweep.
4. Calibrate the automated rubric against independent render reviews across classroom, research, technical, and briefing decks. Use an identical brief, target language, authoring time and assets when benchmarking across products.
5. Add desktop export coverage for bundled-font counterparts and track which visual differences remain after fonts are installed. Keep export testing distinct from scene geometry validation.

The visual review and code review were separate passes by the same reviewer. Independent human design approval and a fresh clean-checkout release run remain separate evidence requirements.

## Reproduce

- Run `pnpm build`, then `node scripts/audit-layout-variants.mjs`. The JSON report includes a row for each unchanged or invalid non-default variant in the tested locales. This sweep compares the same content in both scenes. The curated fixtures have no external dependencies. The media variants need additional tests with real assets.
- Run `node artifacts/review-fpt.mjs` against the supplied local native deck to reproduce the revised source and exports. The source file and its six notes stay local. `review-evidence.json` records data validation, revision, file hashes and fidelity diagnostics.
