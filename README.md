<div align="center">

<img src="docs/assets/logo.png" alt="SlideForge Logo" width="96" height="96" />

# SlideForge

**A local-first, deterministic smart presentation studio, design engine, and MCP server.**

*Craft publication-grade academic, technical, and executive decks offline—with measured typography, data-driven visuals, bilingual EN/VI workflows, and full UI/MCP parity.*

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9%20Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-10.29.2-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![MCP](https://img.shields.io/badge/MCP-49%20Tools%20%7C%2071%20Ops-7C3AED)](docs/MCP.md)
[![Bilingual](https://img.shields.io/badge/i18n-EN%20%2F%20VI-0EA5E9)](docs/LOCALIZATION.md)

[Quick Start](#quick-start) · [Visual Showcase](#visual-showcase) · [Core Capabilities](#core-capabilities) · [MCP Integration](#mcp-server--agent-integration) · [Architecture](#architecture) · [Documentation](docs/README.md)

</div>

---

## Why SlideForge?

Most slide tools force a trade-off between **rigid manual layout** and **opaque cloud AI generators** that lock your data into proprietary formats. **SlideForge** is built on a different principle:

- **Local-First & Private by Default** — Your decks, datasets, and revisions live in a local SQLite database with atomic hard-link backups and zero mandatory cloud dependencies.
- **One Semantic Scene Engine** — Templates, measured text wrapping, charts, diagrams, motion evaluation, hit testing, and exporters all consume the exact same deterministic scene graph.
- **Built for Humans *and* AI Agents** — Edit directly on the canvas with `Ctrl+K` command palette, or let an external MCP client (Codex, Claude, or custom host) author, render, visually inspect, and repair slides via 49 typed MCP tools with full UI action parity.
- **Bilingual EN / VI Native** — Engineered from the ground up for Vietnamese diacritics, academic typography, locale duplication, glossary management, and overflow-safe bilingual presentations.

---

## Visual Showcase

Every slide below is rendered deterministically by SlideForge's shared scene & layout engine (`1920×1080`, WCAG AA contrast-checked, zero text overflow):

### 6 Curated Design Themes

![6 Curated Design Themes](docs/assets/showcase/themes-comparison.png)

### Editorial, Bento & Strategic Layouts

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/title-cover.png" alt="Title Cover Slide" /><br />
      <sub><strong>Editorial Cover &amp; Pillars</strong> — <code>academic-professional</code> · Dark navy &amp; amber hierarchy</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/bento-grid.png" alt="Bento Grid Layout" /><br />
      <sub><strong>Asymmetric Bento Grid</strong> — <code>modern-technology</code> · 5-card icon &amp; badge composition</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/open-pillars.png" alt="Open Metaphor Pillars" /><br />
      <sub><strong>Unboxed Editorial Pillars</strong> — <code>editorial-premium</code> · Open-metaphor 72px icon halos</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/priority-focus.png" alt="Priority Focus Layout" /><br />
      <sub><strong>Swiss Priority Focus</strong> — <code>minimal-swiss</code> · Active hero decision &amp; deferred stack</sub>
    </td>
  </tr>
</table>

### Quantitative Charts, Timelines & Data Tables

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/chart-line-split.png" alt="Split-Left Multi-Series Line Chart" /><br />
      <sub><strong>Split-Left Trend Analysis</strong> — <code>scientific-research</code> · Narrative takeaway + multi-series plot</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/chart-dumbbell.png" alt="Dumbbell Before vs After Chart" /><br />
      <sub><strong>Dumbbell Delta Comparison</strong> — <code>modern-technology</code> · Baseline vs calibrated scores</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/chart-waterfall.png" alt="Cumulative Waterfall Chart" /><br />
      <sub><strong>Waterfall Variance Bridge</strong> — <code>academic-professional</code> · Measured headroom &amp; deltas</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/timeline-gantt.png" alt="Proportional Gantt Timeline" /><br />
      <sub><strong>Proportional Gantt Schedule</strong> — <code>academic-professional</code> · Phase durations &amp; QA buffer</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/table-heatmap.png" alt="Export Fidelity Heatmap Table" /><br />
      <sub><strong>Heatmap Data Table</strong> — <code>scientific-research</code> · Aligned metrics &amp; shading</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/kpi-cards.png" alt="KPI Cards" /><br />
      <sub><strong>Linked KPI Cards</strong> — <code>academic-professional</code> · Dataset-bound metrics &amp; deltas</sub>
    </td>
  </tr>
</table>

### System Diagrams & Bilingual EN / VI Workflows

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/architecture-diagram.png" alt="Dark Mode System Architecture Diagram" /><br />
      <sub><strong>System Topology Diagram</strong> — <code>dark-professional</code> · Typed service, decision &amp; storage nodes</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/showcase/flow-chart.png" alt="Automated Quality Gate Flowchart" /><br />
      <sub><strong>Decision Gate &amp; Repair Loop</strong> — <code>modern-technology</code> · Automated branching &amp; edge labels</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/assets/showcase/bilingual-vi.png" alt="Bilingual EN/VI Slide" width="72%" /><br />
      <sub><strong>Bilingual EN / VI Side-by-Side</strong> — <code>academic-professional</code> · Diacritic-safe wrapping &amp; invariant metrics</sub>
    </td>
  </tr>
</table>

---

## Core Capabilities

| Area | What SlideForge Delivers |
|---|---|
| **Design System & Studio** | **6 curated themes** (`academic-professional`, `editorial-premium`, `modern-technology`, `scientific-research`, `minimal-swiss`, `dark-professional`), **14 typography roles**, Brand Kit & Slide Master, **73 reference template entries**, searchable template gallery, `Ctrl+K` command palette, direct canvas selection/editing, and 200-slide rail/grid management. |
| **Data-Driven Visuals** | Native **charts** (column, bar, line, area, pie/donut, scatter, waterfall, dumbbell), **diagrams** (Gantt, org chart, flowchart, Venn, chevron steps, timeline), **linked KPIs** bound to CSV/TSV datasets, equations, icons, and dense tables with measured text wrapping. |
| **Motion & Presenter** | **50 deterministic motion presets**, click-build timelines, `prefers-reduced-motion` support, and a **dual-window Presenter** with speaker notes (strictly isolated from audience view), timer, and next-slide preview. |
| **Quality & Design Audit** | Built-in **Design Critique**, one-click variant repair, story/repetition audit, WCAG AA contrast enforcement, and **Presentation Preflight** checks. |
| **Import & Export** | Export to editable **PPTX**, **PDF**, **PNG**, **SVG**, standalone **offline HTML**, and portable `.slideforge` archives—each accompanied by an explicit **fidelity report**. Import `.pptx`, `.slideforge`, CSV/TSV data, and local reference ZIPs. |
| **MCP Server & Parity** | Typed MCP server (**stdio** & bearer-protected loopback **Streamable HTTP**) exposing **49 tools** with **71 mapped mutation operations** and **22 read-only queries**, revision guards, inline PNG visual review, and a standalone host CLI. |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22.18.0`
- **pnpm** `10.29.2`
- *(Optional, for E2E & visual tests)* Chromium via Playwright

### Install & Launch Studio

```bash
pnpm install --frozen-lockfile
pnpm doctor
pnpm dev
```

Open the loopback URL printed by the server to launch **SlideForge Studio**.

> [!TIP]
> **Environment Overrides**
> - `SLIDEFORGE_DB` — Custom path for the local SQLite database
> - `SLIDEFORGE_PORT` — Custom HTTP port for the Studio server
> - `SLIDEFORGE_MCP_TOKEN` — Bearer token for loopback Streamable HTTP MCP mode

### Generate Sample Decks & Trials

```bash
# Build and generate synthetic local sample decks
pnpm build
pnpm demo

# Generate recurring-report demo data
pnpm demo:report
```

On Windows, run `scripts\start-report-trial.cmd` to launch the recurring-report example in an isolated local database (see [REPORT_TRIAL.md](docs/REPORT_TRIAL.md) and [REPORT_PILOT.md](docs/REPORT_PILOT.md)).

### CLI Data Management (`pnpm local-data`)

```bash
# Atomic SQLite backup & restore (requires hard-link support on destination)
pnpm local-data backup <database> <snapshot-file>
pnpm local-data restore <snapshot-file> <new-database>

# Portable .slideforge deck export & import
pnpm local-data export-native <database> <deck-id> <deck.slideforge>
pnpm local-data import-native <database> <deck.slideforge>

# Local reference archive import
pnpm local-data import-raw <database> <local-reference.zip>
```

---

## MCP Server & Agent Integration

SlideForge includes a production MCP server (`apps/mcp-server`) with strict revision guards and visual inspection support.

### 1. Stdio Mode (Codex / Claude / Desktop Hosts)

Build the workspace first (`pnpm build`), then register `apps/mcp-server/dist/index.js`:

```bash
codex mcp add slideforge \
  --env SLIDEFORGE_MCP_EXPORT_DIR=/absolute/path/to/exports \
  -- /absolute/path/to/node /absolute/path/to/SlideForge/apps/mcp-server/dist/index.js
```

> [!NOTE]
> - Set `SLIDEFORGE_DB` if your Studio uses a custom SQLite database path.
> - For visual review of a slide, call `export_deck` or `render_slide` with `format: "png"`, a single `slideIds` entry, and `inlinePreview: true`. See [docs/MCP.md](docs/MCP.md) for preview limits.

### 2. Loopback Streamable HTTP Mode

```bash
export SLIDEFORGE_MCP_TOKEN="your-local-secret-token"
pnpm mcp:http
```

### 3. Standalone Host CLI

```bash
# List allowlisted tools
pnpm mcp:host <settings.json>

# Invoke an allowed tool (add --approve for approval-required operations)
pnpm mcp:host <settings.json> <tool-name> '<arguments-json>'
```

---

## Architecture

SlideForge is organized as a strict-boundary TypeScript monorepo (`apps/*` and `packages/*`). Domain logic is decoupled from UI, storage, MCP transport, and optional AI providers.

```mermaid
flowchart LR
  UI["apps/studio (React UI & Presenter)"] --> Service
  MCP["apps/mcp-server (Stdio / HTTP)"] --> Service
  CLI["apps/cli (Backup / Import / Export)"] --> Service
  Server["apps/server (Loopback API)"] --> Service

  subgraph Core["Deterministic Engine"]
    Service["@slideforge/service"] --> Model["model + contracts"]
    Service --> Layout["templates + layout + design-tokens"]
    Service --> Visuals["visuals + motion + i18n"]
    Layout --> Scene["@slideforge/scene"]
    Visuals --> Scene
    Scene --> Renderer["@slideforge/renderer"]
    Scene --> Exporter["@slideforge/exporter (PPTX/PDF/PNG/SVG/HTML)"]
  end

  Service --> Storage["@slideforge/storage (SQLite + Blobs)"]
  Service --> Quality["@slideforge/quality (Critique & Preflight)"]
  Service --> Agent["@slideforge/agent (Offline + Optional Provider)"]
```

### Workspace Layout

| Directory | Purpose |
|---|---|
| `apps/studio` | Interactive editor, searchable template gallery, theme switcher, command palette, and dual-window presenter |
| `apps/server` | Localhost HTTP API, service composition, and job runner |
| `apps/mcp-server` | MCP stdio and loopback Streamable HTTP server + host CLI |
| `apps/cli` | Local database backup/restore, `.slideforge` roundtrip, and RAW archive CLI |
| `packages/*` | 18 modular packages (`contracts`, `model`, `design-tokens`, `assets`, `templates`, `layout`, `scene`, `visuals`, `motion`, `renderer`, `quality`, `storage`, `importer`, `exporter`, `i18n`, `service`, `agent`, `mcp`) |
| `spec/` | Machine-readable capability registry (`requirements.json`), `templates.json`, `motion-presets.json`, `mcp-tools.json`, `action-parity.json`, `tokens.json`, `layout-rules.json` |
| `docs/` | Architecture, design system, MCP parity, ADRs, and verification guides ([Documentation Hub](docs/README.md)) |
| `tests/` | Unit, integration, Playwright E2E, visual, motion, i18n, MCP protocol, export, security, and benchmark suites |
| `harness/` | Gate ledger (`state.json`: **G0–G9 verified**) and slice review evidence |

---

## Verification & Quality Gates

All **49 mandatory requirements** across gates **G0–G9** are tracked in `spec/requirements.json` and `harness/state.json`.

```bash
# Starter-kit & contract preflight
pnpm doctor

# Static analysis & dependency boundary enforcement
pnpm lint
pnpm typecheck
pnpm test:architecture
pnpm test:release-hygiene

# Unit & integration suite
pnpm test

# Browser E2E, visual, MCP, export, i18n & accessibility suites
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:mcp
pnpm test:export
pnpm test:visual
pnpm test:i18n
pnpm test:a11y

# Full verification & clean-checkout release gate
pnpm verify
pnpm release:verify
```

---

## Documentation & Contributing

- **Documentation Hub**: [docs/README.md](docs/README.md)
- **Contributing Guide**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Repository Contract**: [AGENTS.md](AGENTS.md)
- **Security & Trust Boundaries**: [docs/SECURITY.md](docs/SECURITY.md)
