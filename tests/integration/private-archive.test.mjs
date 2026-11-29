import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readArchive, readNativeDeck } from '../../packages/importer/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

test('three private archives preserve ordered semantic content and native roundtrip', async (t) => {
  const inventory = JSON.parse(await readFile('fixtures/private/inventory.json', 'utf8'));
  assert.equal(inventory.fixtures.length, 3);
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-raw-'));
  const database = join(folder, 'raw.sqlite');
  const studio = new Studio(database);
  t.after(async () => {
    studio.close();
    await rm(folder, { recursive: true });
  });
  let slides = 0;
  for (const fixture of inventory.fixtures) {
    try {
      const content = await readFile(fixture.path);
      assert.equal(createHash('sha256').update(content).digest('hex'), fixture.sha256);
      const archive = await readArchive(content, (path) => path === 'data.json');
      assert.ok(archive.files.has('data.json'));
      const { deck, report } = await studio.importRaw(content);
      slides += deck.slides.length;
      assert.equal(report.slides, fixture.slides);
      assert.equal(report.thumbnailCandidates, fixture.thumbnailCount);
      assert.equal(report.unknownTemplates, 0);
      assert.equal(report.assetFilesRecovered, report.assetCandidates);
      assert.ok(report.slideImageLinks > 0);
      assert.equal(report.withNotes, fixture.slides);
      assert.ok(report.chartSeries >= 2);
      assert.ok(Object.keys(deck.referenceTheme.palette).length > 0);
      assert.deepEqual(deck.slides.map(({ reference }) => reference.template), fixture.observedTemplateIds);
      for (const slide of deck.slides) {
        assert.ok(slide.title.length > 0);
        assert.ok(slide.notes.length > 0);
        const svg = studio.slideSvg(deck.id, slide.id);
        assert.match(svg, /^<svg /);
        if (slide.reference.images.length) assert.match(svg, /<image /);
      }
      assert.deepEqual((await studio.importRaw(content)).deck, deck);
      assert.deepEqual(await readNativeDeck(await studio.encodeNative(deck.id)), deck);
    } catch (error) {
      throw new Error('A private archive failed the local intake check.', { cause: error.code ?? error.name });
    }
  }
  assert.equal(slides, 18);
});
