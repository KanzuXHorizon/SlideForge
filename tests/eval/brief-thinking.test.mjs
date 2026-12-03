import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyzeBrief, generateFromBrief, generateOffline, repairSlideOffline } from '../../packages/agent/dist/index.js';
import { encodeNativeDeck } from '../../packages/exporter/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

const devSet = JSON.parse(readFileSync('fixtures/public/briefs/dev-briefs.json', 'utf8'));
const accSet = JSON.parse(readFileSync('fixtures/public/briefs/acceptance-briefs.json', 'utf8'));
const accLock = JSON.parse(readFileSync('fixtures/public/briefs/acceptance.lock.json', 'utf8'));

test('held-out acceptance brief set matches its SHA-256 lock', () => {
  const actualSha = createHash('sha256')
    .update(readFileSync('fixtures/public/briefs/acceptance-briefs.json'))
    .digest('hex');
  assert.equal(actualSha, accLock.sha256, 'Held-out acceptance-briefs.json was modified after locking!');
});

test('analyzeBrief distinguishes live_talk vs self_reading, considers multiple arcs, and strips prompt meta-framing', () => {
  const talk = analyzeBrief({
    requestId: 'test-talk',
    brief: devSet.briefs.find((b) => b.id === 'dev-talk-en').brief,
    locale: 'en-US',
    lockedTitles: ['One habit to try tomorrow'],
  });
  assert.equal(talk.presentationMode, 'live_talk');
  assert.ok(talk.narrativeArcOptions.length >= 2);
  assert.ok(!/^give a 6-minute/iu.test(talk.deckTitle), `Deck title echoed prompt framing: ${talk.deckTitle}`);
  assert.ok(talk.slides.some((s) => s.takeaway === 'One habit to try tomorrow' && s.exactTitleLocked));

  const report = analyzeBrief({
    requestId: 'test-report',
    brief: devSet.briefs.find((b) => b.id === 'dev-report-vi').brief,
    locale: 'vi-VN',
  });
  assert.equal(report.presentationMode, 'self_reading');
  assert.ok(report.unknowns.length >= 1, 'Expected missing reconciliation data to be flagged in unknowns');
});

test('qualitative comparison keeps named alternatives without assigning unsupported benefits', () => {
  const brief = devSet.briefs.find(({ id }) => id === 'dev-talk-en');
  const plan = analyzeBrief({ requestId: 'neutral-comparison', brief: brief.brief, locale: brief.locale, slideCount: brief.slideCount });
  const comparison = plan.slides.find(({ purpose }) => purpose === 'comparison');
  assert.deepEqual(comparison?.items, [
    { title: 'Single-cause blame', body: '' }, { title: 'Systems mapping', body: '' },
  ]);
  assert.match(comparison?.notes ?? '', /single-cause blame and systems mapping/u);
});

test('brief review preserves uncertainty, unique closing locks, and Vietnamese calendar order', () => {
  const uncertain = analyzeBrief({ requestId: 'uncertain-forecast', slideCount: 6,
    brief: 'Prepare a quarterly report. Expected savings are 30%, but no measurements have been collected. Compare the result with last quarter.' });
  assert.ok(uncertain.unknowns.some((text) => text.includes('30%')));
  assert.ok(!uncertain.verifiedFacts.some((text) => text.includes('30%')));
  const talk = analyzeBrief({ requestId: 'one-closing-lock', slideCount: 5,
    brief: 'Give a lightning talk on document review. We do not have a rollout process yet. Compare the drafts when they are ready.',
    lockedTitles: ['A habit to try tomorrow'] });
  assert.deepEqual(talk.slides.filter(({ exactTitleLocked }) => exactTitleLocked).map(({ purpose }) => purpose), ['closing']);
  const process = talk.slides.find(({ purpose }) => purpose === 'process');
  assert.match(process?.body ?? '', /proposed/i);
  const series = analyzeBrief({ requestId: 'vi-calendar', locale: 'vi-VN',
    brief: 'Báo cáo số liệu theo ngày thu thập.', data: { rows: [
      { label: '01/12/2026', value: 1 }, { label: '02/12/2026', value: 2 }, { label: '03/12/2026', value: 3 },
    ] } });
  assert.equal(series.slides.find(({ rows }) => rows.length)?.evidenceType, 'trend');
});

