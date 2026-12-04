import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { generateOffline } from '../../packages/agent/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

function withTempStudio(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'slideforge-lifecycle-'));
  const studio = new Studio(join(dir, 'studio.sqlite'));
  return Promise.resolve()
    .then(() => fn(studio))
    .finally(() => {
      studio.close();
      rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    });
}

test('generateOffline attaches Auto-Cinema motion, morph transitions, editorial footer, and exports native PPTX morph', async () => {
  await withTempStudio(async (studio) => {
    const result = generateOffline(studio, {
      requestId: 'lifecycle-cinema-keynote-1',
      title: 'Telemetry Mesh Rollout',
      subtitle: 'Zero-touch routing across regional clusters',
      locale: 'en-US',
      theme: { id: 'dark-professional', name: 'Dark Professional' },
      slides: [
        {
          title: 'Regional traffic enters unified mesh gateway',
          body: 'Sub-millisecond ingress with automated failover routing.',
          intent: 'flowchart',
          items: [
            { title: 'Edge PoP', body: 'Ingests telemetry streams' },
            { title: 'Mesh Core', body: 'Balances regional shards' },
            { title: 'Vault Sink', body: 'Persists audit ledger' },
          ],
          rows: [],
          notes: 'Walk through the three-stage telemetry flow.',
        },
        {
          title: 'Latency drops 42% after shard rebalancing',
          body: 'Measured p95 ingestion latency across four clusters.',
          intent: 'comparison',
          items: [],
          rows: [
            { label: 'US-East', value: 18 },
            { label: 'EU-West', value: 24 },
            { label: 'AP-South', value: 31 },
          ],
          notes: 'Highlight Asia-Pacific gains after regional caching.',
        },
      ],
    });

    assert.equal(result.status, 'created');
    const { deck } = result;
    assert.equal(deck.theme?.master?.footer?.showSlideNumber, true);
    assert.equal(deck.theme?.master?.footer?.showTotalSlides, true);
    assert.equal(deck.slides.length, 3);

    const [cover, flowSlide, dataSlide] = deck.slides;
    assert.ok(cover.motion && cover.motion.tracks.length >= 2, 'cover should receive subtle Auto-Cinema motion');
    assert.ok(flowSlide.motion && flowSlide.motion.tracks.length >= 3, 'content slide should receive Auto-Cinema motion');
    assert.ok(dataSlide.motion && dataSlide.motion.tracks.length >= 2, 'chart slide should receive Auto-Cinema motion');

    assert.equal(cover.transition, undefined);
    assert.equal(flowSlide.transition?.type, 'morph');
    assert.equal(dataSlide.transition?.type, 'morph');

    const draftMotion = studio.choreographDraftSlide(flowSlide, 'en-US', deck.theme, {}, { style: 'cinema' });
    assert.ok(draftMotion.tracks.length >= 3);

    const exported = await studio.exportDeck({
      deckId: deck.id,
      expectedRevision: deck.revision,
      format: 'pptx',
      includeNotes: true,
    });
    assert.ok(exported.bytes.byteLength > 1000);
    assert.ok(
      exported.fidelity.diagnostics.includes('PPTX_NATIVE_MORPH'),
      `Expected PPTX_NATIVE_MORPH diagnostic, got: ${exported.fidelity.diagnostics.join(', ')}`,
    );
    assert.ok(
      exported.fidelity.diagnostics.includes('PPTX_NATIVE_FADE'),
      `Expected PPTX_NATIVE_FADE diagnostic, got: ${exported.fidelity.diagnostics.join(', ')}`,
    );
  });
});

test('generateOffline applies morph selectively for technical-architecture diagrams vs fade for executive-finance', async () => {
  await withTempStudio((studio) => {
    const tech = generateOffline(studio, {
      requestId: 'lifecycle-tech-morph-1',
      title: 'Control Plane Architecture',
      locale: 'en-US',
      theme: { id: 'modern-technology', name: 'Modern Technology' },
      slides: [
        {
          title: 'Gateway dispatches validated commands to storage',
          body: 'Strict schema boundary protects SQLite transactions.',
          intent: 'flowchart',
          items: [
            { title: 'Gateway', body: 'Validates schema' },
            { title: 'Service', body: 'Compiles scene graph' },
          ],
          rows: [],
        },
        {
          title: 'Strict validation prevents corrupt revisions',
          body: 'Every command is idempotent and revision-checked.',
          intent: 'statement',
          items: [],
          rows: [],
        },
      ],
    });
    assert.equal(tech.status, 'created');
    assert.equal(tech.deck.slides[1].transition?.type, 'morph');
    assert.equal(tech.deck.slides[2].transition?.type, 'fade');
    assert.equal(tech.deck.slides[1].motion?.stages[0]?.id, 'cinema_cinema');

    const finance = generateOffline(studio, {
      requestId: 'lifecycle-fin-subtle-1',
      title: 'Quarterly Margin Review',
      locale: 'en-US',
      theme: { id: 'academic-professional', name: 'Academic Professional' },
      slides: [
        {
          title: 'Operating margin improved by 3.4 points',
          body: 'Cost discipline offset cloud egress spend.',
          intent: 'statement',
          items: [],
          rows: [],
        },
      ],
    });
    assert.equal(finance.status, 'created');
    assert.equal(finance.deck.slides[1].transition?.type, 'fade');
    assert.equal(finance.deck.slides[1].motion?.stages[0]?.id, 'cinema_subtle');
  });
});
