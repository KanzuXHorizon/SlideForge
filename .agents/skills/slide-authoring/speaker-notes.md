# Speaker Notes, Delivery Cues & Audience Privacy

Slides are visual anchors for the room; speaker notes (`slide.notes`) are the spoken script and private cues for the presenter.

## 1. Separation of Concerns

- **On the slide**: Main takeaway headline, concise visual anchors (2–8 words per label), key questions for audience engagement (`visualData.subtitle`), and verified visuals.
- **In `slide.notes`**: Full spoken sentences, transitions, anecdotes, timing reminders, and `Delivery cue: ...` lines.
- **Never** paste multi-sentence spoken paragraphs onto the slide canvas.
- **Never** leak private delivery cues or speaker-only reminders into `title`, `body`, `items`, or `visualData`. SlideForge's Presenter View keeps `notes` isolated from the Audience Window, SVG/PNG/PDF/HTML exports, and audience snapshots.

## 2. Preserving User Notes Verbatim

When refining or redesigning an existing presentation (such as *Less Is More*):
- Preserve original speaker notes and `Delivery cue:` lines **verbatim** unless explicitly authorized to edit them.
- Draw on-slide clarity *from* the facts already present in the speaker notes (e.g., bringing the audience question `"Which sentence is easier to read — A or B?"` or `"What do I want people to remember?"` onto the slide) without altering the notes themselves.

## 3. Presenter Readiness Check

- Verify `notesCoverage` in `validate_deck`'s `preflight.storyAudit` (`0` triggers `NO_SPEAKER_NOTES`).
- Ensure each slide's visual layout directly reinforces what the speaker says at that moment—for example, if the speaker asks `"A or B?"` before revealing the answer, both A and B must look visually balanced on Slide 1.
