import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { test } from 'node:test';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { chromium } from 'playwright';
import { buildLayeredFlowTimeline, buildTransitionPreset } from '../../packages/motion/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

test('PPTX encodes a click-triggered native exit fade and hides its editable title at the end', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Exit fade specimen', requestId: 'exit-create' });
    const slideId = start.slides[0].id;
    const next = '00000000-0000-4000-8000-000000000012';
    const deck = studio.execute({ operation: 'batch_commands', deckId: start.id, expectedRevision: 1, requestId: 'exit-seed', commands: [
      { operation: 'updateText', slideId, title: 'Điểm cần ghi nhớ', body: 'Chi tiết vẫn hiển thị.' },
      { operation: 'updateMotion', slideId, motion: {
        stages: [{ id: 'exit', trigger: 'onClick' }],
        tracks: [{ id: 'title-exit', targetId: 'title', stageId: 'exit', property: 'opacity', trigger: 'onClick',
          durationMs: 400, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0 }] }],
      } },
      { operation: 'addSlide', slideId: next, afterId: slideId },
      { operation: 'updateText', slideId: next, title: 'Kết luận', body: 'Tiếp tục thảo luận.' },
      { operation: 'setTransition', slideId: next, transition: { type: 'fade', easing: 'linear', durationMs: 500 } },
    ] });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(output.bytes);
    const slide = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slide, /presetClass="exit"[^>]*nodeType="clickEffect"/u);
    assert.match(slide, /<p:animEffect transition="out" filter="fade">[\s\S]*?dur="400"[\s\S]*?<\/p:animEffect><p:set>[\s\S]*?delay="399"[\s\S]*?<p:strVal val="hidden"/u);
    const target = [...slide.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/gu)]
      .find(([xml]) => xml.includes('<a:t>Điểm cần ghi nhớ</a:t>'))?.[0].match(/<p:cNvPr id="(\d+)"/u)?.[1];
    assert.ok(target);
    assert.deepEqual([...new Set([...slide.matchAll(/<p:spTgt spid="(\d+)"\/>/gu)].map(([, id]) => id))], [target]);
    assert.ok(output.fidelity.diagnostics.includes('PPTX_NATIVE_FADE'));
    assert.ok(!output.fidelity.diagnostics.includes('PPTX_TRACKS_STATIC'));
    const root = 'artifacts/export-slice';
    await mkdir(root, { recursive: true });
    await writeFile(`${root}/fade-out.pptx`, output.bytes);
    await writeFile(`${root}/fade-out-fidelity.json`, JSON.stringify(output.fidelity, null, 2));
  } finally {
    studio.close();
  }
});