test('row evidence states only what the endpoints show and formats numbers for the locale', () => {
  const cases = [
    ['vi-VN', [1.5, 7, 1.5], 'Mục đầu và cuối đều ở mức 1,5'],
    ['en-US', [5, 3, 1.5], 'From 5 at the first entry to 1.5 at the last'],
    ['en-US', [0], 'Reported value of 0'],
  ];
  for (const [locale, values, title] of cases) {
    const rows = values.map((value, index) => ({ label: `Q${index + 1}`, value }));
    const plan = analyzeBrief({ requestId: `rows-${locale}-${values.length}`, brief: 'Report the supplied observations.',
      locale, presentationMode: 'self_reading', data: { rows } });
    const evidence = plan.slides.find((slide) => slide.rows.length > 0);
    assert.equal(evidence?.takeaway, title);
    assert.deepEqual(evidence?.rows, rows);
    assert.equal(evidence?.body, '');
    assert.ok(evidence?.notes.includes('Q1'));
  }
});

test('categorical brief data generates a comparison and names the leading category', () => {
  const studio = new Studio(':memory:');
  const rows = [
    { label: 'Hà Nội', value: 1.5 }, { label: 'Huế', value: 7 },
    { label: 'Cần Thơ', value: 1.5 }, { label: 'Đà Nẵng', value: 3 },
  ];
  try {
    const { result } = generateFromBrief(studio, { requestId: 'categorical-copy',
      brief: 'Báo cáo số liệu quan sát tại bốn điểm khảo sát.', locale: 'vi-VN', data: { rows } });
    assert.equal(result.status, 'created');
    const evidence = result.deck.slides.find((slide) => slide.rows.length);
    assert.equal(evidence?.title, 'Huế cao nhất với 7');
    assert.match(evidence?.template?.id ?? '', /^chart_(?:bar|column)$/u);
    assert.deepEqual(evidence?.rows, rows);
  } finally {
    studio.close();
  }
});

test('sparse brief with missing ROI does not fabricate numeric metrics or charts', () => {
  const studio = new Studio(':memory:');
  try {
    const sparse = devSet.briefs.find((b) => b.id === 'dev-sparse-vi');
    const out = generateFromBrief(studio, {
      requestId: 'test-sparse-vi',
      brief: sparse.brief,
      locale: sparse.locale,
      slideCount: sparse.slideCount,
    });
    assert.equal(out.result.status, 'created');
    assert.equal(out.result.deck.slides.length, 5);
    assert.ok(out.plan.unknowns.length >= 1);
    for (const slide of out.result.deck.slides) {
      assert.equal(slide.rows.length, 0, 'Should not fabricate chart rows when ROI data is missing');
      assert.ok(!(slide.template?.id ?? '').startsWith('chart_'), 'Should not use chart template without verified data');
    }
  } finally {
    studio.close();
  }
});

