import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buffer } from 'node:stream/consumers';
import { ZipFile } from 'yazl';
import { readArchive, readNativeDeck, readRawDeck } from '../../packages/importer/dist/index.js';

async function zip(files) {
  const writer = new ZipFile();
  for (const { name, data, compress = false, mode } of files) {
    writer.addBuffer(Buffer.from(data), name, { compress, mode });
  }
  const result = buffer(writer.outputStream);
  writer.end();
  return result;
}

test('bounded ZIP intake validates content and returns only selected members', async () => {
  const input = await zip([{ name: 'manifest.json', data: '{}' }, { name: 'assets/blob', data: 'safe' }]);
  const archive = await readArchive(input, (path) => path === 'manifest.json');
  assert.equal(archive.entries.length, 2);
  assert.deepEqual([...archive.files.keys()], ['manifest.json']);
  assert.equal(archive.files.get('manifest.json').toString(), '{}');
  assert.equal(archive.entries.find(({ path }) => path === 'assets/blob').sha256, createHash('sha256').update('safe').digest('hex'));
});

test('intake rejects unsafe paths, case collisions, prefixes, links, nested ZIP, bombs and corrupt payloads', async () => {
  const unsafePath = await zip([{ name: 'valid/a.b', data: 'x' }]);
  const badName = Buffer.from('../hidden');
  for (let start = unsafePath.indexOf('valid/a.b'); start !== -1; start = unsafePath.indexOf('valid/a.b', start + badName.length)) {
    badName.copy(unsafePath, start);
  }
  await assert.rejects(readArchive(unsafePath), { code: 'ZIP_INVALID' });

  const invalid = [
    [[{ name: 'notes.txt', data: 'a' }, { name: 'NOTES.TXT', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'same.txt', data: 'a' }, { name: 'same.txt', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'folder', data: 'a' }, { name: 'folder/b', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'link', data: 'somewhere', mode: 0o120777 }], 'ZIP_UNSUPPORTED'],
    [[{ name: 'package', data: await zip([{ name: 'embedded', data: 'x' }]) }], 'ZIP_UNSUPPORTED'],
    [[{ name: 'payload', data: 'a'.repeat(100000), compress: true }], 'ZIP_LIMIT'],
  ];
  for (const [files, code] of invalid) await assert.rejects(readArchive(await zip(files)), { code });

  const corrupted = await zip([{ name: 'asset', data: 'payload' }]);
  const offset = corrupted.indexOf('payload');
  assert.ok(offset >= 0);
  corrupted[offset] ^= 1;
  await assert.rejects(readArchive(corrupted), { code: 'ZIP_INTEGRITY' });
});

test('native checksums reject changes even when ZIP CRCs are valid', async () => {
  const manifest = { format: 'slideforge', version: 1, deckSha256: '0'.repeat(64), provenanceSha256: '0'.repeat(64) };
  const input = await zip([
    { name: 'manifest.json', data: JSON.stringify(manifest) },
    { name: 'deck.json', data: '{}' },
    { name: 'provenance.json', data: JSON.stringify({ version: 1, generator: 'SlideForge' }) },
  ]);
  await assert.rejects(readNativeDeck(input), { code: 'ZIP_INTEGRITY' });
});

test('reference import uses explicit source order and extracts inert text and numeric values', async () => {
  const raw = {
    presentation: { name: 'Synthetic reference', slideRefs: { first: 1, second: 0 } },
    slides: {
      first: { template_id: 'title', slide_notes: 'private speaker note', states: [{ primary: { text: { blocks: [{ html: '<p>Summary &amp; outlook</p><script>undesired text</script>' }] } } }] },
      second: {
        template_id: 'chart_line',
        states: [{
          header: { text: { blocks: [{ html: 'Water temperature' }] } },
          primary: { items: [{ childElement: { chartData: {
            xAxis: { categories: ['Hà Nội', 'Huế'] },
            series: [{ name: 'Measured', data: [{ y: -2.5 }, { y: 12 }] }],
          } } }] },
        }],
      },
    },
  };
  const pack = (value) => zip([{ name: 'data.json', data: JSON.stringify(value) }]);
  const { deck, report } = await readRawDeck(await pack(raw));
  assert.deepEqual(deck.slides.map(({ title }) => title), ['Water temperature', 'Summary & outlook']);
  assert.deepEqual(deck.slides[0].reference.charts[0].series[0].values, [-2.5, 12]);
  assert.equal(deck.slides[1].notes, 'private speaker note');
  assert.equal(report.chartSeries, 1);
  raw.presentation.slideRefs.first = 0;
  await assert.rejects(readRawDeck(await pack(raw)), { code: 'ZIP_INVALID' });
});

test('reference import supports preserve-design, smart-redesign, and visual-reference workflows', async () => {
  const thumbSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90" viewBox="0 0 160 90"><rect width="160" height="90" fill="#192C48"/></svg>';
  const raw = {
    presentation: {
      name: 'Three-mode reference deck',
      slideRefs: { cover: 0, chart: 1, points: 2 },
      theme_colors: { accent: '#0284C7', background: '#F8FAFC' },
    },
    slides: {
      cover: { template_id: 'title', states: [{ primary: { text: { blocks: [{ html: '<p>Cover Title</p>' }] } } }] },
      chart: {
        template_id: 'chart_line',
        states: [{
          header: { text: { blocks: [{ html: 'Latency Trajectory' }] } },
          primary: { items: [{ childElement: { chartData: { xAxis: { categories: ['T1', 'T2'] }, series: [{ name: 'Latency', data: [12, 18] }] } } }] },
        }],
      },
      points: {
        template_id: 'textlist',
        states: [{
          header: { text: { blocks: [{ html: 'Key Findings' }] } },
          primary: { items: [
            { childElement: { text: 'First pillar\nVerified metric stability' } },
            { childElement: { text: 'Second pillar\nCross-locale parity' } },
          ] },
        }],
      },
    },
  };
  const archive = await zip([
    { name: 'data.json', data: JSON.stringify(raw) },
    { name: 'thumbnails/cover.svg', data: thumbSvg },
    { name: 'thumbnails/chart.svg', data: thumbSvg },
  ]);

  const preserved = await readRawDeck(archive, { mode: 'preserve-design' });
  assert.equal(preserved.report.mode, 'preserve-design');
  assert.equal(preserved.report.thumbnailsAttached, 0);
  assert.equal(preserved.deck.slides[0].template, undefined);

  const redesigned = await readRawDeck(archive, { mode: 'smart-redesign' });
  assert.equal(redesigned.report.mode, 'smart-redesign');
  assert.equal(redesigned.deck.theme?.id, 'academic-professional');
  assert.equal(redesigned.deck.slides[0].template?.id, 'title');
  assert.equal(redesigned.deck.slides[1].template?.id, 'chart_line');
  assert.ok(redesigned.deck.slides[1].visualData?.series?.length);
  assert.equal(redesigned.deck.slides[2].template?.id, 'textlist');
  assert.equal(redesigned.deck.slides[2].items?.length, 2);

  const visualRef = await readRawDeck(archive, { mode: 'visual-reference' });
  assert.equal(visualRef.report.mode, 'visual-reference');
  assert.equal(visualRef.report.thumbnailsAttached, 2);
  assert.ok((visualRef.deck.slides[0].reference?.images?.length ?? 0) >= 1);
  assert.ok(visualRef.deck.assets?.length >= 1);
});
