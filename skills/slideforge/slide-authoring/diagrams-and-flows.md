# Diagrams, Nodes & Connector Routing

Choose diagram types by the actual relationship in the source material—never turn unordered ideas into fake causal arrows.

## 1. Semantic Diagram Mapping

| Relationship | Template | When NOT to Use |
|---|---|---|
| Branching / decision / focus flow | `flow_chart` | Unconnected bullet points |
| Technical service / data topology | `architecture` | Business timeline |
| Before → After transformation | `stackDiagram` (`layout: "before-after"`) | >2 equal steps |
| Neutral 2-option comparison | `stackDiagram` (`layout: "compare-neutral"`) | Sequential workflow |
| Linear multi-step phases | `step_chevrons` / `sequence` | Branching conditions |
| Chronological milestones | `timeline` / `gantt_chart` | Non-temporal ideas |
| Feedback loop / recurring cycle | `cycle_diagram` / `step_circular` | One-way pipeline |
| Declared set overlap | `vennDiagram` (explicit `visualData.venn.intersections`) | >3 sets or unstated overlap |
| Parent–child hierarchy | `orgchart` / `pyramid` | Network mesh |
| Central core + satellites | `hub_and_spoke` | Linear sequence |

## 2. Node Roles, Variants & Status (`update_diagram` / `visualData.diagram`)

Each node supports:
- `id`: `^[A-Za-z0-9:_-]{1,64}$`
- `label`: concise node title (`<=120` chars)
- `sublabel`: concise clarifying cue (`<=400` chars; kept short for clean 2-line wrapping)
- `role`: `'start' | 'step' | 'process' | 'decision' | 'hub' | 'spoke' | 'end' | 'person' | 'actor' | 'service' | 'database' | 'storage' | 'api' | 'server' | 'queue' | 'document' | 'module' | 'component' | 'state' | 'milestone' | 'external' | 'input' | 'output'`
  - `decision` renders an accent diamond (must have >=2 distinct labeled outgoing edges or `validate_slide` flags `INCOMPLETE_DECISION_BRANCHES`).
  - `database` / `storage` renders a cylinder shape.
  - `start` / `end` renders a high-contrast pill capsule.
- `icon`: any valid Lucide ID (e.g. `"book-open"`, `"server"`, `"shield"`).
- `variant`: use `'icon-above'` for spacious conceptual/process cards (<=5 ranks, 1 row) with centered icon badge, bold label, and status sublabel; `'icon-leading'` or `'service-card'` for architecture topologies.
- `status`: `'active' | 'done' | 'planned' | 'milestone'` — highlights the active focus node cleanly with accent stroke and badge fill while keeping planned/queued nodes calm.

## 3. Engineered Diagram Families & Routing Hygiene

- **Toothed Meshing `gears` & Interlocking `puzzle`**: `gears` renders staggered cogwheels with alternating tooth phase and numbered hubs; `puzzle` renders cubic Bézier interlocking tabs and sockets with measured column labels underneath.
- **Clockwise Arrowed `cycle_diagram` vs `step_circular`**: Both emit true elliptical arc segments clipped cleanly outside node bounds with tangent-aligned directional arrowheads; `cycle_diagram` centers a feedback pill (`visualData.subtitle` or `"Cycle"`/`"Chu trình"`), while `step_circular` pairs crisp bordered cards with numbered step badges.
- **Leader-Lined Tonal `pyramid`, `funnel` & `target`**: Ordered stages use cohesive theme-native tonal shading with horizontal leader lines (`pyramid`/`funnel`) or elbow callout paths + anchor dots (`target`) connecting each tier/ring to its description.
- **Smooth Bézier `connection_diagram` & Proportional `timeline`**: `connection_diagram` routes S-curve connectors into distinct vertical ports on the target node. For timed schedules/allocations, pass `visualData.timeline` (`mode: "proportional"`, `unit`, optional `totalDuration`, `segments: [{ label, detail, duration, kind: "main" | "qa" }]`, optional `sidePanel: { title, bullets }`) so segment widths scale accurately to duration and Q&A stays distinct (`TIMELINE_DURATION_MISMATCH` flags mismatched sums). When milestones have no durations, `timeline` renders an ordered sequence with an explicit not-to-time-scale disclosure.
- Every edge (`{ from, to, label? }`) must reference existing node IDs (`MISSING_NODE` / `INVALID_DIAGRAM_EDGE`).
- Keep `sublabel` short (`2–6` words) on `icon-above` nodes so text never truncates.
- If a sequence is illustrative rather than mandatory (e.g. "pick one task at a time"), state that clearly in `visualData.subtitle` and node `sublabel`s (`Focus now` vs `Set aside`).
