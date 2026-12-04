# Preview command reliability review

Date: 4 December 2026
Scope: MCP preview command contract, authoring recovery guidance, and the one-slide Vietnamese illustrated explainer.

## Finding

The preview failure during the illustrated-slide authoring pass was an invalid caller payload. `switchTemplate` accepts `template: { id: "image" }`; the caller supplied `templateId`. The MCP input layer reported the nested discriminated-union error tersely as `commands: Invalid input`. A valid canonical template preview succeeded, so the service renderer was not identified as the source of that failure.

## Changes

- Kept preview input on the existing strict command schema; no generic payload or validation bypass was added.
- Updated the MCP tool description and both slide-editing skill mirrors with canonical `switchTemplate` and `setSlideLayout` shapes, PNG preview guidance, and a diagnosis step for future failures.
- Added a protocol regression for template-switch PNG preview, fidelity revision, and no mutation of the saved revision.
- Revised the illustrated slide callout to “Rà soát đủ 5W1H trước khi bấm Đăng.” and saved a portable native deck backup.

## Verification

- `pnpm build` — PASS (0).
- `pnpm test:mcp` — PASS (11/11).
- `node --test tests/unit/skill-contracts.test.mjs` — PASS (5/5).
- `pnpm test:architecture` — PASS (1/1).
- `pnpm lint` — PASS (0).
- `node scripts/preflight.mjs` — PASS (starter-kit preflight only).
- `node scripts/audit-kit.mjs` — PASS (starter contracts only).
- SlideForge `validate_slide` for Vietnamese deck revision 5 — PASS, zero diagnostics, zero overflow and contrast failures.
- Exported and visually inspected the single-slide PNG at revision 5; the illustration is static raster artwork, with the copy remaining editable.

## Artifacts

- Deck: `Z:\SlideForge\artifacts\mcp-exports\slideforge-Truyền-thông-CLB-Illustrated-Explainer-r5-f67ab937-284d-4987-8cc4-5448f1b884b8.slideforge`
- SlideForge deck ID: `5eab5d40-0d89-47ef-92d6-b9c95ccabfde`
- PNG preview artifact: `805cd3d4-36e2-42fb-b450-919fe7a273b1`
- This is a focused working-tree verification. The complete release suite and clean-checkout audit were not run, and the full release checkpoint state is unchanged.
