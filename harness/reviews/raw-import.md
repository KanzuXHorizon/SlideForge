# Private RAW reconstruction and comparison

Scope: partial IMP-01 and IMP-02 and notes handling in the browser. The local test imported three archives and 18 slides in inventoried order, recovered notes, chart categories and numeric series, and reopened the results through the native format. Sanitized source asset counts by archive were 28, 21 and 30. The adapter resolved at least one artwork link in each archive. Asset descriptors and payloads roundtrip without extracting source archive members.

The browser decoded 18 paired 1920×1080 source thumbnails and rendered scenes. At 96×54 sample resolution, normalized mean absolute RGBA difference ranged from 0.0521 to 0.2308. Each generated scene had at least 198 non-background samples. Original placement, some icon references, advanced chart styling and direct editing of preserved source items remain pending. The ordinary inspector edits the semantic summary. The comparison measures differences and does not establish design acceptance.

Local private artifact SHA-256 hashes:
- `artifacts/private-raw-review/comparison.json` — `571d08ba9ed8b0c3865affa9abbefe6f1179bfbfae197cc2074f7d99c4d1e5ec`
- `artifacts/private-raw-review/comparisons.png` — `be576ea50a4062ece4e8407fe8b7fda2ad5b76c0445718ea37fae38833309e8f`

The review kept the image sheet local. The browser test confirms saved speaker notes are absent from the audience API response. ZIP and image tests exercised invalid paths, stream limits, active SVG stripping and decoded pixel limits.
