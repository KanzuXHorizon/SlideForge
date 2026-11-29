# Final kit audit and provenance — V3

Status: specification kit, not a product release. V2 ZIP opened and CRC tested: 138 regular file entries; preflight ran with 39 requirements, 73 reference catalog entries, 50 motion presets and 44 MCP tool contracts. Three original archives inspected directly again: original 6 slides/28 assets/39 ZIP entries; revision (1) 6/21/32; revision (2) 6/30/41. All contain `data.json` root keys presentation, slides, assets, logos, creator, offlinePlayerVersion. Only revision (2) yielded an animations migration flag, not a playable timeline. These facts and SHA-256 inventory are source evidence, not proof of vendor implementation. Prior MCP call returned 73 registry entries (including placeholder/classic); detailed native animation architecture, UI internals, or visual superiority cannot be derived from that call.

Official evidence consulted for this revision (2026-11-29):
- https://support.beautiful.ai/hc/en-us/articles/360018389872-Understanding-the-Properties-Panel — contextual Edit and Playback properties, template-specific options.
- https://support.beautiful.ai/hc/en-us/articles/40025027191309-Slide-Navigation-Panel — slide navigator and grid bulk management.
- https://support.beautiful.ai/hc/en-us/articles/39691310811533-New-Updates-to-our-Editor-October-2025 — familiar rail, contextual controls, properties panel.
- https://support.beautiful.ai/hc/en-us/articles/360002299212-Presenter-View — presenter notes/current and upcoming slides.
- https://support.beautiful.ai/hc/en-us/articles/115002536172-How-do-I-edit-the-X-and-Y-axes-on-a-chart — chart editing properties.
- https://support.beautiful.ai/hc/en-us/articles/360060498131-Understanding-Classic-Slides — freely insert editable table/chart and classic elements.
- https://support.beautiful.ai/hc/en-us/articles/360003182352-Understanding-Slide-Animations — none/on-click/auto/custom playback.
- https://support.beautiful.ai/hc/en-us/articles/12885226948109-Creating-a-presentation-with-AI — outline then slide sorter.
- https://support.beautiful.ai/hc/en-us/articles/44246954338829-Beautiful-ai-MCP-v2-Quick-Setup-FAQ — per-slide render/check/save, live editor, preferences.
- https://support.beautiful.ai/hc/en-us/articles/30629528652685-Exporting-your-slides-and-presentations — export modes differ; never infer all editable features or motion parity.
- https://www.w3.org/TR/WCAG22/ — contrast/target/keyboard accessibility; actual combinations checked by script, full conformance requires real UI audit.
- https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex — explicit outcome, verification, constraints, blocked stop.
- https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex — durable harness and separate plan/prompt.
- https://developers.openai.com/plugins/concepts/skills — focused skills complement MCP.
- https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html — optional app UI resources, fallback.

Gap assessment: V2 had broad edit, chart, motion, library, presenter, UX and agent requirements; no sufficiently explicit bulk navigation/hidden slides/large-deck E2E, two-window presenter sync/privacy, per-action MCP parity, chart-linked KPI test, strict command operation coverage, layout slot blueprints or executable token/geometry checks. V3 adds these, plus basic editable PPTX import with honest support matrix, explicit user journeys, novice UX, and strengthened structural evidence checks. The existing operation schema is still a starter contract (typed payload schemas MUST be implemented in G1/G5); no claim that the app/tools exist. Counts refer to specs, not implementation. 90% autonomy and aesthetic scores are targets; no empirical claim. No exact visual clone, no universal PowerPoint feature parity, no paid provider requirement. Full motion in native player; only measured PPTX supported subset. User-specific private RAW fixtures included locally; never publish. All external references are public docs, not copied proprietary code or skills. Run preflight + kit audit to verify inventory/palette/blueprint/action mapping; these do not verify an unbuilt app. Final product must pass real suite, review and clean checkout.

Evidence lint V3 adds exact registered command, designated evidence artifact, nonempty artifact, known requirement IDs and tracked-clean checks. It cannot prove a test truly ran or aesthetic judgments are correct; execute real verification independently.

## Executed starter-kit audit results
- `node scripts/preflight.mjs`: exit 0; 49 mandatory requirement records, 73 reference entries, 50 motion preset records, 49 MCP tool contracts; private inventory hashes checked.
- `node scripts/audit-kit.mjs`: exit 0; 12 slot blueprints inside permitted geometry with no overlapping slots, 23 designated foreground/background contrast ratios checked (lowest 5.22:1), 67 action records and 22 query names resolve to registered tool contracts. This does not test generated slide geometry or actual UI colors.
- Negative mutation test in temporary kit copy: injected overlapping slots, white-on-white text and nonexistent tool; audit exited 1 and reported each. Original kit unchanged. These are static checks of specification quality, not proof of future implementation.
