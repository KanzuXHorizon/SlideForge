# Manual editor checkpoint review

Separate review pass following prompts/REVIEW.md. No separate reviewer was used. This is a partial check of ENG-01–03, MOD-02, LAY-02, UI-01 and the basic audience journey.

- The first browser run exposed a missing JSX runtime. A scoped Studio tsconfig enables the automatic runtime. A second browser run exposed an unhandled favicon request. The local server now handles that request. Chromium and Edge subsequently exercised the full manual journey.
- The editor previously reported Saved with modified controls. The status now tracks draft changes and Playwright asserts the Unsaved → Saved transition. Reload recovered the Vietnamese title and negative chart value, and the audience view displayed the same chart without editor fields.
- The day-one dependency audit flagged Zod. Pinning 4.6.6 removed the production advisory. The full audit still reports a moderate transitive development-only minimatch advisory. Production audit reported no known advisories at this checkpoint.
- Local HTTP integration verified strict payloads, escaping and invalid XML input, revision conflicts, exact replay, different payload replay rejection, foreign origin denial and reload after process restart.
- Reviewed 1440×900 screenshots for visible Vietnamese text, labels, positive and negative marks, and editor/presenter separation. Neither varied typography nor collision boundaries are verified. The initial line wrapping estimates character widths. The presenter is single-window.

Screenshots from the Chromium run are ignored local artifacts.

| Render | SHA-256 |
|---|---|
| `artifacts/manual-slice/editor.png` | `132ecebaca67f0accafc7f3baf853bc3673fe802fd0fe0aab582f36e737d9a08` |
| `artifacts/manual-slice/presenter.png` | `7a6675a2172eb27a8e4a5a5e9a3352efca535d0c8edcd629e3348f7b918e7f5b` |
