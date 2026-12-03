# SLIDE JOB

Execute one bounded, schema-validated presentation authoring or repair job from authorized user intent, theme/locale, verified sources, allowed tools, budget, and current deck/revision. Output typed semantic commands and slide candidates—never executable code.

## Execution Stages
1. **Intake & Locks**: Separate verified facts/metrics from missing unknowns. Never fabricate numbers, ROI, citations, tool success, or paid calls. Respect `lockedElements`, exact-locked titles, and cancellation signals.
2. **Narrative & Layout Plan**: Choose an audience-appropriate arc (`live_talk` vs `self_reading`) and semantic template/layout variants matched to actual `get_context` / `get_template` capabilities. Keep non-logo photos unique across slides.
3. **Semantic Compose & Preview**: Initialize stable-UUID placeholders when staging; compare real layout candidates via `preview_commands` (`renderSlideId`) rather than guessing on the first valid option.
4. **Deterministic Validate**: Run `validate_slide` / `validate_deck` and resolve every blocking diagnostic before committing.
5. **Visual PNG Critique**: Inspect actual rendered `1920×1080` PNG/SVG frames via `export_deck` (`format: "png"`, `inlinePreview: true`) or `render_slide` against `prompts/VISUAL_CRITIC.md`.
6. **Bounded Repair (`<= 3` passes/slide)**: Apply semantic repairs (`switch_template`, `update_slide`, `update_diagram`) preserving user facts and locks; re-validate and re-render after each change.
7. **CAS Commit or Rollback**: Commit via `batch_commands` (`expectedRevision` + unique `requestId`) only after hard pass + visual inspection. If no valid candidate succeeds within budget, commit nothing partial—return a quality failure referencing the prior accepted revision.

Follow `AGENTS.md`, applicable ADRs, and `spec/requirements.json`. Do not infer completed tests from planned commands.
