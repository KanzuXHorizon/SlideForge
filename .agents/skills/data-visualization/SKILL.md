---
name: data-visualization
description: Implements and reviews data-accurate charts, diagrams, Gantt timelines, and tables. Use when modifying packages/visuals, chart scales, flowcharts, or table layouts.
---
# data-visualization
Use when the described domain is current; read relevant contracts from repository root: docs/TEMPLATES.md; docs/CONTRACTS.md; docs/QUALITY.md.

Workflow: Validate data/units/axes/missing values, choose visual type by intent, use semantic color intelligence (`deriveTonalRamp` uniform white-contrast sequences, `theme.positive`/`theme.negative` on waterfalls, `seriesRoleColor` with `focusSeriesIndex`), compile editable nodes, check connector/label collisions, preserve top legend/source/frame parity in native OOXML exports, test source vs rendered and workbook; inspect actual rendered chart.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No misleading scale, invented values, decorative chart. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
