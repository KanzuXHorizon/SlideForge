# Contributing to SlideForge

Thank you for your interest in contributing to **SlideForge**.

## Prerequisites

- **Node.js**: `>= 22.18.0`
- **pnpm**: `10.29.2`
- **Playwright Chromium** (for E2E & visual tests): `pnpm exec playwright install chromium`

## Development Setup

```bash
pnpm install --frozen-lockfile
pnpm doctor
pnpm build
pnpm dev
```

## Architecture & Dependency Rules

SlideForge enforces strict package boundaries documented in [docs/REPOSITORY.md](docs/REPOSITORY.md):

- Domain packages (`contracts`, `model`, `design-tokens`, `layout`, `scene`, `visuals`, `motion`, `renderer`) are independent of UI, database, MCP, and AI providers.
- Cross-package imports must go through each package's public index (`@slideforge/<pkg>`). Deep relative imports across packages are forbidden and checked automatically by `pnpm test:architecture`.
- Never commit private fixtures (`fixtures/private/`), local SQLite databases, `.env` files, or generated `artifacts/`.

## Verification Before Opening a PR

Run the standard verification checks locally:

```bash
pnpm doctor
pnpm lint
pnpm typecheck
pnpm test:architecture
pnpm test:release-hygiene
pnpm test
```

For UI, export, MCP, or visual changes, also run the relevant targeted suites:

```bash
pnpm test:e2e
pnpm test:mcp
pnpm test:export
pnpm test:visual
pnpm test:i18n
```

For full release verification on a clean checkout:

```bash
pnpm verify
```

## Documentation & ADRs

- Significant architectural or contract changes should include an ADR under `docs/adr/`.
- Update [docs/README.md](docs/README.md) if you add or move documentation files.
