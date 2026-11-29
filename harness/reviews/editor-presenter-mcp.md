# Templates, navigation, presenter and MCP checkpoint

Separate review following prompts/REVIEW.md. The first-wave gallery rendered cover, list, cards, icons, process and dashboard using real data and measured text. The review adjusted sparse single-row content to sit farther below the header. The browser changed a slide to cards, added editable content and reopened it. Tests verify target- and transform-aware selection, minimum safe edges and deliberate collisions. More variants, 4:3, classical free placement and the 73-entry catalog remain open.

The 200-slide browser fixture mounted 13 rail thumbnails and 50 grid thumbnails. It exercised jump, search, reorder, hide, trash and restore while keeping stable slide identity. One observed warm jump took 99 ms from action to asserted UI value. Seeding the deck took 589 ms across real command requests. These are single observations, not the G8 percentile benchmark. Sections, cross-deck copying, drag reordering and complete shortcut coverage remain open.

The dual-window browser test exercised click builds at stable stage endpoints, blackout, previous/next, reconnect, timer and end. The audience token DTO excludes notes and an unauthenticated audience context cannot fetch presenter notes or the deck. The projected revision remained pinned when the editor saved a newer revision. Smooth timeline playback and transition composition remain open.

SDK v2 packages verified stdio negotiation, actual authenticated Streamable HTTP, typed commands, prompt/resource access, canonical SVG, exact replay, malformed and stale edit rejection. The host API and CLI applied explicit allowlists and an approval-required grant. The current server advertises 11 implemented tools. Full registry coverage, unimplemented actions, jobs, cancellation on actual jobs, external host compatibility, and negotiated extensions remain open.

Linux Node 22.23.0 WSL at checkpoint `6965943` passed frozen install, eight tests and the original Chromium browser journey. Chromium initially lacked NSPR, NSS and ALSA. Repository-local library extraction resolved that setup without installing system packages. Full Linux verification of the current head remains open.

Reviewed public render SHA-256:
- `artifacts/template-slice/first-wave.png` — `95c8d18b532e0e0da8bebfb24ad0639c5401eec228822965f609424e66867025`
- `artifacts/slide-management/grid.png` — `1a802ed06ae512c5fb3ed08d051f71167dbd8395c08d8e3650ff0783d286bc1f`
- `artifacts/presenter-slice/host.png` — `8a778da73de21a827bf0fe24a062fab24a7e30748613e433f8bd210230dcb10b`
- `artifacts/presenter-slice/audience.png` — `22f3615100c4ab49b891bfb454923a803b9a4e54840ea9d6a7446cca2c7703a5`

Scope is partial LAY-01/02, DES-01, UX-05/06, MOT-05, PRES-01, MCP-01/02 and ACT-01. No G0–G9 release claim.