test('editable PPTX, ordered PDF, SVG, PNG and offline HTML from an immutable revision', { timeout: 45_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const base = studio.execute({ operation: 'createDeck', title: 'Export specimen', requestId: 'create' });
    const first = base.slides[0].id;
    const second = '00000000-0000-4000-8000-000000000002';
    const hidden = '00000000-0000-4000-8000-000000000003';
    const setIds = ['00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102'];
    const imageId = '00000000-0000-4000-8000-000000000103';
    const asset = studio.importLocalAsset(Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=', 'base64'));
    const deck = studio.execute({
      operation: 'batch_commands', deckId: base.id, expectedRevision: 1, requestId: 'sample',
      commands: [
        { operation: 'updateText', slideId: first, title: 'Đo lường thực địa', body: 'Hai địa điểm quan sát.' },
        { operation: 'updateDataset', slideId: first, rows: [{ label: 'Hà Nội', value: 12 }, { label: 'Huế', value: -7.5 }] },
        { operation: 'updateNotes', slideId: first, notes: 'Private speaker cue for this test.' },
        { operation: 'insertElement', slideId: first, element: {
          id: imageId, shape: 'image', assetSha256: asset.sha256, fill: '#FFFFFF',
          geometry: { x: 80, y: 760, width: 400, height: 200 },
          alt: 'Mẫu ảnh <kiểm tra>', crop: { x: 0.375, y: 0.25, width: 0.4, height: 0.5 },
        } },
        { operation: 'setTransition', slideId: first, transition: { type: 'push', direction: 'left', easing: 'linear', durationMs: 400 } },
        { operation: 'updateMotion', slideId: first, motion: {
          stages: [{ id: 'build', trigger: 'onClick' }],
          tracks: [{ id: 'title', targetId: 'title', stageId: 'build', property: 'opacity', trigger: 'onClick', durationMs: 400,
            delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
        } },
        { operation: 'addSlide', slideId: second, afterId: first },
        { operation: 'setTransition', slideId: second, transition: { type: 'fade', easing: 'linear', durationMs: 500 } },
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
    assert.match(Buffer.from(svg.bytes).toString('utf8'), /aria-label="Mẫu ảnh &lt;kiểm tra&gt;"/u);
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
    assert.match(slide, /<p:cNvPr\b[^>]*descr="Mẫu ảnh &lt;kiểm tra&gt;"/u);
    assert.match(slide, /<a:srcRect l="25000" r="0" t="25000" b="25000"\/>/u);
    assert.match(slide, /<a:t>Đo lường thực địa<\/a:t>/);
    assert.match(slide, /<p:sp[ >]/);
    assert.match(slide, /<p:graphicFrame[ >]/);
    assert.match(slide, /<p:transition spd="med" advClick="1"><p:push dir="l"\/><\/p:transition>/);
    assert.match(slide, /<p:timing>/);
    assert.match(slide, /<p:animEffect transition="in" filter="fade"/);
    assert.match(slide, /dur="400"/);
    const titleObject = [...slide.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/gu)]
      .find(([xml]) => xml.includes('<a:t>Đo lường thực địa</a:t>'))?.[0];
    const titleSpid = titleObject?.match(/<p:cNvPr id="(\d+)"/u)?.[1];
    assert.ok(titleSpid);
    const animationTargets = [...slide.matchAll(/<p:spTgt spid="(\d+)"\/>/gu)].map(([, id]) => id);
    assert.deepEqual([...new Set(animationTargets)], [titleSpid]);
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
    assert.ok(pptx.fidelity.diagnostics.includes('PPTX_NATIVE_FADE'));
    assert.ok(!pptx.fidelity.diagnostics.includes('PPTX_TRACKS_STATIC'));
    assert.deepEqual(pptx.fidelity.tracks, [
      {
        slideId: first,
        stageId: 'build',
        trackId: 'title',
        targetId: 'title',
        presetId: 'custom',
        property: 'opacity',
        status: 'native',
      },
    ]);
    await write('field-editable', pptx);

    const html = await studio.exportDeck({ ...options, format: 'html' });
    assert.equal(html.extension, 'html');
    assert.deepEqual(html.fidelity.slides.map(({ frames }) => frames), [2, 1]);
    assert.ok(html.fidelity.diagnostics.includes('HTML_SAMPLED_TRANSITIONS'));
    assert.ok(!html.fidelity.diagnostics.includes('HTML_SAMPLED_STAGE_PLAYBACK'));
    assert.deepEqual(html.fidelity.tracks, [
      {
        slideId: first,
        stageId: 'build',
        trackId: 'title',
        targetId: 'title',
        presetId: 'custom',
        property: 'opacity',
        status: 'native',
      },
    ]);
    const markup = Buffer.from(html.bytes).toString('utf8');
    assert.doesNotMatch(markup, /Private speaker cue|https?:\/\//);
    assert.match(markup, /lang="vi-VN"/);
    const svgMatch = markup.match(/waapiSvgs=\["([^"]+)"/);
    assert.ok(svgMatch, 'Expected base64 WAAPI inline SVG');
    assert.match(Buffer.from(svgMatch[1], 'base64').toString('utf8'), /data-sf-target="title"/);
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

test('dense flowchart feedback exports as native dashed lines with editable labels', async () => {
  const studio = new Studio(':memory:');
  try {
    const deck = studio.execute({ operation: 'createDeck', title: 'Luồng phản hồi', locale: 'vi-VN', requestId: 'feedback-deck' });
    const slideId = deck.slides[0].id;
    const nodes = Array.from({ length: 8 }, (_, index) => ({ id: `n${index}`, label: `Bước ${index + 1}` }));
    const edges = nodes.slice(1).map((_, index) => ({ from: `n${index}`, to: `n${index + 1}` }));
    edges.push(...[[4, 0], [5, 1], [6, 1], [7, 2]].map(([from, to], index) => ({
      from: `n${from}`, to: `n${to}`, label: `Kiểm lại ${index + 1}`,
    })));
    const edited = studio.execute({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: 'feedback-diagram',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'flow_chart' } },
        { operation: 'updateText', slideId, title: 'Các vòng kiểm tra', body: 'Bốn đường phản hồi qua tám bước.' },
        { operation: 'updateVisualData', slideId, visualData: { diagram: { nodes, edges } } },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: edited.revision, format: 'pptx' });
    const archive = await JSZip.loadAsync(output.bytes);
    const xml = await archive.file('ppt/slides/slide1.xml').async('string');
    assert.equal([...xml.matchAll(/<a:prstDash val="dash"\/>/gu)].length, 20);
    for (let index = 1; index <= 4; index++) assert.ok(xml.includes(`Kiểm lại ${index}`));
    await mkdir('artifacts/export-slice/feedback-flow', { recursive: true });
    await writeFile('artifacts/export-slice/feedback-flow/feedback.pptx', output.bytes);
    await writeFile('artifacts/export-slice/feedback-flow/feedback.svg', studio.revisionSvg(edited, slideId));
  } finally {
    studio.close();
  }
});

test('line and area trends export native workbooks while authored trend annotations retain shape fidelity', async () => {
  const studio = new Studio(':memory:');
  try {
    const source = studio.execute({ operation: 'createDeck', title: 'Xu hướng khảo sát', locale: 'vi-VN', requestId: 'trend-fixture' });
    const line = source.slides[0].id;
    const area = '00000000-0000-4000-8000-000000000201';
    const annotated = '00000000-0000-4000-8000-000000000202';
    const gapArea = '00000000-0000-4000-8000-000000000203';
    const dense = '00000000-0000-4000-8000-000000000204';
    const trend = { categories: ['T1', 'T2', 'T3', 'T4'], series: [
      { name: 'Đợt 1', color: '#6852CE', values: [0, null, 12.5, -4.25] }, { name: 'Đợt 2', values: [2, 8, 10, 0] },
    ] };
    const deck = studio.execute({
      operation: 'batch_commands', deckId: source.id, expectedRevision: source.revision, requestId: 'trend-data',
      commands: [
        { operation: 'switchTemplate', slideId: line, template: { id: 'chart_line' } },
        { operation: 'updateText', slideId: line, title: 'Xu hướng có quan sát thiếu', body: '' },
        { operation: 'updateVisualData', slideId: line, visualData: trend },
        { operation: 'addSlide', afterId: line, slideId: area, template: { id: 'chart_area' } },
        { operation: 'updateText', slideId: area, title: 'Biểu đồ vùng có đủ dữ liệu', body: '' },
        { operation: 'updateDataset', slideId: area, rows: [{ label: 'T1', value: 0 }, { label: 'T2', value: 10 }, { label: 'T3', value: 12.5 }] },
        { operation: 'addSlide', afterId: area, slideId: annotated, template: { id: 'chart_line' } },
        { operation: 'updateVisualData', slideId: annotated, visualData: trend },
        { operation: 'updateChartStyle', slideId: annotated, style: { referenceLine: { label: 'Ngưỡng', value: 10 } } },
        { operation: 'addSlide', afterId: annotated, slideId: gapArea, template: { id: 'chart_area' } },
        { operation: 'updateVisualData', slideId: gapArea, visualData: trend },
        { operation: 'addSlide', afterId: gapArea, slideId: dense, template: { id: 'chart_line' } },
        { operation: 'updateText', slideId: dense, title: 'Mười hai chuỗi theo dõi', body: '' },
        { operation: 'updateVisualData', slideId: dense, visualData: {
          categories: trend.categories,
          series: Array.from({ length: 12 }, (_, index) => ({
            name: `Đợt ${index + 1}`, values: [5 + index * 3, 6 + index * 3, 8 + index * 3, 7 + index * 3],
          })),
        } },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const archive = await JSZip.loadAsync(output.bytes);
    const slide = async (number) => archive.file(`ppt/slides/slide${number}.xml`).async('string');
    const chartAndSheet = async (number) => {
      const rels = await archive.file(`ppt/slides/_rels/slide${number}.xml.rels`).async('string');
      const name = /\/charts\/(chart\d+\.xml)/u.exec(rels)?.[1];
      assert.ok(name, 'Expected a native chart relationship');
      const chart = await archive.file(`ppt/charts/${name}`).async('string');
      const chartRels = await archive.file(`ppt/charts/_rels/${name}.rels`).async('string');
      const book = /\/embeddings\/([\w.-]+\.xlsx)/u.exec(chartRels)?.[1];
      const xlsx = await JSZip.loadAsync(await archive.file(`ppt/embeddings/${book}`).async('uint8array'));
      return { chart, sheet: await xlsx.file('xl/worksheets/sheet1.xml').async('string') };
    };
    const nativeLine = await chartAndSheet(1);
    assert.match(nativeLine.chart, /<c:lineChart>/u);
    assert.match(nativeLine.chart, /<c:dispBlanksAs val="gap"\/>/u);
    assert.match(nativeLine.chart, /val="6852CE"/u);
    assert.match(nativeLine.chart, /val="155B98"/u);
    assert.match(nativeLine.sheet, /<c r="B2"><v>0<\/v><\/c>/u);
    assert.match(nativeLine.sheet, /<c r="B3"><v><\/v><\/c>/u);
    assert.match(nativeLine.sheet, /<c r="C5"><v>0<\/v><\/c>/u);
    assert.match(nativeLine.sheet, /<c r="B5"><v>-4\.25<\/v><\/c>/u);
    const nativeArea = await chartAndSheet(2);
    assert.match(nativeArea.chart, /<c:areaChart>/u);
    assert.match(nativeArea.chart, /Giá trị/u);
    assert.match(nativeArea.sheet, /<c r="B2"><v>0<\/v><\/c>/u);
    assert.match(await slide(3), /Ngưỡng/u);
    assert.doesNotMatch(await slide(3), /<c:chart\b/u);
    assert.doesNotMatch(await slide(4), /<c:chart\b/u);
    const nativeDense = await chartAndSheet(5);
    const seriesColors = [...nativeDense.chart.matchAll(/<c:ser>([\s\S]*?)<\/c:ser>/gu)]
      .map(([, xml]) => /<a:srgbClr val="([0-9A-F]{6})"/u.exec(xml)?.[1]);
    assert.equal(seriesColors.length, 12);
    assert.ok(seriesColors.every(Boolean));
    assert.equal(new Set(seriesColors).size, 12);
    const dashes = [...nativeDense.chart.matchAll(/<a:custDash>(.*?)<\/a:custDash>/gu)].map(([, dash]) => dash);
    assert.equal(dashes.length, 11);
    assert.equal(new Set(dashes).size, 11);
    assert.equal(dashes[0], '<a:ds d="550000" sp="175000"/>');
    assert.doesNotMatch(nativeLine.chart, /<a:custDash>/u);
    assert.ok(output.fidelity.diagnostics.includes('PPTX_TREND_CHART_AS_SHAPES'));
    await mkdir('artifacts/export-slice/trends', { recursive: true });
    await writeFile('artifacts/export-slice/trends/trends.pptx', output.bytes);
  } finally {
    studio.close();
  }
});

test('pyramid trapezoids and toothed/puzzle/cycle diagrams and chart_area export cleanly to PPTX SVG without clipping or opacity loss', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Diagram PPTX fidelity', requestId: 'diag-pptx-1' });
    const s1 = start.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000202';
    const s3 = '00000000-0000-4000-8000-000000000203';
    const s4 = '00000000-0000-4000-8000-000000000204';
    const s5 = '00000000-0000-4000-8000-000000000205';
    const items = [
      { id: '00000000-0000-4000-8000-000000000301', title: 'Scope', body: 'Define boundaries.' },
      { id: '00000000-0000-4000-8000-000000000302', title: 'Measure', body: 'Collect baseline.' },
      { id: '00000000-0000-4000-8000-000000000303', title: 'Verify', body: 'Check outputs.' },
    ];
    const deck = studio.execute({
      operation: 'batch_commands', deckId: start.id, expectedRevision: start.revision, requestId: 'diag-pptx-2',
      commands: [
        { operation: 'switchTemplate', slideId: s1, template: { id: 'pyramid' } },
        { operation: 'updateSlide', slideId: s1, title: 'Evidence Pyramid' },
        { operation: 'updateSmartItems', slideId: s1, items },
        { operation: 'addSlide', slideId: s2, afterId: s1, template: { id: 'gears' } },
        { operation: 'updateSlide', slideId: s2, title: 'Meshing Gears' },
        { operation: 'updateSmartItems', slideId: s2, items },
        { operation: 'addSlide', slideId: s3, afterId: s2, template: { id: 'puzzle' } },
        { operation: 'updateSlide', slideId: s3, title: 'Interlocking Puzzle' },
        { operation: 'updateSmartItems', slideId: s3, items },
        { operation: 'addSlide', slideId: s4, afterId: s3, template: { id: 'cycle_diagram' } },
        { operation: 'updateSlide', slideId: s4, title: 'Feedback Cycle' },
        { operation: 'updateSmartItems', slideId: s4, items },
        { operation: 'addSlide', slideId: s5, afterId: s4, template: { id: 'chart_area' } },
        { operation: 'updateSlide', slideId: s5, title: 'Quarterly Adoption' },
        {
          operation: 'updateVisualData',
          slideId: s5,
          visualData: {
            categories: ['Q1', 'Q2', 'Q3', 'Q4'],
            series: [{ name: 'Adoption', values: [24, 38, 52, 68] }],
          },
        },
        { operation: 'updateChartStyle', slideId: s5, style: { showEndLabels: true } },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const bundle = await JSZip.loadAsync(output.bytes);
    const pyramidXml = await bundle.file('ppt/slides/slide1.xml').async('string');
    assert.match(pyramidXml, /<a:t>1\. Scope<\/a:t>/);
    assert.doesNotMatch(pyramidXml, /prst="diamond"/, 'Pyramid trapezoids must not export as diamonds');
    const gearsXml = await bundle.file('ppt/slides/slide2.xml').async('string');
    const puzzleXml = await bundle.file('ppt/slides/slide3.xml').async('string');
    const cycleXml = await bundle.file('ppt/slides/slide4.xml').async('string');
    assert.match(gearsXml, /<a:t>Scope<\/a:t>/);
    assert.match(puzzleXml, /<a:t>Measure<\/a:t>/);
    assert.match(cycleXml, /prst="triangle"/);
    assert.match(cycleXml, /rot="\d+"/);

    // Every embedded SVG media referenced by slide4 (cycle_diagram arcs) must include elliptical extrema
    const cycleRels = await bundle.file('ppt/slides/_rels/slide4.xml.rels').async('string');
    const cycleMedia = [...cycleRels.matchAll(/Target="\.\.\/media\/(image-[^"]+\.svg)"/gu)].map((m) => m[1]);
    assert.ok(cycleMedia.length >= 3);
    for (const file of cycleMedia) {
      const svg = await bundle.file(`ppt/media/${file}`).async('string');
      if (!svg.includes('<path d="M ')) continue;
      const [, , , vbW, vbH] = svg.match(/viewBox="([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+)"/) ?? [];
      assert.ok(Number(vbW) >= 40 && Number(vbH) >= 35, `Cycle arc SVG ${file} viewBox too narrow/flat (likely clipped extrema): ${vbW}x${vbH}`);
    }

    // Embedded vector marks for chart_area must preserve translucent area opacity="0.22"
    const areaRels = await bundle.file('ppt/slides/_rels/slide5.xml.rels').async('string');
    const areaMedia = [...areaRels.matchAll(/Target="\.\.\/media\/(image-[^"]+\.svg)"/gu)].map((m) => m[1]);
    const areaSvgs = await Promise.all(areaMedia.map((f) => bundle.file(`ppt/media/${f}`).async('string')));
    assert.ok(areaSvgs.some((s) => /opacity="0\.22"/.test(s)), 'Expected translucent opacity="0.22" on exported chart_area polygon');
  } finally {
    studio.close();
  }
});

test('PPTX icons embed valid PNG primary blips for Google Slides alongside asvg:svgBlip vector extensions', { timeout: 30_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Google Slides Icon Compatibility', requestId: 'gs-icon-1' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: 1,
      requestId: 'gs-icon-2',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId, layout: 'before-after' },
        { operation: 'updateText', slideId, title: 'Keep what matters', body: '' },
        {
          operation: 'updateSmartItems',
          slideId,
          items: [
            { id: '00000000-0000-4000-8000-000000000511', badge: 'BEFORE', icon: 'file-text', title: 'Dense prose', body: 'Hard to scan.' },
            { id: '00000000-0000-4000-8000-000000000512', badge: 'AFTER', icon: 'lightbulb', title: 'Clear idea', body: 'Easy to recall.' },
          ],
        },
      ],
    });
    const out = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(out.bytes);
    const contentTypes = await zip.file('[Content_Types].xml').async('string');
    assert.match(contentTypes, /Extension="png"[^>]*ContentType="image\/png"/);
    assert.match(contentTypes, /Extension="svg"[^>]*ContentType="image\/svg\+xml"/);

    const rels = await zip.file('ppt/slides/_rels/slide1.xml.rels').async('string');
    const relTargets = new Map([...rels.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/gu)].map(([, id, target]) => [id, target]));
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');

    const primaryEmbeds = [...slideXml.matchAll(/<a:blip\b[^>]*r:embed="([^"]+)"/gu)].map(([, id]) => id);
    assert.ok(primaryEmbeds.length >= 2, 'Expected icon primary blips on slide1');
    for (const rid of primaryEmbeds) {
      const target = relTargets.get(rid);
      assert.ok(target && target.endsWith('.png'), `Primary blip ${rid} must point to .png for Google Slides, got ${target}`);
      const pngBytes = await zip.file(`ppt/media/${target.replace('../media/', '')}`).async('nodebuffer');
      assert.equal(pngBytes.subarray(0, 4).toString('hex'), '89504e47', 'Embedded primary icon must be a valid PNG');
    }

    const svgEmbeds = [...slideXml.matchAll(/<asvg:svgBlip\b[^>]*r:embed="([^"]+)"/gu)].map(([, id]) => id);
    assert.ok(svgEmbeds.length >= 2, 'Expected asvg:svgBlip vector extensions on icon blips');
    for (const rid of svgEmbeds) {
      const target = relTargets.get(rid);
      assert.ok(target && target.endsWith('.svg'), `svgBlip ${rid} must point to .svg, got ${target}`);
    }
  } finally {
    studio.close();
  }
});

test('Slice E: PPTX exporter rasterizes arch and hexagon image masks into PNGs', { timeout: 30_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const base = studio.execute({ operation: 'createDeck', title: 'Masked Image Specimen', requestId: 'mask-create' });
    const slideId = base.slides[0].id;
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=',
      'base64',
    );
    const asset = studio.importLocalAsset(png1x1);
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: base.id,
      expectedRevision: 1,
      requestId: 'mask-seed',
      commands: [
        { operation: 'updateText', slideId, title: 'Ảnh đã cắt theo khuôn hình', body: 'Kiểm thử mặt nạ arch khi xuất PPTX.' },
        { operation: 'switchTemplate', slideId, template: { id: 'image' } },
        {
          operation: 'updateVisualData',
          slideId,
          visualData: {
            mediaMeta: { assetSha256: asset.sha256, mask: 'arch', fit: 'cover' },
          },
        },
      ],
    });
    const pptx = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(pptx.bytes);
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    const rels = await zip.file('ppt/slides/_rels/slide1.xml.rels').async('string');
    const pngMedia = [...rels.matchAll(/Target="\.\.\/media\/(image-[^"]+\.png)"/gu)].map((m) => m[1]);
    assert.ok(pngMedia.length >= 1, 'Expected rasterized arch-masked PNG in PPTX media');
    const pngBytes = await zip.file(`ppt/media/${pngMedia[0]}`).async('nodebuffer');
    assert.equal(pngBytes.subarray(0, 4).toString('hex'), '89504e47');
    assert.ok(pngBytes.readUInt32BE(16) >= 100 && pngBytes.readUInt32BE(20) >= 100, 'Masked PNG should render at full shape dimensions');
    assert.match(slideXml, /<p:pic>/);
  } finally {
    studio.close();
  }
});