test('all dev and held-out acceptance briefs generate with zero blocking errors and multi-candidate comparison', async () => {
  for (const briefItem of [...devSet.briefs, ...accSet.briefs]) {
    const studio = new Studio(':memory:');
    try {
      const out = generateFromBrief(studio, {
        requestId: `eval-${briefItem.id}`,
        brief: briefItem.brief,
        locale: briefItem.locale,
        ...(briefItem.slideCount ? { slideCount: briefItem.slideCount } : {}),
        ...(briefItem.exportTarget ? { exportTarget: briefItem.exportTarget } : {}),
        ...(briefItem.lockedTitles ? { lockedTitles: briefItem.lockedTitles } : {}),
        ...(briefItem.data ? { data: briefItem.data } : {}),
      });
      assert.equal(out.result.status, 'created', `Brief ${briefItem.id} failed: ${out.result.issue}`);
      const deck = out.result.deck;
      const preflight = studio.preflightDeck(deck.id, deck.revision, briefItem.locale);
      assert.equal(preflight.blockingCount, 0, `Blocking issues on ${briefItem.id}: ${JSON.stringify(preflight.rubric.hardFailures)}`);
      assert.equal(preflight.storyAudit.notesCoverage, 1, `Expected speaker notes on all slides for ${briefItem.id}`);

      for (const lt of briefItem.lockedTitles ?? []) {
        assert.ok(deck.slides.some((s) => s.title === lt), `Locked title "${lt}" missing in ${briefItem.id}`);
      }

      // Verify multi-candidate comparison actually evaluated >1 candidate on body slides when choices exist
      const bodyTraces = out.result.trace.slice(1);
      assert.ok(bodyTraces.some((t) => t.attempts.length >= 2), `Expected multi-candidate evaluation on ${briefItem.id}`);
      assert.ok(bodyTraces.every((t) => t.selected && t.rationale && (t.candidates?.length ?? 0) >= 1), `Expected candidate rationale on ${briefItem.id}`);

      // Verify PPTX export succeeds cleanly
      const pptx = await studio.exportDeck({
        deckId: deck.id,
        expectedRevision: deck.revision,
        format: 'pptx',
        locale: briefItem.locale,
      });
      assert.ok(pptx.bytes.byteLength > 2000, `PPTX too small for ${briefItem.id}`);
    } finally {
      studio.close();
    }
  }
});

test('generateOffline reports per-slide progress, supports live cancellation, and repairSlideOffline supports dryRun diff', async () => {
  const studio = new Studio(':memory:');
  try {
    const progressEvents = [];
    const signal = { cancelled: false };
    const cancelled = generateOffline(studio, {
      requestId: 'cancel-mid-run',
      title: 'Cancellable run',
      slides: [
        { title: 'Slide 1', body: 'First slide.', intent: 'auto', rows: [], items: [] },
        { title: 'Slide 2', body: 'Second slide.', intent: 'auto', rows: [], items: [] },
      ],
    }, {
      signal,
      onProgress: (p) => {
        progressEvents.push(p);
        if (p.completed === 0) signal.cancelled = true;
      },
    });
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(progressEvents.length, 1);

    const deckId = randomUUID();
    const slideId = randomUUID();
    const lockShapeId = randomUUID();
    const bytes = await encodeNativeDeck({
      version: 1,
      id: deckId,
      revision: 1,
      title: 'Repair diff',
      slides: [{
        id: slideId,
        title: 'Overflowing list',
        body: 'Needs column reflow',
        rows: [],
        template: { id: 'list', columns: 1, marker: 'bullet' },
        items: Array.from({ length: 6 }, (_, i) => ({
          id: randomUUID(),
          title: `Phase ${i + 1}`,
          body: 'Prepare the instruments for a reproducible field measurement. Record control results and record the observed uncertainty before the review.',
        })),
        shapes: [{ id: lockShapeId, geometry: { x: 100, y: 90, width: 40, height: 12 }, shape: 'rectangle', fill: '#155B98', locked: true }],
        lockedElements: [lockShapeId],
      }],
    }, []);
    const imported = await studio.importNative(bytes);
    const preview = repairSlideOffline(studio, {
      deckId: imported.id,
      expectedRevision: imported.revision,
      slideId,
      requestId: 'repair-diff-preview',
      dryRun: true,
    });
    assert.equal(preview.status, 'repaired');
    assert.equal(preview.applied, false);
    assert.ok(preview.diff);
    assert.equal(preview.diff.before.template, 'list');
    assert.equal(preview.diff.preservedLocks, 1);
    assert.equal(studio.get(imported.id).revision, imported.revision);
  } finally {
    studio.close();
  }
});
