import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { test } from 'node:test';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { Studio } from '../../packages/service/dist/index.js';

test('editable PPTX, ordered PDF, SVG, PNG and offline HTML from an immutable revision', { timeout: 45_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const base = studio.execute({ operation: 'createDeck', title: 'Export specimen', requestId: 'create' });
    const first = base.slides[0].id;
    const second = '00000000-0000-4000-8000-000000000002';
    const hidden = '00000000-0000-4000-8000-000000000003';
    const setIds = ['00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102'];
    const deck = studio.execute({
      operation: 'batch_commands', deckId: base.id, expectedRevision: 1, requestId: 'sample',
      commands: [
        { operation: 'updateText', slideId: first, title: 'Đo lường thực địa', body: 'Hai địa điểm quan sát.' },
        { operation: 'updateDataset', slideId: first, rows: [{ label: 'Hà Nội', value: 12 }, { label: 'Huế', value: -7.5 }] },
        { operation: 'updateNotes', slideId: first, notes: 'Private speaker cue for this test.' },
        { operation: 'setTransition', slideId: first, transition: { type: 'push', direction: 'left', easing: 'linear', durationMs: 400 } },
        { operation: 'updateMotion', slideId: first, motion: {
          stages: [{ id: 'build', trigger: 'onClick' }],
          tracks: [{ id: 'title', targetId: 'title', stageId: 'build', property: 'opacity', trigger: 'onClick', durationMs: 400,
            delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
        } },
        { operation: 'addSlide', slideId: second, afterId: first },
        { operation: 'updateText', slideId: second, title: 'Conclusions', body: 'Schedule another review.' },
        { operation: 'switchTemplate', slideId: second, template: { id: 'vennDiagram' } },
        { operation: 'updateSmartItems', slideId: second, items: [
          { id: setIds[0], title: 'Engineering reviewers', body: 'Confirm the recovered geometry.' },
          { id: setIds[1], title: 'Academic reviewers', body: 'Confirm the published evidence.' },
        ] },
        { operation: 'updateVisualData', slideId: second, visualData: {
          venn: { intersections: [{ setIds, label: 'Both verify the review record' }] },
        } },
        { operation: 'addSlide', slideId: hidden, afterId: second },
        { operation: 'updateText', slideId: hidden, title: 'Hidden slides stay private', body: '' },
        { operation: 'setSlideHidden', slideId: hidden, hidden: true },
      ],
    });
    const root = 'artifacts/export-slice';
    await mkdir(root, { recursive: true });
    const options = { deckId: deck.id, expectedRevision: deck.revision, locale: 'vi-VN' };
    const write = async (name, output) => {
      await writeFile(`${root}/${name}.${output.extension}`, output.bytes);
      await writeFile(`${root}/${name}-fidelity.json`, JSON.stringify(output.fidelity, null, 2));
    };
    await assert.rejects(studio.exportDeck({ ...options, format: 'svg', slideIds: [hidden] }), { code: 'invalid' });
    await assert.rejects(studio.exportDeck({ ...options, format: 'svg', slideIds: [first, first] }), { code: 'invalid' });
    const svg = await studio.exportDeck({ ...options, format: 'svg', slideIds: [first] });
    assert.match(Buffer.from(svg.bytes).toString('utf8'), /width="1920" height="1080"/);
    assert.match(Buffer.from(svg.bytes).toString('utf8'), /Đo lường thực địa/);
    assert.doesNotMatch(Buffer.from(svg.bytes).toString('utf8'), /Private speaker cue/);
    await write('field-figure', svg);

    const png = await studio.exportDeck({ ...options, format: 'png', slideIds: [first] });
    const pngBytes = Buffer.from(png.bytes);
    assert.equal(pngBytes.readUInt32BE(16), 1920);
    assert.equal(pngBytes.readUInt32BE(20), 1080);
    assert.ok(pngBytes.length > 8_000);
    await write('field-image', png);

    const pdf = await studio.exportDeck({ ...options, format: 'pdf' });
    const paper = await PDFDocument.load(pdf.bytes);
    assert.equal(paper.getPageCount(), 2);
    assert.ok(Math.abs(paper.getPage(0).getWidth() / paper.getPage(0).getHeight() - 16 / 9) < 0.002);
    await write('field-handout', pdf);

    const pptx = await studio.exportDeck({ ...options, format: 'pptx', includeNotes: true });
    const bundle = await JSZip.loadAsync(pptx.bytes);
    const slide = await bundle.file('ppt/slides/slide1.xml').async('string');
    assert.match(slide, /<a:t>Đo lường thực địa<\/a:t>/);
    assert.match(slide, /<p:sp[ >]/);
    assert.match(slide, /<p:graphicFrame[ >]/);
    assert.match(slide, /<p:transition spd="med" advClick="1"><p:push dir="l"\/><\/p:transition>/);
    assert.match(slide, /<p:timing>/);
    assert.match(slide, /<p:spTgt spid="/);
    assert.equal(bundle.file('ppt/slides/slide3.xml'), null);
    const venn = await bundle.file('ppt/slides/slide2.xml').async('string');
    assert.match(venn, /<a:t>Engineering reviewers<\/a:t>|<a:t>A Engineering reviewers<\/a:t>/);
    assert.match(venn, /Both verify the review record/);
    assert.equal([...venn.matchAll(/prst="ellipse"/g)].length, 4);
    assert.match(venn, /<a:alpha val="15000"\s*\/>/);
    assert.doesNotMatch(venn, /val="NONE"/);
    const notes = await bundle.file('ppt/notesSlides/notesSlide1.xml').async('string');
    assert.match(notes, /Private speaker cue/);
    const chart = await bundle.file('ppt/charts/chart1.xml').async('string');
    assert.match(chart, /<c:barChart>/);
    assert.match(chart, /formatCode="General"/);
    assert.match(chart, /<c:tickLblPos val="low"/);
    assert.match(chart, /<c:v>-7.5<\/c:v>/);
    const embedded = Object.keys(bundle.files).find((name) => name.startsWith('ppt/embeddings/') && name.endsWith('.xlsx'));
    assert.ok(embedded);
    const workbook = await JSZip.loadAsync(await bundle.file(embedded).async('uint8array'));
    assert.match(await workbook.file('xl/worksheets/sheet1.xml').async('string'), /<v>-7.5<\/v>/);
    assert.ok(pptx.fidelity.diagnostics.includes('PPTX_TRACKS_STATIC'));
    await write('field-editable', pptx);

    const html = await studio.exportDeck({ ...options, format: 'html' });
    assert.equal(html.extension, 'html');
    assert.deepEqual(html.fidelity.slides.map(({ frames }) => frames), [2, 1]);
    const markup = Buffer.from(html.bytes).toString('utf8');
    assert.doesNotMatch(markup, /Private speaker cue|https?:\/\//);
    assert.match(markup, /lang="vi-VN"/);
    await write('field-offline', html);
  } finally {
    studio.close();
  }
});

test('typed waterfall exports cumulative geometry as editable PowerPoint objects', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Waterfall export', requestId: 'waterfall-start' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({ operation: 'batch_commands', deckId: start.id, expectedRevision: 1, requestId: 'waterfall-edit',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'chart_waterfall' } },
        { operation: 'updateDataset', slideId, rows: [{ label: 'Legacy row', value: 900 }] },
        { operation: 'updateVisualData', slideId, visualData: { waterfall: [
          { kind: 'opening', label: 'Opening', value: 100 },
          { kind: 'change', label: 'Gain', value: 20 },
          { kind: 'subtotal', label: 'Interim' },
          { kind: 'change', label: 'Loss', value: -10 },
          { kind: 'total', label: 'Close' },
        ] } },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const archive = await JSZip.loadAsync(output.bytes);
    const xml = await archive.file('ppt/slides/slide1.xml').async('string');
    assert.match(xml, /<a:t>Interim<\/a:t>/);
    assert.match(xml, /<a:t>120<\/a:t>/);
    assert.match(xml, /<a:t>Close<\/a:t>/);
    assert.match(xml, /<a:t>110<\/a:t>/);
    assert.match(xml, /<a:noFill\s*\/>/);
    assert.doesNotMatch(xml, /Legacy row|<p:graphicFrame/);
    assert.ok(output.fidelity.diagnostics.includes('PPTX_WATERFALL_EDITABLE_SHAPES'));
  } finally {
    studio.close();
  }
});
