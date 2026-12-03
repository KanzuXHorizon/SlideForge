import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import JSZip from 'jszip';
import { readNativeDeck, readPptxDeck } from '../../packages/importer/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

const PptxGen = createRequire(import.meta.url)('pptxgenjs');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=';
async function sample() {
  const source = new PptxGen();
  source.layout = 'LAYOUT_WIDE';
  source.title = 'Independent Office fixture';
  const first = source.addSlide();
  first.addText('Cấu trúc bản địa', { x: 0.75, y: 0.75, w: 8, h: 0.5, fontSize: 29 });
  first.addText('Read from a real editable Office package.', { x: 0.75, y: 1.4, w: 9, h: 0.4 });
  first.addShape(source.ShapeType.ellipse, { x: 10, y: 0.8, w: 1, h: 0.5, fill: { color: '00704B' } });
  first.addImage({ data: png, x: 11, y: 1.5, w: 1, h: 1 });
  first.addChart(source.ChartType.bar, [{ name: 'Truth', labels: ['Hà Nội', 'Huế'], values: [0, -2.5] }], {
    x: 0.75, y: 2.5, w: 11, h: 3, barDir: 'bar',
  });
  first.addNotes('Presenter note with a real Office relationship.');
  source.addSlide().addText('Second slide');
  return Buffer.from(await source.write({ outputType: 'nodebuffer' }));
}

test('read actual Office slide, notes, media and editable chart data, edit then export again', async () => {
  const studio = new Studio(':memory:');
  try {
    const input = await sample();
    const { deck, report } = await studio.importPptx(input);
    assert.deepEqual(deck.slides.map(({ title }) => title), ['Cấu trúc bản địa', 'Second slide']);
    const slide = deck.slides[0];
    assert.deepEqual(slide.rows, [{ label: 'Hà Nội', value: 0 }, { label: 'Huế', value: -2.5 }]);
    assert.match(slide.notes, /Presenter note/);
    assert.equal(report.assets, 1);
    assert.equal(report.shapes, 1);
    assert.equal(report.charts, 1);
    assert.match(studio.slideSvg(deck.id, slide.id), /<ellipse/);
    assert.match(studio.slideSvg(deck.id, slide.id), /<image/);
    const updated = studio.execute({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: 1, requestId: 'improve-import',
      commands: [
        { operation: 'updateText', slideId: slide.id, title: 'Đã chỉnh sửa', body: slide.body },
        { operation: 'updateTransform', slideId: slide.id, elementId: slide.shapes[0].id, geometry: { ...slide.shapes[0].geometry, x: 500 } },
        { operation: 'updateDataset', slideId: slide.id, rows: [{ label: 'Hà Nội', value: 5.25 }] },
      ],
    });
    assert.equal(updated.slides[0].shapes[0].geometry.x, 500);
    assert.deepEqual(await readNativeDeck(await studio.encodeNative(deck.id)), updated);
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: 2, format: 'pptx', includeNotes: true });
    const zip = await JSZip.loadAsync(output.bytes);
    assert.match(await zip.file('ppt/slides/slide1.xml').async('string'), /Đã chỉnh sửa/);
    const relation = await zip.file('ppt/slides/_rels/slide1.xml.rels').async('string');
    const chartTarget = relation.match(/Target="(?:\.\.\/|\/ppt\/)charts\/(chart\d+\.xml)"/u)?.[1];
    assert.ok(chartTarget);
    assert.match(await zip.file('ppt/charts/' + chartTarget).async('string'), /<c:v>5.25<\/c:v>/);
  } finally {
    studio.close();
  }
});

test('reject unsupported XML declarations before parsing Office data', async () => {
  const zip = await JSZip.loadAsync(await sample());
  const key = 'ppt/presentation.xml';
  const body = (await zip.file(key).async('string')).replace(/<\?xml[^?]+\?>/u, '');
  zip.file(key, '<?xml version="1.0"?><!DOCTYPE presentation>' + body);
  const input = await zip.generateAsync({ type: 'nodebuffer' });
  await assert.rejects(readPptxDeck(input), { code: 'ZIP_INVALID' });
});

test('reverse-import PPTX preserves transitions (including Morph), entrance/click animations, and speaker notes', async () => {
  const exporter = new Studio(':memory:');
  const importer = new Studio(':memory:');
  try {
    const start = exporter.execute({ operation: 'createDeck', title: 'Motion Round-Trip', requestId: 'mrt-create' });
    const s1 = start.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000092';
    const deck = exporter.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: 1,
      requestId: 'mrt-seed',
      commands: [
        { operation: 'updateText', slideId: s1, title: 'Less Is More', body: 'Keep what matters.' },
        { operation: 'updateNotes', slideId: s1, notes: 'Slide 1 speaker script.' },
        { operation: 'setTransition', slideId: s1, transition: { type: 'push', direction: 'left', easing: 'ease-out', durationMs: 420 } },
        {
          operation: 'updateMotion',
          slideId: s1,
          motion: {
            stages: [{ id: 'enter', trigger: 'onEnter' }, { id: 'click', trigger: 'onClick' }],
            tracks: [
              { id: 't1', targetId: 'title', stageId: 'enter', property: 'opacity', trigger: 'onEnter', durationMs: 360, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
              { id: 't2', targetId: 'body', stageId: 'click', property: 'opacity', trigger: 'onClick', durationMs: 400, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
            ],
          },
        },
        { operation: 'addSlide', slideId: s2, afterId: s1 },
        { operation: 'updateText', slideId: s2, title: 'Morph Target', body: 'Smooth continuation.' },
        { operation: 'updateNotes', slideId: s2, notes: 'Slide 2 speaker script.' },
      ],
    });
    const exported = await exporter.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx', includeNotes: true });
    const zip = await JSZip.loadAsync(exported.bytes);
    const slide2Xml = await zip.file('ppt/slides/slide2.xml').async('string');
    zip.file('ppt/slides/slide2.xml', slide2Xml.replace('</p:sld>', '<p:transition spd="slow" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="2000"><p159:morph xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" option="byObject"/></p:transition></p:sld>'));
    const patchedBytes = await zip.generateAsync({ type: 'nodebuffer' });

    const { deck: imported, report } = await importer.importPptx(patchedBytes);
    assert.equal(imported.slides.length, 2);
    assert.equal(imported.slides[0].transition?.type, 'push');
    assert.equal(imported.slides[0].transition?.direction, 'left');
    assert.equal(imported.slides[0].motion?.stages.length, 2);
    assert.deepEqual(imported.slides[0].motion?.stages.map((s) => s.trigger), ['onEnter', 'onClick']);
    assert.ok(imported.slides[0].motion?.tracks.some((t) => t.targetId === 'title' && t.trigger === 'onEnter'));
    assert.ok(imported.slides[0].motion?.tracks.some((t) => t.targetId === 'body' && t.trigger === 'onClick'));
    assert.match(imported.slides[0].notes, /Slide 1 speaker script/);
    assert.equal(imported.slides[1].transition?.type, 'morph');
    assert.equal(imported.slides[1].transition?.durationMs, 2000);
    assert.match(imported.slides[1].notes, /Slide 2 speaker script/);
    assert.ok(report.transitions >= 2);
    assert.ok(report.animatedSlides >= 1);
    assert.match(importer.slideSvg(imported.id, imported.slides[0].id, { timeMs: 0, reduced: false }), /opacity="0"/);
  } finally {
    exporter.close();
    importer.close();
  }
});