test('Gói 3: PPTX exports native p159:morph, !!sharedKey, animMotion signal packets, wipe edges/bars, animScale, and HTML playback', { timeout: 30_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Cinema Motion Specimen', requestId: 'cin-1' });
    const s1 = start.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000088';
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: 1,
      requestId: 'cin-2',
      commands: [
        { operation: 'updateText', slideId: s1, title: 'Edge Grid Flows', body: 'Hub coordinates solar and EV fleet.' },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'hub_and_spoke' } },
        {
          operation: 'updateVisualData',
          slideId: s1,
          visualData: {
            diagram: {
              nodes: [
                { id: 'hub', label: 'Core', icon: 'cpu', role: 'hub' },
                { id: 'pv', label: 'Solar PV', icon: 'sun', role: 'spoke' },
                { id: 'ev', label: 'EV Chargers', icon: 'zap', role: 'spoke' },
              ],
              edges: [
                { from: 'hub', to: 'pv', label: 'Telemetry' },
                { from: 'hub', to: 'ev', label: 'Dispatch' },
              ],
            },
          },
        },
        {
          operation: 'updateMotion',
          slideId: s1,
          motion: buildLayeredFlowTimeline({
            nodes: [
              { targetId: 'diagram:container', role: 'container' },
              { targetId: 'diagram:node:hub', role: 'hub' },
              { targetId: 'diagram:node:pv', role: 'spoke' },
              { targetId: 'diagram:node:ev', role: 'spoke' },
            ],
            edges: [
              { targetId: 'diagram:edge:hub_pv', packetTargetId: 'diagram:packet:hub_pv', pathPoints: [{ x: 0, y: 0 }, { x: -240, y: 0 }] },
              { targetId: 'diagram:edge:hub_ev', packetTargetId: 'diagram:packet:hub_ev', pathPoints: [{ x: 0, y: 0 }, { x: 240, y: 0 }] },
            ],
            packetRepeat: 3,
          }),
        },
        { operation: 'addSlide', slideId: s2, afterId: s1 },
        { operation: 'updateText', slideId: s2, title: 'Edge Grid Flows', body: 'Staggered chart telemetry bars.' },
        { operation: 'switchTemplate', slideId: s2, template: { id: 'chart_bar' } },
        { operation: 'updateDataset', slideId: s2, rows: [{ label: 'Solar PV', value: 92 }, { label: 'EV Fleet', value: 78 }] },
        {
          operation: 'setTransition',
          slideId: s2,
          transition: buildTransitionPreset('shared-element-morph', { durationMs: 900, sharedKeys: ['title'] }),
        },
        {
          operation: 'updateMotion',
          slideId: s2,
          motion: buildLayeredFlowTimeline({
            nodes: [
              { targetId: 'chart:bar:0', role: 'bar' },
              { targetId: 'chart:bar:1', role: 'bar' },
            ],
          }),
        },
      ],
    });

    const pptx = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    assert.ok(pptx.fidelity.diagnostics.includes('PPTX_NATIVE_MORPH'));
    assert.ok(!pptx.fidelity.diagnostics.includes('PPTX_ADVANCED_TRANSITION_OMITTED'));
    assert.ok(!pptx.fidelity.diagnostics.includes('PPTX_TRACKS_STATIC'));
    const zip = await JSZip.loadAsync(pptx.bytes);
    const xml1 = await zip.file('ppt/slides/slide1.xml').async('string');
    const xml2 = await zip.file('ppt/slides/slide2.xml').async('string');
    assert.match(xml1, /name="!!title"/);
    assert.match(xml1, /<p:animMotion path="M 0 0 L -0\.1250 0\.0000 E" pathEditMode="relative" origin="layout"/);
    assert.match(xml1, /repeatCount="3000"/);
    assert.match(xml1, /decel="80000"/);
    assert.match(xml1, /<p:animEffect transition="in" filter="wipe\(right\)"/);
    assert.match(xml1, /<p:animEffect transition="in" filter="wipe\(left\)"/);
    assert.match(xml1, /<p:animScale>/);
    assert.match(xml2, /<p159:morph option="byObject"\/>/);
    assert.match(xml2, /name="!!title"/);
    assert.match(xml2, /<p:animEffect transition="in" filter="wipe\(right\)"/);

    const html = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'html' });
    assert.equal(html.extension, 'html');
    assert.ok(!html.fidelity.diagnostics.includes('HTML_SAMPLED_STAGE_PLAYBACK'), 'HTML should play all cinema tracks with 60fps WAAPI');
    assert.ok(html.fidelity.tracks?.every((t) => t.status === 'native'));
    const htmlStr = Buffer.from(html.bytes).toString('utf8');
    assert.match(htmlStr, /"strokeDashoffset":0/);
    assert.match(htmlStr, /"clipPath":"inset\(0 0% 0 0\)"/);
    assert.ok(html.bytes.byteLength > 10_000);
  } finally {
    studio.close();
  }
});

