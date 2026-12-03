import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { Studio } from '../../packages/service/dist/index.js';
import { encodePptx } from '../../packages/exporter/dist/pptx.js';

test('PPTX native table uses SlideForge Sans and canonical scaled font sizes', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Table font parity', requestId: 'tbl-create' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: start.revision,
      requestId: 'tbl-fill',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'table-v2' } },
        { operation: 'updateSlide', slideId, title: 'Department variance summary', body: '' },
        {
          operation: 'updateVisualData',
          slideId,
          visualData: {
            table: {
              headers: ['Division', 'Allocated', 'Remaining'],
              rows: [
                ['Compute', 110, 18],
                ['Fieldwork', 80, 22],
                ['Total', 190, 40],
              ],
              summaryRow: true,
            },
          },
        },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(output.bytes);
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slideXml, /<a:tbl>/u);
    assert.match(slideXml, /typeface="SlideForge Sans"/u);
    assert.doesNotMatch(slideXml, /typeface="Calibri"/u);
    assert.match(slideXml, /sz="1300"/u, 'Expected 13pt (26px) header text in compact table');
    assert.match(slideXml, /sz="1200"/u, 'Expected 12pt (24px) body text in compact table');
    const cells = slideXml.match(/<a:tc>[\s\S]*?<\/a:tc>/gu) ?? [];
    const allocated = cells.find((cell) => cell.includes('<a:t>Allocated</a:t>'));
    const numeric = cells.find((cell) => cell.includes('<a:t>110</a:t>'));
    assert.match(allocated ?? '', /algn="r"/u);
    assert.match(numeric ?? '', /algn="r"/u);
  } finally {
    studio.close();
  }
});

test('PPTX text boxes anchor to top baseline without middle-alignment drift for serif and sans', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Baseline alignment', requestId: 'base-create' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: start.revision,
      requestId: 'base-fill',
      commands: [
        { operation: 'applyTheme', theme: { id: 'editorial-premium', name: 'Editorial Premium' } },
        { operation: 'switchTemplate', slideId, template: { id: 'title' } },
        { operation: 'updateSlide', slideId, title: 'Annual Grant Review', body: 'Verified baseline parity.' },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(output.bytes);
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slideXml, /typeface="SlideForge Serif"/u);
    assert.match(slideXml, /<a:bodyPr[^>]*anchor="t"/u);
    assert.doesNotMatch(slideXml, /<a:bodyPr[^>]*anchor="ctr"/u);
  } finally {
    studio.close();
  }
});

test('PPTX preserves opacity on line, triangle, and diamond scene marks', async () => {
  const deck = {
    version: 1,
    id: '00000000-0000-4000-8000-000000000501',
    revision: 1,
    title: 'Opacity check',
    sourceLocale: 'en-US',
    slides: [{ id: '00000000-0000-4000-8000-000000000502', title: 'Opacity', body: '', rows: [] }],
  };
  const scene = {
    width: 1920,
    height: 1080,
    background: '#FFFFFF',
    title: 'Opacity',
    marks: [
      { kind: 'line', x1: 100, y1: 200, x2: 500, y2: 200, stroke: '#1D4ED8', strokeWidth: 4, opacity: 0.4 },
      { kind: 'polygon', points: [[300, 300], [360, 400], [240, 400]], fill: '#0F766E', opacity: 0.5 },
      { kind: 'polygon', points: [[600, 300], [650, 350], [600, 400], [550, 350]], fill: '#9A3412', opacity: 0.3 },
    ],
  };
  const { bytes } = await encodePptx(deck, [{ slide: deck.slides[0], scene, svg: '', frames: [] }], false, () => undefined, 'en-US');
  const zip = await JSZip.loadAsync(bytes);
  const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
  assert.match(slideXml, /<a:alpha val="40000"\/>/u, 'Expected line 0.4 opacity');
  assert.match(slideXml, /<a:alpha val="50000"\/>/u, 'Expected triangle 0.5 opacity');
  assert.match(slideXml, /<a:alpha val="30000"\/>/u, 'Expected diamond 0.3 opacity');
});

test('PPTX column chart uses top legend, preserves container and source note, and waterfall distinguishes polarity', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Chart & Waterfall parity', requestId: 'cw-create' });
    const s1 = start.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000602';
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: start.revision,
      requestId: 'cw-setup',
      commands: [
        { operation: 'applyTheme', theme: { id: 'academic-professional', name: 'Academic Professional' } },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'chart_column' } },
        { operation: 'updateSlide', slideId: s1, title: 'Compile latency', body: '' },
        {
          operation: 'updateVisualData',
          slideId: s1,
          visualData: {
            sourceLabel: 'Synthetic benchmark',
            categories: ['Cover', 'Cards', 'Chart'],
            series: [{ name: 'Compile p50', values: [4.2, 5.1, 6.4] }],
          },
        },
        { operation: 'updateChartStyle', slideId: s1, style: { showLegend: true } },
        { operation: 'addSlide', slideId: s2, template: { id: 'chart_waterfall' } },
        { operation: 'updateSlide', slideId: s2, title: 'Bridge', body: '' },
        {
          operation: 'updateVisualData',
          slideId: s2,
          visualData: {
            waterfall: [
              { kind: 'opening', label: 'Start', value: 100 },
              { kind: 'change', label: 'Gain', value: 45 },
              { kind: 'change', label: 'Loss', value: -30 },
              { kind: 'total', label: 'End' },
            ],
          },
        },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(output.bytes);
    const chartXml = await zip.file('ppt/charts/chart1.xml').async('string');
    assert.match(chartXml, /<c:legendPos val="t"\/>/u, 'Expected top legend position matching canonical chart');
    const slide1Xml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slide1Xml, />Synthetic benchmark</u, 'Expected chart source attribution preserved alongside native chart');
    const slide2Xml = await zip.file('ppt/slides/slide2.xml').async('string');
    assert.match(slide2Xml, /val="166534"/u, 'Expected positive change bar in green positive role');
    assert.match(slide2Xml, /val="A83C08"/u, 'Expected negative change bar in negative role');
    const darkDeck = studio.execute({ operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision,
      requestId: 'chart-dark-review', commands: [{ operation: 'applyTheme', theme: {
        id: 'academic-professional', name: 'Academic Professional', background: '#101722',
      } }] });
    const darkPptx = await studio.exportDeck({ deckId: darkDeck.id, expectedRevision: darkDeck.revision, format: 'pptx' });
    const darkZip = await JSZip.loadAsync(darkPptx.bytes);
    const [darkChartPart] = darkZip.file(/^ppt\/charts\/chart\d+\.xml$/u);
    assert.ok(darkChartPart, 'Expected an editable chart in the dark deck');
    const darkChart = await darkChartPart.async('string');
    const labels = darkChart.match(/<c:dLbls>[\s\S]*?<\/c:dLbls>/u)?.[0];
    assert.match(labels ?? '', /<a:srgbClr val="F1F5F9"/u, 'Expected light value labels on the dark chart');
  } finally {
    studio.close();
  }
});
