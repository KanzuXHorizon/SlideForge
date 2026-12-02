# MOT-06 · Native entry and exit fades in PowerPoint

An export regression reproduced the missing native exit fade for an editable title with a single full-opacity-to-zero track. The exporter now emits the native exit preset with the same object ID, followed by a visibility change at the end of the fade. The entrance output retains its existing ordering. Eligibility limits and fidelity warnings for unsupported effects remain in the export pipeline.

The output test checks the native timing tree, a 400 ms duration, the final hidden state, the editable title target and the reported native fade. A synthetic specimen authored through PowerPoint's API helped confirm the exit timing order. PowerPoint 16.0 recognized the native exit effect, the on-page-click trigger and the Vietnamese title. The runtime check for each specimen observes the sequence `1:0 → 1:1 → 2:0 → 1:0 → 1:1`, meaning start, build, slide advance, reset and replay. It also verifies the incoming transition metadata. The test observes Office timing metadata and slideshow state. It leaves frame-by-frame opacity and other Office viewers outside the measured scope.

## Commands

```powershell
pnpm test:export
powershell.exe -NoProfile -File scripts/powerpoint-playback-smoke.ps1
powershell.exe -NoProfile -File scripts/powerpoint-playback-smoke.ps1 -Deck artifacts/export-slice/fade-out.pptx -Output artifacts/export-slice/powerpoint-playback-exit -ExpectExit
```

The runtime tests save hash-bound JSON at `artifacts/export-slice/powerpoint-playback/playback.json` and `artifacts/export-slice/powerpoint-playback-exit/playback.json`. The Windows check uses PowerPoint's slideshow and animation APIs. [Click index](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowview.getclickindex) · [Reset semantics](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowview.gotoslide) · [Effect constants](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.msoanimeffect)
