import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyzeBrief, generateFromBrief } from '../../packages/agent/dist/index.js';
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