test('explicit shared shapes use one moving object in presenter and offline HTML', { timeout: 20000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    const initial = studio.execute({ operation: 'createDeck', title: 'Continuity', requestId: 'continuity-create' });
    const first = initial.slides[0].id;
    const next = '00000000-0000-4000-8000-000000000019';
    const id = '00000000-0000-4000-8000-000000000020';
    const key = 'shape:' + id;
    const element = (x, width, height, fill) => ({ id, shape: 'rectangle', fill, geometry: { x, y: 380, width, height } });
    const deck = studio.execute({ operation: 'batch_commands', deckId: initial.id, expectedRevision: 1, requestId: 'continuity-edit', commands: [
      { operation: 'updateText', slideId: first, title: 'Overview', body: '' },
      { operation: 'insertElement', slideId: first, element: element(200, 220, 140, '#A83C08') },
      { operation: 'addSlide', slideId: next, afterId: first },
      { operation: 'updateText', slideId: next, title: 'Evidence', body: '' },
      { operation: 'insertElement', slideId: next, element: element(940, 300, 180, '#155B98') },
      { operation: 'setTransition', slideId: next, transition: { type: 'morph', durationMs: 600, easing: 'linear', sharedKeys: [key] } },
    ] });
    const session = studio.startPresentation({ deckId: deck.id, expectedRevision: deck.revision });
    studio.presentations.dispatch(session.sessionId, { action: 'next', expectedSeq: session.seq });
    const frame = studio.presentationSvg(session.audienceToken, true);
    assert.equal([...frame.matchAll(/data-sf-shared=/gu)].length, 1);
    assert.match(frame, /fill:#5f4c50/iu);
    const html = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'html' });
    assert.ok(html.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));
    assert.ok(!html.fidelity.diagnostics.includes('HTML_MORPH_CROSSFADE_FALLBACK'));
    const onlyCurrent = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'html', slideIds: [next] });
    assert.ok(!onlyCurrent.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));

    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 960, height: 604 }, offline: true });
      await page.setContent(Buffer.from(html.bytes).toString('utf8'));
      const sample = await page.evaluate(() => {
        globalThis.document.querySelector('#next').click();
        const mark = globalThis.document.querySelector('#shared-transition [data-sf-shared]');
        if (!mark) return;
        for (const animation of globalThis.document.getAnimations()) {
          animation.pause();
          animation.currentTime = 300;
        }
        const svg = mark.ownerSVGElement;
        return {
          left: mark.getBoundingClientRect().left,
          width: mark.getBoundingClientRect().width,
          fill: globalThis.getComputedStyle(mark.firstElementChild).fill,
          height: svg.getBoundingClientRect().height,
          top: mark.getBoundingClientRect().top,
        };
      });
      assert.equal(sample.height, 540);
      assert.ok(Math.abs(sample.left - 285) < 0.1);
      assert.ok(Math.abs(sample.top - 190) < 0.1);
      assert.ok(Math.abs(sample.width - 130) < 0.1);
      assert.equal(sample.fill, 'rgb(95, 76, 80)');
      const root = 'artifacts/cinematic-review';
      await mkdir(root, { recursive: true });
      await page.screenshot({ path: root + '/shared-offline-mid.png' });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => {
        globalThis.document.querySelector('#prev').click();
        globalThis.document.querySelector('#next').click();
      });
      assert.equal(await page.locator('#shared-transition [data-sf-shared]').count(), 0);
      assert.equal(await page.locator('output').textContent(), '2 / 2 · 0 / 0');
      await page.screenshot({ path: root + '/shared-offline-reduced.png' });
    } finally {
      await browser.close();
    }
  } finally {
    studio.close();
  }
});

test('textgrid_photos with imageMask="rounded" exports compact native OOXML roundRect without raster bloat', { timeout: 30_000 }, async () => {
  const studio = new Studio(':memory:');
  try {
    // Generate 3 distinct ~30-40KB PNGs via Chromium so the test exercises realistic multi-KB photo payloads.
    const browser = await chromium.launch();
    let photos;
    try {
      const page = await browser.newPage({ viewport: { width: 420, height: 420 }, offline: true });
      photos = [];
      for (const [idx, color] of ['#0F766E', '#1D4ED8', '#B91C1C'].entries()) {
        await page.setContent(`<!doctype html><html><body style="margin:0;width:420px;height:420px;background:radial-gradient(circle at ${100 + idx * 80}px 140px,#F8FAFC 0%,${color} 70%,#0B1220 100%)"></body></html>`);
        const buf = await page.screenshot({ type: 'png' });
        photos.push(studio.importLocalAsset(buf));
      }
    } finally {
      await browser.close();
    }
    const totalInputBytes = photos.reduce((sum, p) => sum + p.byteLength, 0);
    const start = studio.execute({ operation: 'createDeck', title: 'Rounded Mask Size Regression', requestId: 'round-1' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: 1,
      requestId: 'round-2',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'textgrid_photos' } },
        { operation: 'updateSlide', slideId, title: 'Compact Rounded Photos', body: 'Native roundRect keeps PPTX compact.' },
        {
          operation: 'updateSmartItems',
          slideId,
          items: photos.map((asset, idx) => ({
            id: `00000000-0000-4000-8000-00000000080${idx + 1}`,
            title: `Sample ${idx + 1}`,
            body: `Rounded tile ${idx + 1}.`,
            imageAssetSha256: asset.sha256,
            imageMask: idx === 2 ? 'pill' : 'rounded',
          })),
        },
      ],
    });
    const pptx = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    assert.ok(
      pptx.bytes.byteLength < totalInputBytes + 600_000,
      `Expected compact PPTX (< ${totalInputBytes + 600_000} bytes), got ${pptx.bytes.byteLength}`,
    );
    const zip = await JSZip.loadAsync(pptx.bytes);
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    const roundRects = [...slideXml.matchAll(/<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val (\d+)"\/><\/a:avLst><\/a:prstGeom>/gu)];
    assert.ok(roundRects.length >= 3, `Expected native OOXML roundRect geometry for rounded & pill images, found ${roundRects.length}`);
    assert.ok(roundRects.some(([, adj]) => Number(adj) === 50_000), 'Expected pill image to use adj=50000');
    assert.equal(Object.keys(zip.files).some((f) => f.endsWith('-vector.svg')), false, 'Photos must not be duplicated inside vector SVG blips');
  } finally {
    studio.close();
  }
});
