import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { linkedStatisticValue } from '../../packages/contracts/dist/index.js';
import { measureText } from '../../packages/design-tokens/dist/index.js';
import { planSlide } from '../../packages/layout/dist/index.js';
import { inspectTextGeometry } from '../../packages/scene/dist/index.js';
import { contrastRatio, inspectSceneQuality, auditDeckPreflight, critiqueSlideDesign, measureSceneGeometry } from '../../packages/quality/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';
import { compileSlide } from '../../packages/service/dist/compile.js';
import { renderSvg } from '../../packages/renderer/dist/index.js';
import { compileVisualTemplate, getIconMeta, iconMarks, resolveRoleIcon, searchIcons } from '../../packages/visuals/dist/index.js';
import { detectImageMime, isWatermarkFreeCandidate, parseArgs, scoreCandidate } from '../../scripts/fetch-stock-image.mjs';

test('linked KPI modes ignore gaps, preserve zero and avoid rebinding a renamed or ambiguous source', () => {
  const data = {
    rows: [{ label: 'Legacy', value: 999 }],
    visualData: { categories: ['A', 'B', 'C', 'D'], series: [{ name: 'Survey', values: [-8, null, 0, 4] }] },
  };
  const kpi = { id: 'kpi', label: 'Metric', rowIndex: 0, source: { kind: 'series', name: 'Survey', category: 'C' } };
  const result = (mode, draft = data) => linkedStatisticValue({ ...kpi, mode }, draft);
  assert.equal(result('value'), 0);
  assert.equal(result('sum'), -4);
  assert.equal(result('avg'), -4 / 3);
  assert.equal(result('count'), 3);
  assert.equal(result('min'), -8);
  assert.equal(result('max'), 4);
  assert.equal(result('changePercent'), 150);
  assert.equal(result('sum', { ...data, visualData: undefined }), undefined);
  assert.equal(result('value', { ...data, visualData: { ...data.visualData, categories: ['A', 'C', 'C', 'D'] } }), undefined);
  assert.equal(result('changePercent', { ...data, visualData: {
    ...data.visualData, series: [{ name: 'Survey', values: [0, null, 2, 4] }],
  } }), undefined);
  assert.equal(linkedStatisticValue({ ...kpi, source: undefined, mode: 'value' }, data), 999);
});

test('table scene keeps data and footer semantics when extra rows are outside the viewport', () => {
  const scene = compileSlide({
    title: 'Field results', body: '', rows: [], template: { id: 'table-v2' },
    visualData: { table: {
      headers: ['Site', 'Value'],
      rows: Array.from({ length: 9 }, (_, index) => [`Site ${index + 1}`, index]),
      summaryRow: true,
    }, sourceLabel: 'Survey record' },
  });
  const grid = scene.marks.find(({ tableGrid }) => tableGrid).tableGrid;
  assert.equal(grid.omittedRows, 1);
  assert.equal(grid.rows.length, 9);
  assert.equal(grid.rows[1][1].text, '0');
  assert.equal(grid.rows[8][1].bold, false);
  const footer = scene.marks.find((mark) => mark.kind === 'text' && mark.text.includes('Showing 8 of 9'));
  assert.ok(footer?.text.includes('Survey record'));
  assert.equal(footer.tableGridPart, undefined);
});

test('font metrics distinguish wide glyphs and Vietnamese combining marks', () => {
  assert.ok(measureText('WWWW', 56, 700).width > measureText('iiii', 56, 700).width);
  assert.equal(measureText('Huế', 56, 700).width, measureText('Huế'.normalize('NFD'), 56, 700).width);
  assert.ok(measureText('Kết quả thực địa', 56, 700).height > 30);
  assert.equal(measureText('Hà Nội', 26, 600).missing, false);
});

test('smart wrap preserves all tokens, reflows by width and measures text boxes', () => {
  const narrow = { title: 'i'.repeat(100), body: '', rows: [] };
  const wide = { title: 'W'.repeat(100), body: 'Một mẫu ở Hà Nội và một mẫu ở Huế.', rows: [{ label: 'Huế', value: 1 }] };
  const one = planSlide(narrow);
  const two = planSlide(wide);
  assert.equal(one.title.length, 1);
  assert.ok(two.title.length >= 2);
  assert.equal(two.title.map(({ text }) => text).join(''), wide.title);
  assert.equal(two.body.map(({ text }) => text).join(' '), wide.body);
  assert.ok(two.title.every(({ bounds }) => bounds.x >= 80 && bounds.x + bounds.width <= 1840));
  assert.ok(two.chartTop > two.body.at(-1).bounds.y + two.body.at(-1).bounds.height);
  assert.ok(two.canFit);
});

test('wrap reports impossible vertical layouts while preserving source text', () => {
  const slide = { title: 'Dense', body: 'Nội dung\n'.repeat(28), rows: [{ label: 'Hà Nội', value: 10 }] };
  const result = planSlide(slide);
  assert.equal(result.canFit, false);
  assert.equal(result.body.filter(({ text }) => text === 'Nội dung').length, 28);
});

test('text geometry flags collisions and unsafe edges', () => {
  const text = (bounds) => ({ kind: 'text', x: bounds.x, y: bounds.y + 30, text: 'Visible', fill: '#192c48', size: 30, bounds });
  const marks = [
    text({ x: 80, y: 100, width: 140, height: 30 }),
    text({ x: 130, y: 120, width: 100, height: 25 }),
    text({ x: 72, y: 600, width: 120, height: 30 }),
  ];
  const scene = { width: 1920, height: 1080, background: '#fff', title: 'Geometry', marks };
  assert.deepEqual(inspectTextGeometry(scene), [
    { code: 'TEXT_COLLISION', mark: 1, other: 0 },
    { code: 'TEXT_OUTSIDE_SAFE_AREA', mark: 2 },
  ]);
});

test('quality diagnostics reject low contrast, micro-text, and colliding shapes while permitting allowlisted overlaps', () => {
  assert.ok(contrastRatio('#0B2545', '#F8F9FA') >= 14);
  assert.ok(contrastRatio('#CCCCCC', '#FFFFFF') < 2);
  const badScene = {
    width: 1920,
    height: 1080,
    background: '#FFFFFF',
    title: 'Negative quality',
    marks: [
      { kind: 'text', x: 80, y: 140, text: 'Micro', fill: '#CCCCCC', size: 12, textRole: 'heading', bounds: { x: 80, y: 120, width: 60, height: 14 } },
      { kind: 'ellipse', x: 300, y: 300, width: 100, height: 100, fill: '#155B98', targetId: 'circle' },
      { kind: 'text', x: 320, y: 350, text: 'Collide', fill: '#0B2545', size: 24, textRole: 'chart', targetId: 'label', bounds: { x: 320, y: 330, width: 80, height: 24 } },
    ],
  };
  const issues = inspectSceneQuality(badScene).map((d) => d.code);
  assert.ok(issues.includes('TYPOGRAPHY_FLOOR'));
  assert.ok(issues.includes('CONTRAST_FAILURE'));
  assert.ok(issues.includes('TEXT_COLLISION'));

  const allowlistedScene = {
    width: 1920,
    height: 1080,
    background: '#FFFFFF',
    title: 'Allowlisted Venn',
    marks: [
      { kind: 'ellipse', x: 300, y: 300, width: 120, height: 120, fill: '#155B98', allowOverlapGroup: 'venn', targetId: 'c1' },
      { kind: 'text', x: 320, y: 360, text: 'Set A', fill: '#0B2545', size: 24, textRole: 'chart', allowOverlapGroup: 'venn', targetId: 't1', bounds: { x: 320, y: 340, width: 70, height: 24 } },
    ],
  };
  assert.deepEqual(inspectSceneQuality(allowlistedScene), []);
});

test('split layouts position copy and visual slot in distinct columns and preflight audits narrative diversity', () => {
  const slideA = {
    id: '00000000-0000-4000-8000-000000000111',
    title: 'Split Chart View',
    body: 'Concise interpretation alongside quantitative columns.',
    rows: [{ label: 'Q1', value: 24 }, { label: 'Q2', value: 42 }],
    template: { id: 'chart_column' },
    layout: 'split-left',
  };
  const planLeft = planSlide(slideA);
  assert.equal(planLeft.layoutMode, 'split-left');
  assert.ok(planLeft.contentSlot.x > 600);
  assert.ok(planLeft.title.every((t) => t.bounds.x + t.bounds.width <= 680));

  const planRight = planSlide({ ...slideA, layout: 'split-right' });
  assert.equal(planRight.layoutMode, 'split-right');
  assert.equal(planRight.contentSlot.x, 80);
  assert.ok(planRight.title.every((t) => t.bounds.x >= 1200));

  const sceneA = compileSlide(slideA, planLeft, 'en-US', { id: 'editorial-premium' });
  const critique = critiqueSlideDesign(slideA, sceneA);
  assert.equal(critique.technicalStatus, 'checks-passed');
  assert.equal(critique.designReview, 'heuristic-unreviewed');
  assert.equal('score' in critique, false);
  assert.deepEqual(critique.recommendedVariants, ['default', 'split-left', 'split-right']);

  const repeatedSlides = Array.from({ length: 3 }, (_, idx) => ({
    ...slideA,
    id: `00000000-0000-4000-8000-00000000020${idx}`,
  }));
  const deck = {
    version: 1,
    id: '00000000-0000-4000-8000-000000000099',
    revision: 1,
    title: 'Preflight Test Deck',
    slides: repeatedSlides,
  };
  const preflight = auditDeckPreflight(deck, repeatedSlides.map((s) => ({ slide: s, scene: compileSlide(s) })));
  assert.equal(preflight.storyAudit.maxConsecutiveSameTemplate, 3);
  assert.ok(preflight.deckFindings.some((f) => f.code === 'CONSECUTIVE_TEMPLATE_REPEAT'));
  assert.deepEqual(preflight.deckFindings.find((f) => f.code === 'REPEATED_HEADLINE')?.slideIds, repeatedSlides.map((s) => s.id));
  assert.equal('overallScore' in preflight, false);
  assert.equal(preflight.ready, true);
});

test('preflight distinguishes weak design from visual content loss and invalid decision graphs', () => {
  const slide = { title: 'Field results', body: 'One observation', rows: [] };
  const scene = compileSlide(slide);
  const title = scene.marks.find((mark) => mark.targetId === 'title' && mark.kind === 'text');
  const body = scene.marks.find((mark) => mark.targetId === 'body' && mark.kind === 'text');
  title.size = 44;
  body.size = 40;
  scene.marks.unshift({ kind: 'rect', x: 80, y: 300, width: 1760, height: 690, fill: '#EEEEEE' });
  const weak = critiqueSlideDesign(slide, scene);
  assert.equal(weak.technicalStatus, 'checks-passed');
  assert.ok(weak.issues.some(({ code, category }) => code === 'WEAK_HEADLINE_HIERARCHY' && category === 'design'));
  assert.ok(weak.issues.some(({ code }) => code === 'UNDERUSED_PANEL'));

  const flow = { ...slide, template: { id: 'flow_chart' }, visualData: { diagram: {
    nodes: [{ id: 'test', label: 'Accepted?', role: 'decision' }, { id: 'done', label: 'Done' }],
    edges: [{ from: 'test', to: 'done' }, { from: 'test', to: 'missing' }],
  } } };
  const withLabel = (label) => ({ ...flow, visualData: { diagram: {
    ...flow.visualData.diagram,
    edges: [{ from: 'test', to: 'done', label }],
  } } });
  const long = withLabel('Participants with prior experience administering longitudinal field trials '.repeat(2).slice(0, 120));
  const clipped = critiqueSlideDesign(long, compileSlide(long));
  assert.ok(clipped.issues.some(({ code, category, severity }) => code === 'TRUNCATED_VISUAL_TEXT' && category === 'communication' && severity === 'error'));
  assert.equal(clipped.technicalStatus, 'issues-found');
  const intentional = withLabel('Wait…');
  assert.ok(!critiqueSlideDesign(intentional, compileSlide(intentional)).issues.some(({ code }) => code === 'TRUNCATED_VISUAL_TEXT'));

  const branching = critiqueSlideDesign(flow, compileSlide(flow));
  assert.ok(branching.issues.some(({ code }) => code === 'INCOMPLETE_DECISION_BRANCHES'));
  assert.ok(branching.issues.some(({ code }) => code === 'INVALID_DIAGRAM_EDGE'));
});

test('shared Cartesian axes label each gridline at its data position and keep missing values absent', () => {
  const slide = {
    title: 'Temperature change',
    body: '',
    rows: [],
    visualData: {
      categories: ['Day 1', 'Day 2', 'Day 3'],
      series: [{ name: 'Change', values: [-1.25, null, 1.25] }],
    },
  };
  for (const id of ['chart_column', 'chart_line', 'chart_area']) {
    const scene = compileSlide({ ...slide, template: { id } }, undefined, 'vi-VN');
    const lines = scene.marks.filter((mark) => mark.targetId === 'chart' && mark.kind === 'line' && mark.y1 === mark.y2);
    const labels = scene.marks.filter((mark) => mark.targetId === 'chart' && mark.kind === 'text' && mark.align === 'end');
    assert.ok(lines.length >= 3, id);
    assert.equal(lines.length, labels.length, id);
    assert.ok(labels.some(({ text }) => text.includes(',')), id);
    for (const line of lines) {
      assert.ok(labels.some(({ bounds }) =>
        Math.abs(bounds.y + bounds.height / 2 - line.y1) < 1 && bounds.x + bounds.width < line.x1), id);
    }
    const zero = lines.find(({ strokeWidth }) => strokeWidth === 2);
    assert.ok(labels.some(({ text, bounds }) => text === '0' &&
      Math.abs(bounds.y + bounds.height / 2 - zero.y1) < 1), id);
    if (id === 'chart_column') {
      const bars = scene.marks.filter((mark) => mark.kind === 'rect' && mark.barBaseY !== undefined);
      assert.equal(bars.length, 2);
      assert.ok(bars.every(({ barBaseY }) => barBaseY === zero.y1));
      assert.ok(Math.abs(bars[0].height - bars[1].height) < 1e-6);
    } else {
      assert.equal(scene.marks.filter((mark) => mark.targetId === 'chart' && mark.kind === 'ellipse').length, 2);
      assert.equal(scene.marks.filter((mark) => mark.targetId === 'chart' && mark.kind === 'path').length, 0);
    }
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
});

test('dense trend charts keep observations and use spaced category labels', () => {
  const categories = Array.from({ length: 64 }, (_, index) => `Ngày ${index + 1}`);
  const scene = compileSlide({
    title: 'Chuỗi quan sát', body: '', rows: [], layout: 'split-left', template: { id: 'chart_line' },
    visualData: { categories, series: [{ name: 'Lượt đo', values: categories.map((_, index) => index) }] },
  }, undefined, 'vi-VN');
  const marks = scene.marks.filter(({ targetId }) => targetId === 'chart');
  const labels = marks.filter((mark) => mark.kind === 'text' && categories.includes(mark.text));
  assert.ok(labels.length > 2 && labels.length < categories.length);
  assert.equal(labels[0].text, categories[0]);
  assert.equal(labels.at(-1).text, categories.at(-1));
  assert.ok(labels.every(({ bounds }, i) => !i || labels[i - 1].bounds.x + labels[i - 1].bounds.width < bounds.x));
  assert.equal(marks.filter(({ kind }) => kind === 'ellipse').length, 64);
});

test('column and trend legends follow series count and explicit visibility', () => {
  for (const id of ['chart_column', 'chart_line', 'chart_area']) {
    for (const [count, showLegend, expected] of [[1, undefined, false], [1, true, true], [2, false, false], [2, undefined, true]]) {
      const scene = compileSlide({
        title: 'Dữ liệu theo quý', body: '', rows: [], template: { id },
        chartStyle: { showLegend },
        visualData: { categories: ['Q1', 'Q2'], series: [
          { name: 'Số đo thực tế', values: [1, 3] }, { name: 'Mức chuẩn', values: [2, 4] },
        ].slice(0, count) },
      }, undefined, 'vi-VN');
      assert.equal(scene.marks.some((mark) => mark.kind === 'text' && mark.text === 'Số đo thực tế'), expected, id);
    }
  }
});

test('trend and column legends wrap all 12 supported series on a narrow slide', () => {
  const series = Array.from({ length: 12 }, (_, index) => ({ name: `Đợt ${index + 1}`, values: [index, index + 1] }));
  for (const id of ['chart_line', 'chart_column']) {
    const scene = compileSlide({
      title: 'Các đợt đo', body: '', rows: [], layout: 'split-left', template: { id },
      visualData: { categories: ['T1', 'T2'], series },
    }, undefined, 'vi-VN');
    const labels = scene.marks.filter((mark) => mark.kind === 'text' && series.some(({ name }) => mark.text === name));
    assert.equal(labels.length, 12, id);
    assert.ok(new Set(labels.map(({ y }) => y)).size > 1, id);
    const dataMarks = id === 'chart_line'
      ? scene.marks.filter(({ kind, stroke, targetId }) => kind === 'path' && stroke && targetId === 'chart')
      : scene.marks.filter(({ kind, barBaseY }) => kind === 'rect' && barBaseY !== undefined);
    assert.equal(new Set(dataMarks.map((mark) => id === 'chart_line' ? mark.stroke : mark.fill)).size, 12, id);
    if (id === 'chart_line') {
      assert.equal(new Set(dataMarks.map(({ strokeDasharray }) => strokeDasharray)).size, 12);
      const samples = scene.marks.filter(({ kind, strokeWidth }) => kind === 'line' && strokeWidth === 4);
      assert.deepEqual(samples.map(({ stroke, strokeDasharray }) => [stroke, strokeDasharray]),
        dataMarks.map(({ stroke, strokeDasharray }) => [stroke, strokeDasharray]));
    }
    assert.deepEqual(inspectSceneQuality(scene), [], id);
  }
});

test('a narrow grouped column chart keeps adjacent bars separate and zero distinct from a gap', () => {
  const categories = Array.from({ length: 12 }, (_, index) => `T${index + 1}`);
  const scene = compileSlide({
    title: 'Chuỗi quan sát', body: '', template: { id: 'chart_column' }, layout: 'split-left', rows: [],
    visualData: {
      categories,
      series: Array.from({ length: 5 }, (_, index) => ({
        name: `Đợt ${index + 1}`, values: categories.map((_, category) => index === 0 && category === 0 ? null : category),
      })),
    },
  }, undefined, 'vi-VN');
  const bars = scene.marks.filter((mark) => mark.kind === 'rect' && mark.barBaseY !== undefined);
  const overlap = bars.filter((bar, index) => index && bars[index - 1].x + bars[index - 1].width > bar.x + 1e-6).length;
  console.log(JSON.stringify({ categories: 12, series: 5, overlappingBarPairs: overlap }));
  assert.equal(overlap, 0);
  assert.equal(bars.length, 59);
  assert.equal(bars.filter(({ height }) => height === 2).length, 4);
});

test('waterfall connects cumulative levels and distinguishes starting and final amounts from changes', () => {
  const slide = {
    title: 'Variance bridge', body: '', template: { id: 'chart_waterfall' },
    rows: [{ label: 'Opening', value: 10 }, { label: 'Intake', value: 6 }, { label: 'Exits', value: -16 }],
  };
  const scene = compileSlide(slide);
  const markers = scene.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'chart');
  const bars = scene.marks.filter((mark) => mark.kind === 'rect' && mark.barBaseY !== undefined);
  const connectors = scene.marks.filter((mark) => mark.kind === 'line' && mark.targetId === 'chart' && mark.strokeWidth === 1.5);
  assert.equal(bars.length, 3, 'a zero total must not draw a fake non-zero bar');
  assert.equal(connectors.length, 3);
  assert.equal(connectors[0].y1, bars[0].y);
  assert.ok(Math.abs(connectors[0].x1 - (bars[0].x + bars[0].width)) < 1e-6);
  assert.ok(Math.abs(connectors[0].x2 - bars[1].x) < 1e-6);
  assert.equal(connectors[1].y1, bars[1].y);
  assert.ok(Math.abs(connectors[2].y1 - (bars[2].y + bars[2].height)) < 1e-6);
  assert.ok(connectors.every((line) => line.y1 === line.y2 && line.x1 < line.x2));
  assert.ok(markers.some(({ text }) => text === '+6'));
  assert.ok(markers.some(({ text }) => text === '−16'));
  assert.ok(markers.some(({ text }) => text === 'Total'));
  assert.notEqual(bars[0].fill, bars[1].fill);
  assert.notEqual(bars[0].fill, bars[2].fill);
  assert.deepEqual(inspectSceneQuality(scene), []);
  assert.ok(!compileSlide({ ...slide, rows: [] }).marks.some(({ targetId }) => targetId === 'chart'));
});

test('waterfall subtotals show balance without adding it again and a named total ends the chart', () => {
  const slide = { title: 'Movement', body: '', rows: [], template: { id: 'chart_waterfall' }, visualData: {
    waterfall: [
      { kind: 'opening', label: 'Opening cash', value: 10 },
      { kind: 'change', label: 'Receipts', value: 7 },
      { kind: 'subtotal', label: 'Before payment' },
      { kind: 'change', label: 'Payment', value: -20 },
      { kind: 'total', label: 'Closing cash' },
    ],
  } };
  const scene = compileSlide(slide);
  const marks = scene.marks.filter((mark) => mark.targetId === 'chart');
  const labels = marks.filter((mark) => mark.kind === 'text').map((mark) => mark.text);
  for (const label of ['Before payment', 'Closing cash', '+7', '17', '−20', '−3']) assert.ok(labels.includes(label), label);
  assert.ok(!labels.includes('Total'));
  const bars = marks.filter((mark) => mark.kind === 'rect' && mark.barBaseY !== undefined);
  assert.equal(bars.length, 5);
  assert.equal(bars[2].barBaseY, bars[0].barBaseY);
  assert.equal(bars[3].barBaseY, bars[2].y);
  assert.equal(bars[4].barBaseY, bars[0].barBaseY);
  assert.notEqual(bars[2].fill, bars[4].fill);
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('flowchart renders explicit labeled branches, terminates arrows at nodes, and retains large graphs', () => {
  const nodes = [
    { id: 'draft', label: 'Draft', role: 'start' },
    { id: 'check', label: 'Fits?', role: 'decision' },
    { id: 'accept', label: 'Review', role: 'end' },
    { id: 'repair', label: 'Reflow', role: 'step' },
  ];
  const edges = [
    { from: 'draft', to: 'check', label: 'Measure' },
    { from: 'check', to: 'accept', label: 'Fits' },
    { from: 'check', to: 'repair', label: 'Overflow' },
  ];
  const slide = { title: 'Quality gate', body: '', rows: [], template: { id: 'flow_chart' },
    visualData: { diagram: { nodes, edges } } };
  const render = (diagram) => compileSlide({ ...slide, visualData: { diagram } });
  const scene = render({ nodes, edges });
  const marks = scene.marks.filter(({ targetId }) => targetId === 'diagram');
  const text = marks.filter(({ kind }) => kind === 'text');
  for (const { label } of [...nodes, ...edges]) assert.ok(text.some((mark) => mark.text === label), label);
  const tips = marks.filter((mark) => mark.kind === 'polygon' && mark.points.length === 3).map(({ points }) => points[0]);
  assert.equal(tips.length, edges.length);
  const diamond = marks.find((mark) => mark.kind === 'polygon' && mark.points.length === 4);
  assert.ok(tips.some(([x, y]) => x === diamond.points[3][0] && y === diamond.points[3][1]));
  const branchTips = tips.filter(([x]) => x > diamond.points[1][0]);
  assert.equal(new Set(branchTips.map(([, y]) => y)).size, 2);
  const segments = marks.filter(({ kind }) => kind === 'line');
  assert.ok(segments.every(({ x1, y1, x2, y2 }) => x1 === x2 || y1 === y2));
  assert.deepEqual(inspectSceneQuality(scene), []);
  const chain = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, label: `Step ${i + 1}` }));
  const explicitNone = render({ nodes: chain, edges: [] });
  for (const { label } of chain) assert.ok(explicitNone.marks.some((mark) => mark.kind === 'text' && mark.text === label), label);
  assert.ok(!explicitNone.marks.some((mark) => mark.targetId === 'diagram' && mark.kind === 'line'));
});

test('flowchart places connected lanes together even when destination nodes are listed in reverse order', () => {
  const nodes = ['Start', 'Review', 'Check', 'Report', 'Approve', 'End']
    .map((label) => ({ id: label.toLowerCase(), label }));
  const edges = [
    { from: 'start', to: 'review' }, { from: 'start', to: 'check' },
    { from: 'review', to: 'approve' }, { from: 'check', to: 'report' },
    { from: 'approve', to: 'end' }, { from: 'report', to: 'end' },
  ];
  const scene = compileSlide({
    title: 'Two review lanes', body: '', rows: [], template: { id: 'flow_chart' },
    visualData: { diagram: { nodes, edges } },
  });
  const labels = new Map(scene.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'diagram')
    .map(({ text, y }) => [text, y]));
  assert.equal(labels.size, nodes.length);
  assert.equal(labels.get('Review'), labels.get('Approve'));
  assert.equal(labels.get('Check'), labels.get('Report'));
  assert.notEqual(labels.get('Review'), labels.get('Check'));
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('flowchart separates overlapping feedback corridors and reuses space between disjoint loops', () => {
  const nodes = Array.from({ length: 8 }, (_, index) => ({ id: `n${index}`, label: `Bước ${index + 1}` }));
  const chain = nodes.slice(1).map((_, index) => ({ from: `n${index}`, to: `n${index + 1}` }));
  const render = (feedback) => compileSlide({
    title: 'Luồng phản hồi', body: '', rows: [], template: { id: 'flow_chart' },
    visualData: { diagram: { nodes, edges: [...chain, ...feedback.map(([from, to], index) => ({
      from: `n${from}`, to: `n${to}`, label: `Kiểm lại ${index + 1}`,
    }))] } },
  }, undefined, 'vi-VN');
  const rails = (scene) => scene.marks.filter((mark) => mark.kind === 'line' && mark.targetId === 'diagram' &&
    mark.strokeDasharray && mark.y1 === mark.y2 && Math.abs(mark.x1 - mark.x2) > 60);
  const dense = render([[4, 0], [5, 1], [6, 1], [7, 2]]);
  assert.equal(rails(dense).length, 4);
  assert.equal(new Set(rails(dense).map(({ y1 }) => y1)).size, 4);
  assert.equal(dense.marks.filter((mark) => mark.kind === 'text' && mark.text.startsWith('Kiểm lại')).length, 4);
  assert.deepEqual(inspectSceneQuality(dense), []);
  const sparse = render([[1, 0], [7, 6]]);
  assert.equal(rails(sparse).length, 2);
  assert.equal(rails(sparse)[0].y1, rails(sparse)[1].y1);
});

test('org charts wrap Vietnamese labels and connect grandchildren to their actual parents', () => {
  const nodes = [
    { id: 'root', label: 'Ban điều phối nghiên cứu và thẩm định chuyên môn' },
    { id: 'a', label: 'Kiểm tra chất lượng và đối chiếu nguồn', parentId: 'root' },
    { id: 'b', label: 'Phân tích phương pháp và dữ liệu khảo sát', parentId: 'root' },
    { id: 'c', label: 'Nhóm rà soát độc lập', parentId: 'a' },
    { id: 'd', label: 'Nhóm thống kê', parentId: 'b' },
    { id: 'e', label: 'Nhóm triển khai', parentId: 'b' },
  ];
  const scene = compileSlide({ title: 'Cơ cấu điều phối', body: '', rows: [],
    template: { id: 'orgchart' }, visualData: { diagram: { nodes } } }, undefined, 'vi-VN');
  const marks = scene.marks.filter(({ targetId }) => targetId === 'diagram');
  const connectors = marks.filter(({ kind }) => kind === 'line');
  assert.equal(connectors.length, 5);
  assert.equal(new Set(connectors.map(({ y1 }) => y1)).size, 2);
  const labels = marks.filter(({ kind }) => kind === 'text');
  assert.ok(labels.length > nodes.length);
  assert.ok(labels.every(({ truncated }) => !truncated));
  assert.ok(labels.some(({ text }) => text === 'Nhóm triển khai'));
  const analysis = labels.find(({ text }) => text.startsWith('Phân tích'));
  const implementation = labels.find(({ text }) => text === 'Nhóm triển khai');
  assert.ok(analysis && implementation);
  assert.ok(connectors.some(({ x1, x2 }) => x1 === analysis.x && x2 === implementation.x));
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('a long Vietnamese flowchart label wraps inside its connector lane', () => {
  const edgeLabel = 'Duyệt hồ sơ có đủ bằng chứng';
  const nodes = [
    { id: 'start', label: 'Nhận', role: 'start' },
    { id: 'validate', label: 'Kiểm tra', role: 'step' },
    { id: 'end', label: 'Duyệt', role: 'end' },
    { id: 'record', label: 'Lưu', role: 'step' },
    { id: 'notify', label: 'Báo', role: 'step' },
  ];
  const scene = compileSlide({
    title: 'Luồng duyệt', body: '', rows: [], template: { id: 'flow_chart' },
    visualData: { diagram: { nodes, edges: [
      { from: 'start', to: 'validate' }, { from: 'validate', to: 'end', label: edgeLabel },
      { from: 'end', to: 'record' }, { from: 'record', to: 'notify' },
    ] } },
  }, undefined, 'vi-VN');
  const marks = scene.marks.filter(({ targetId }) => targetId === 'diagram');
  const labels = marks.filter((mark) => mark.kind === 'text' && !nodes.some(({ label }) => mark.text === label));
  assert.equal(labels.length, 3);
  assert.equal(labels.map(({ text }) => text).join(' '), edgeLabel);
  const blocks = marks.filter((mark) => mark.kind === 'rect' && mark.strokeWidth >= 2);
  const badge = marks.find((mark) => mark.kind === 'rect' && mark.strokeWidth === 1);
  assert.ok(badge.x > blocks[1].x + blocks[1].width);
  assert.ok(badge.x + badge.width < blocks[2].x);
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('set diagrams retain all authored copy and reserve circles for declared overlap', () => {
  const items = [
    { id: '00000000-0000-4000-8000-000000000201', title: 'Những người điều phối nghiên cứu theo dõi dài hạn', body: 'Các địa điểm đã xác nhận dữ liệu và lưu hồ sơ.' },
    { id: '00000000-0000-4000-8000-000000000202', title: 'Đội ngũ kiểm định chất lượng dữ liệu tại hiện trường', body: 'Đánh giá độ tin cậy của kết quả theo từng địa điểm.' },
  ];
  const base = { title: 'So sánh phạm vi', body: '', template: { id: 'vennDiagram' }, rows: [], items };
  const render = (slide) => compileSlide(slide, undefined, 'vi-VN');
  for (const layout of ['default', 'split-left', 'split-right']) {
    const outside = render({ ...base, layout });
    assert.ok(!outside.marks.some((mark) => mark.kind === 'ellipse'));
    assert.ok(!outside.marks.some((mark) => mark.kind === 'text' && mark.text === 'Overlap'));
    const slide = { ...base, layout, visualData: { venn: { intersections: [
      { setIds: items.map(({ id }) => id), label: 'Cùng tiến hành kiểm tra độc lập' },
    ] } } };
    const scene = render(slide);
    assert.ok(scene.marks.filter((mark) => mark.kind === 'ellipse').length >= 2);
    const text = scene.marks.filter((mark) => mark.kind === 'text').map((mark) => mark.text).join(' ');
    for (const { title, body } of items) {
      assert.ok(text.includes(title), title);
      assert.ok(text.includes(body), body);
    }
    assert.ok(text.includes('Cùng tiến hành kiểm tra độc lập'));
    assert.ok(!scene.marks.some((mark) => mark.truncated));
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
  const invalid = { ...base, visualData: { venn: { intersections: [
    { setIds: [items[0].id, '00000000-0000-4000-8000-000000000211'], label: 'Invalid membership' },
  ] } } };
  assert.ok(!render(invalid).marks.some((mark) => mark.kind === 'ellipse'));
  assert.ok(critiqueSlideDesign(invalid, render(invalid)).issues.some(({ code }) => code === 'INVALID_SET_REFERENCE'));
  const long = 'H'.repeat(100);
  const widest = render({ ...base, layout: 'split-left', items: [{ ...items[0], title: long }, items[1]] });
  assert.ok(widest.marks.filter((mark) => mark.kind === 'text').map((mark) => mark.text).join('').includes(long));
  assert.deepEqual(inspectSceneQuality(widest), []);
  const third = { id: '00000000-0000-4000-8000-000000000203', title: 'Nhóm phân tích', body: 'Xử lý sai lệch.' };
  const complex = render({
    ...base, items: [...items, third], visualData: { venn: { intersections: [
      { setIds: [items[0].id, third.id], label: 'Đối chiếu hồ sơ' },
      { setIds: [...items.map(({ id }) => id), third.id], label: 'Kiểm tra số liệu' },
    ] } },
  });
  assert.ok(!complex.marks.some((mark) => mark.kind === 'ellipse'));
  const listed = complex.marks.filter((mark) => mark.kind === 'text').map((mark) => mark.text);
  assert.ok(listed.includes('A, C Đối chiếu hồ sơ'));
  assert.ok(listed.includes('A, B, C Kiểm tra số liệu'));
  assert.deepEqual(inspectSceneQuality(complex), []);
});

test('KPI cards keep authored values, format units by locale, and sit near the heading', () => {
  const base = { title: 'Field evidence', body: '', rows: [], template: { id: 'big-numbers' } };
  const metrics = [
    { label: 'Cohort Size', value: 1420, unit: 'n', context: 'Verified records from four sites' },
    { label: 'Error change', value: -3.5, unit: '%', delta: 'p < 0.05' },
    { label: 'Response time', value: 12.25, unit: 'ms' },
    { label: 'Reviewed', value: 0, unit: '%' },
  ];
  for (const [locale, expected] of [['en-US', ['n = 1,420', '-3.5%', '12.25 ms']], ['vi-VN', ['n = 1.420', '-3,5%', '12,25 ms']]]) {
    const slide = { ...base, visualData: { metrics } };
    const scene = compileSlide(slide, undefined, locale);
    const marks = scene.marks.filter(({ targetId }) => targetId === 'kpi');
    const values = marks.filter((mark) => mark.kind === 'text').map(({ text }) => text);
    for (const text of [...expected, '0%', 'p < 0.05', 'Verified records from four sites']) assert.ok(values.includes(text), text);
    assert.ok(Math.min(...marks.filter((mark) => mark.kind === 'rect').map(({ y }) => y)) - planSlide(slide).contentSlot.y <= 36);
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
  const large = compileSlide({ ...base, template: { id: 'action-number' }, visualData: {
    metrics: Array.from({ length: 12 }, (_, i) => ({ label: `Measure ${i + 1}`, value: i + 1 })),
  } });
  assert.equal(large.marks.filter((mark) => mark.kind === 'text' && /^Measure /u.test(mark.text)).length, 12);
  assert.ok(!compileSlide(base).marks.some(({ targetId }) => targetId === 'kpi'));
  const rowBacked = compileSlide({ ...base, rows: [{ label: 'Validated', value: 18 }] });
  assert.ok(rowBacked.marks.some((mark) => mark.kind === 'text' && mark.targetId === 'kpi' && mark.text === '18'));
});

test('target labels and status survive standalone, split, and multi-card KPI layouts', () => {
  const metric = { label: 'Response time', value: 45, unit: 'ms', comparator: '<=', kind: 'target', targetLabel: 'Q4 threshold' };
  for (const [id, layout, metrics] of [
    ['action-number', undefined, [metric]],
    ['action-number', 'split-left', [{ ...metric, context: 'After verification' }]],
    ['big-numbers', undefined, [metric, { label: 'Observed', value: 0, unit: 'ms', kind: 'actual' }]],
  ]) {
    const scene = compileSlide({ title: 'Response time', body: '', rows: [], template: { id }, layout, visualData: { metrics } });
    const text = scene.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'kpi').map((mark) => mark.text);
    assert.ok(text.includes('TARGET'), id);
    assert.ok(text.includes('≤ 45 ms'), id);
    assert.ok(text.some((line) => line.includes('Q4 threshold') && !line.trim().endsWith('·')), id);
    if (layout) assert.ok(text.includes('After verification'));
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
  const plain = compileSlide({ title: 'Response time', body: '', rows: [], template: { id: 'action-number' },
    visualData: { metrics: [{ ...metric, targetLabel: undefined }] } });
  assert.ok(plain.marks.some((mark) => mark.kind === 'text' && mark.text === 'TARGET'));
  const narrow = compileVisualTemplate({ title: 'Response time', body: '', rows: [], template: { id: 'action-number' },
    visualData: { metrics: [{ ...metric, baselineValue: 80, context: 'After verification' }] } },
  { x: 80, y: 320, width: 800, height: 480 }, 'en-US');
  const narrowText = narrow.filter(({ kind }) => kind === 'text').map(({ text }) => text);
  for (const expected of ['TARGET', '80 ms →', 'Q4 threshold', 'After verification']) assert.ok(narrowText.includes(expected));
});

test('KPI hero baseline-vs-target distinguishes targets from achieved results and composes with supporting comparison table', () => {
  const slide = {
    id: 'kpi-hero-1',
    title: 'Câu khẳng định đo được & Baseline',
    body: 'Chưa có số liệu đo sau; các chỉ số dưới đây là mục tiêu kiểm chứng.',
    rows: [],
    template: { id: 'big-numbers' },
    visualData: {
      metrics: [
        { id: 'm1', label: 'Thời gian viết bài', baselineValue: 120, baselineLabel: 'Trước (~ước tính)', value: 45, comparator: '<=', unit: 'phút', kind: 'target', emphasis: 'hero' },
        { id: 'm2', label: 'Chất lượng Rubric', value: 4, comparator: '>=', unit: '/5', kind: 'target', context: 'Thang 5 điểm' },
        { id: 'm3', label: 'Lỗi sai 5W1H', value: 0, comparator: '=', unit: 'lỗi', kind: 'target', context: 'Khóa nguồn NotebookLM' },
      ],
      table: {
        headers: ['Tiêu chí', 'Trước (Thủ công)', 'Mục tiêu Sau (Có AI)'],
        rows: [
          ['Thời gian thực hiện', '~120 phút / bài', '≤ 45 phút / bài'],
          ['Chất lượng (Rubric)', 'Chưa ổn định (< 4/5)', 'Đạt ≥ 4 / 5 điểm'],
          ['Độ chính xác 5W1H', 'Dễ sai hoặc thiếu ý', '0 lỗi sai 5W1H'],
        ],
      },
      sourceLabel: 'Biến số cố định: Cùng 01 Event Brief · Cùng 01 cặp thành viên · Cùng Rubric 5 điểm',
    },
  };
  const scene = compileSlide(slide, undefined, 'vi-VN');
  const kpiTexts = scene.marks.filter((m) => m.kind === 'text' && m.targetId === 'kpi').map((m) => m.text);
  assert.ok(kpiTexts.some((t) => t.includes('120')), `Expected baseline 120 in KPI marks: ${JSON.stringify(kpiTexts)}`);
  assert.ok(kpiTexts.some((t) => t.includes('45') && t.includes('≤')), `Expected <= 45 target in KPI marks: ${JSON.stringify(kpiTexts)}`);
  assert.ok(kpiTexts.some((t) => /MỤC TIÊU/i.test(t)), `Expected explicit target badge: ${JSON.stringify(kpiTexts)}`);
  const heroValueMark = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'kpi' && m.text.includes('45') && m.size >= 54);
  assert.ok(heroValueMark, 'Expected hero value size >= 54px');
  assert.ok(scene.marks.some((m) => m.tableGrid), 'Expected supporting comparison tableGrid');
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('bilingual slides fit their columns to full authored copy and report an incomplete pair', () => {
  const base = { title: 'Field summary', body: '', template: { id: 'bilingual' }, rows: [] };
  const pair = {
    primaryLocale: 'en-US', secondaryLocale: 'vi-VN',
    primaryTitle: 'Sampling coverage and observed reliability across the three field research regions',
    primaryBody: 'Each site provided measured observations for the study. '.repeat(5).trim(),
    secondaryTitle: 'Phạm vi lấy mẫu và độ tin cậy quan sát được tại ba khu vực nghiên cứu thực địa',
    secondaryBody: 'Mỗi địa điểm cung cấp các quan sát đã đo cho nghiên cứu. '.repeat(5).trim(),
  };
  for (const layout of ['default', 'split-left', 'split-right']) {
    const slide = { ...base, layout, visualData: { bilingual: pair } };
    const scene = compileSlide(slide);
    const copy = scene.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'bilingual')
      .map(({ text }) => text).join(' ');
    for (const value of [pair.primaryTitle, pair.primaryBody, pair.secondaryTitle, pair.secondaryBody]) {
      assert.ok(copy.includes(value), value);
    }
    assert.ok(!scene.marks.some((mark) => mark.targetId === 'bilingual' && mark.kind === 'rect'));
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
  const empty = compileSlide(base);
  assert.ok(!empty.marks.some((mark) => mark.targetId === 'bilingual'));
  assert.ok(critiqueSlideDesign(base, empty).issues.some(({ code }) => code === 'INCOMPLETE_BILINGUAL_COPY'));
  const partial = { ...base, visualData: { bilingual: { ...pair, secondaryTitle: '', secondaryBody: '' } } };
  const partialScene = compileSlide(partial);
  assert.ok(!partialScene.marks.some((mark) => mark.targetId === 'bilingual' && mark.kind === 'line'));
  assert.ok(critiqueSlideDesign(partial, partialScene).issues.some(({ code }) => code === 'INCOMPLETE_BILINGUAL_COPY'));
});

test('line labels refer to measured endpoints and reference values without bridging gaps', () => {
  const slide = { title: 'Latency', body: '', rows: [], template: { id: 'chart_line' },
    chartStyle: { showEndLabels: true, showLegend: false, referenceLine: { value: 25, label: 'Target' }, focusSeriesIndex: 0 },
    visualData: { categories: ['2023', '2024', '2025', '2026'], valueUnit: 'ms', series: [
      { name: 'Observed', values: [13, null, 20, 26] },
      { name: 'Baseline', values: [14, 21, 25.5, null] },
    ] },
  };
  const scene = compileSlide(slide);
  const marks = scene.marks.filter((mark) => mark.targetId === 'chart');
  const texts = marks.filter((mark) => mark.kind === 'text').map((mark) => mark.text);
  assert.ok(texts.includes('Observed · 26 ms'));
  assert.ok(texts.includes('Baseline · 25.5 ms (2025)'));
  assert.ok(texts.includes('Target · 25 ms'));
  assert.ok(!texts.includes('Baseline'));
  assert.equal(marks.filter((mark) => mark.kind === 'path').length, 2);
  assert.ok(marks.some((mark) => mark.kind === 'path' && mark.opacity < 1));
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('title covers retain all supporting text and fit artwork beside the headline', () => {
  const slide = {
    title: 'Kiểm chứng chất lượng bố cục và nội dung bài trình chiếu học thuật song ngữ',
    body: 'Đo hình học, xác minh bằng chứng, và bảo toàn dữ liệu trong các bản kết xuất.',
    template: { id: 'title' }, rows: [],
    items: Array.from({ length: 4 }, (_, index) => ({ id: `item-${index}`, title: `Giai đoạn ${index + 1}`,
      body: 'Đối chiếu nguồn và đo khoảng cách giữa tất cả thành phần.' })),
  };
  const plain = compileSlide(slide);
  const caption = plain.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'cover-accent').map((mark) => mark.text).join(' ');
  assert.ok(caption.includes('Giai đoạn 4'));
  assert.equal(caption.split(slide.items[0].body).length - 1, 4);
  assert.deepEqual(inspectSceneQuality(plain), []);
  assert.equal(planSlide(slide).canFit, true);
  const assetSha256 = 'a'.repeat(64);
  const illustrated = { ...slide, reference: { template: 'title', items: [], charts: [], images: [assetSha256] } };
  const scene = compileSlide(illustrated);
  const image = scene.marks.find((mark) => mark.kind === 'image');
  assert.equal(image.assetSha256, assetSha256);
  assert.ok(scene.marks.filter((mark) => mark.kind === 'text').every(({ bounds }) => bounds.x + bounds.width < image.x));
  assert.deepEqual(inspectSceneQuality(scene), []);
  const short = compileSlide({ ...slide, title: 'Field methods', body: '', items: [] });
  assert.equal(short.marks.filter((mark) => mark.kind === 'rect').length, 1, 'one header accent without decorative lower bars');
  const balanced = planSlide({ ...slide, title: 'Hệ thống trình bày song ngữ chuẩn mực' }).title;
  assert.equal(balanced.length, 2);
  assert.ok(Math.min(...balanced.map(({ bounds }) => bounds.width)) >= 0.45 * Math.max(...balanced.map(({ bounds }) => bounds.width)));
});

test('themes differentiate typography, header chrome, and SVG font embedding cleanly across EN and VI', () => {
  const slide = {
    title: 'Đánh giá kiến trúc đa chủ đề trong nghiên cứu',
    body: 'So sánh phông chữ có chân và không chân cùng khối mã nguồn.',
    template: { id: 'code' },
    rows: [],
    visualData: { codeBlock: { language: 'ts', code: 'const metric = 42;\nreturn metric;', highlightLines: [1] } },
  };
  const themes = ['academic-professional', 'editorial-premium', 'modern-technology', 'scientific-research', 'minimal-swiss', 'dark-professional'];
  const headerSignatures = new Set();
  for (const id of themes) {
    const scene = compileSlide(slide, undefined, 'vi-VN', { id });
    assert.deepEqual(inspectSceneQuality(scene), [], `${id} quality`);
    const svg = renderSvg(scene);
    assert.match(svg, /SlideForge Mono/, `${id} embeds mono font for code block`);
    if (id === 'editorial-premium' || id === 'academic-professional') {
      assert.match(svg, /SlideForge Lora/, `${id} embeds serif display font`);
    } else {
      assert.doesNotMatch(svg, /SlideForge Lora/, `${id} omits unused serif font`);
    }
    const headerRects = scene.marks.filter((m) => m.kind === 'rect' && !m.targetId).map((m) => `${m.x},${m.y},${m.width},${m.height},${m.radius}`);
    headerSignatures.add(headerRects.join('|'));
  }
  assert.equal(headerSignatures.size, 6, 'all six themes emit distinct header chrome geometry');
});

test('chart containers follow theme plotStyle and slide override with tabular numerals', () => {
  const slide = {
    title: 'Cohort metrics',
    body: '',
    template: { id: 'chart_column' },
    rows: [{ label: 'Q1', value: 42 }, { label: 'Q2', value: 58 }],
  };
  const openEditorial = compileSlide(slide, undefined, 'en-US', { id: 'editorial-premium' });
  const framedTech = compileSlide(slide, undefined, 'en-US', { id: 'modern-technology' });
  const forcedOpenTech = compileSlide({ ...slide, chartStyle: { container: 'open' } }, undefined, 'en-US', { id: 'modern-technology' });

  const hasChartFrame = (scene) => scene.marks.some((m) => m.kind === 'rect' && m.targetId === 'chart' && m.width > 1200 && m.height > 200);
  assert.equal(hasChartFrame(openEditorial), false, 'editorial open plot omits large container');
  assert.equal(hasChartFrame(framedTech), true, 'tech framed plot includes container');
  assert.equal(hasChartFrame(forcedOpenTech), false, 'slide container:open override omits container');
  assert.match(renderSvg(openEditorial), /font-variant-numeric="tabular-nums"/);
});

test('Vietnamese visual templates avoid untranslated English boilerplate and quality audit flags negatives', () => {
  const visualIds = [
    'thermometer', 'countdown', 'timer', 'roi_calculator', 'math', 'research-method',
    'swot_diagram', 'cycle_diagram', 'table-v2', 'gantt_chart', 'calendar-month',
    'kanban', 'world_map', 'boxplot', 'wordCloud', 'product_laptop', 'user_testimonial',
  ];
  for (const id of visualIds) {
    const slide = {
      title: `Kiểm thử tiếng Việt ${id}`,
      body: 'Nội dung bản địa hóa.',
      template: { id },
      rows: [{ label: 'Mẫu A', value: 48 }, { label: 'Mẫu B', value: 64 }],
    };
    const scene = compileSlide(slide, undefined, 'vi-VN');
    assert.deepEqual(inspectSceneQuality(scene), [], `${id} vi-VN quality`);
    const critique = critiqueSlideDesign(slide, scene, [], 'vi-VN');
    assert.equal(
      critique.issues.some((issue) => issue.code === 'UNTRANSLATED_VISUAL_BOILERPLATE'),
      false,
      `${id} has untranslated boilerplate: ${JSON.stringify(critique.issues)}`,
    );
  }

  const badScene = {
    width: 1920,
    height: 1080,
    background: '#F8F9FA',
    title: 'Bad VI',
    marks: [
      { kind: 'text', x: 80, y: 160, text: 'Device Viewport', size: 32, weight: 700, fill: '#0B2545', backgroundFill: '#F8F9FA', bounds: { x: 80, y: 128, width: 240, height: 36 } },
    ],
  };
  const negative = critiqueSlideDesign({ title: 'Bad VI', body: '', rows: [] }, badScene, [], 'vi-VN');
  assert.ok(negative.issues.some((issue) => issue.code === 'UNTRANSLATED_VISUAL_BOILERPLATE' && issue.severity === 'error'));
});

test('offline Lucide icon engine searches EN/VI synonyms and emits valid scaled SVG marks', () => {
  const viDb = searchIcons('cơ sở dữ liệu', 'vi-VN', 5);
  assert.ok(viDb.some((entry) => entry.id === 'database'));
  const enSec = searchIcons('security', 'en-US', 5);
  assert.ok(enSec.some((entry) => entry.id.includes('shield')));
  assert.equal(getIconMeta('database')?.license, 'ISC');
  assert.equal(resolveRoleIcon('database'), 'database');
  assert.equal(resolveRoleIcon('api'), 'plug');

  for (const id of ['database', 'server', 'cpu', 'shield', 'git-branch', 'users', 'layers', 'file-text', 'plug', 'cog']) {
    const marks = iconMarks(id, 500, 400, 32, { color: '#155B98', container: 'rounded', containerFill: '#DBEAFE' });
    assert.ok(marks.length >= 2, `${id} emits container + vector marks`);
    for (const mark of marks) {
      if (mark.kind === 'path') {
        assert.doesNotMatch(mark.d, /NaN|undefined/);
        assert.ok(mark.bounds.width > 0 && mark.bounds.height > 0);
        const startMatch = mark.d.match(/^M\s+([-+]?\d+(?:\.\d+)?)\s+([-+]?\d+(?:\.\d+)?)/u);
        assert.ok(startMatch, `${id} starts with absolute M: ${mark.d}`);
        assert.ok(Number(startMatch[1]) >= 498 && Number(startMatch[1]) <= 534, `${id} start X translated: ${mark.d}`);
        assert.ok(Number(startMatch[2]) >= 398 && Number(startMatch[2]) <= 434, `${id} start Y translated: ${mark.d}`);
      }
    }
  }
});

test('flowchart and architecture diagrams render semantic node roles, icons, and labeled routing', () => {
  const flow = {
    title: 'Pipeline architecture and routing',
    body: '',
    template: { id: 'flow_chart' },
    rows: [],
    visualData: {
      diagram: {
        nodes: [
          { id: 'in', label: 'Client', role: 'start' },
          { id: 'gw', label: 'API Gateway', role: 'api' },
          { id: 'chk', label: 'Valid?', role: 'decision' },
          { id: 'db', label: 'Primary DB', role: 'database' },
          { id: 'err', label: 'Audit Log', role: 'document' },
        ],
        edges: [
          { from: 'in', to: 'gw' },
          { from: 'gw', to: 'chk' },
          { from: 'chk', to: 'db', label: 'Yes' },
          { from: 'chk', to: 'err', label: 'No' },
        ],
      },
    },
  };
  const flowScene = compileSlide(flow, undefined, 'en-US');
  assert.deepEqual(inspectSceneQuality(flowScene), []);
  assert.ok(flowScene.marks.some((m) => m.kind === 'ellipse' && m.targetId === 'diagram'), 'database cylinder cap rendered');
  assert.ok(flowScene.marks.some((m) => m.kind === 'path' && m.allowOverlapGroup === 'icon'), 'API/document Lucide icon paths rendered');

  const arch = {
    ...flow,
    template: { id: 'architecture' },
    visualData: {
      diagram: {
        nodes: [
          { id: 'api', label: 'Ingress API', role: 'api' },
          { id: 'svc', label: 'Worker Pool', role: 'service' },
          { id: 'q', label: 'Job Queue', role: 'queue' },
          { id: 'db', label: 'Postgres', role: 'database' },
        ],
        edges: [
          { from: 'api', to: 'svc', label: 'RPC' },
          { from: 'svc', to: 'q' },
          { from: 'q', to: 'db' },
        ],
      },
    },
  };
  const archScene = compileSlide(arch, undefined, 'en-US');
  assert.deepEqual(inspectSceneQuality(archScene), []);
  assert.ok(archScene.marks.some((m) => m.kind === 'text' && m.text === 'RPC'), 'architecture edge label rendered');
  assert.ok(archScene.marks.some((m) => m.kind === 'path' && m.allowOverlapGroup === 'icon'), 'architecture node icons rendered');
});

test('visualData.footer renders inside safe margins with accessible contrast', () => {
  const slide = {
    title: 'Less Is More',
    body: '',
    template: { id: 'cards' },
    rows: [],
    items: [
      { id: 'a', title: 'A', body: 'Option A' },
      { id: 'b', title: 'B', body: 'Option B' },
    ],
    visualData: { footer: 'Nguyễn Thái Hảo | SE220990' },
  };
  const scene = compileSlide(slide, undefined, 'en-US', { id: 'minimal-swiss', accent: '#141414', background: '#FAF7F0' });
  const footerMark = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'footer');
  assert.ok(footerMark && footerMark.kind === 'text');
  assert.equal(footerMark.text, 'Nguyễn Thái Hảo | SE220990');
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('Studio.searchIcons exposes Lucide icons across EN and VI concept queries', () => {
  const studio = new Studio(':memory:');
  try {
    const hw = studio.searchIcons('homework', 5, 'en-US');
    assert.ok(hw.some((i) => i.id === 'book-open'));
    const vi = studio.searchIcons('học tập', 5, 'vi-VN');
    assert.ok(vi.some((i) => i.id === 'book-open'));
    assert.ok(studio.iconCount() >= 2000);
  } finally {
    studio.close();
  }
});

test('title-only manifesto centers measured headline ink without an accent rule', () => {
  for (const title of ['Thiết kế để hiểu nhanh.', 'Tập trung vào thông điệp chính.\nĐể phần giải thích cho người trình bày.']) {
    const scene = compileSlide({ title, body: '', rows: [], template: { id: 'headline2' }, layout: 'manifesto' },
      undefined, 'vi-VN', { id: 'dark-professional' });
    const lines = scene.marks.filter((mark) => mark.kind === 'text' && mark.targetId === 'title');
    const top = Math.min(...lines.map(({ bounds }) => bounds.y));
    const bottom = Math.max(...lines.map(({ bounds }) => bounds.y + bounds.height));
    assert.ok(Math.abs((top + bottom) / 2 - scene.height / 2) <= 1);
    assert.ok(!scene.marks.some((mark) => mark.kind === 'rect' && mark.targetId === 'title'));
    assert.deepEqual(inspectSceneQuality(scene), []);
  }
});

test('statement eyebrows preserve Vietnamese accents and reserve room for wrapped labels', () => {
  const label = 'Đánh giá kết quả triển khai tại các điểm nghiên cứu và đối chiếu với số liệu tổng hợp từ kỳ đo trước';
  for (const layout of ['light', 'manifesto', undefined]) {
    const slide = { title: 'Kết quả đã được xác nhận', body: '', rows: [], template: { id: 'headline2' },
      layout, visualData: { subtitle: label } };
    const plan = planSlide(slide);
    assert.ok(plan.subtitle.length > 1, layout);
    assert.equal(plan.subtitle.map(({ text }) => text).join(' '), label.toUpperCase());
    const bottom = Math.max(...plan.subtitle.map(({ bounds }) => bounds.y + bounds.height));
    assert.ok(plan.title[0].bounds.y - bottom >= 20, layout);
    assert.equal(plan.canFit, true, layout);
  }
});

test('semantic icon-grid, stackDiagram before-after/compare-neutral, headline2 light, and icon-above flow render cleanly', () => {
  const iconSlide = {
    title: 'Too much. Too fast.',
    body: '',
    template: { id: 'textgrid_vertical_icons' },
    rows: [],
    items: [
      { id: '1', icon: 'layers', title: 'Many facts', body: 'Too much detail at once.' },
      { id: '2', icon: 'gauge', title: 'Too fast', body: 'Rushed past key points.' },
      { id: '3', icon: 'users', title: 'Feedback', body: 'Slow down and look up.' },
    ],
    visualData: { subtitle: 'A good talk is about what people understand.' },
  };
  const iconScene = compileSlide(iconSlide, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(iconScene), []);
  assert.ok(iconScene.marks.some((m) => m.kind === 'path' && m.allowOverlapGroup === 'icon'));
  assert.ok(iconScene.marks.some((m) => m.kind === 'text' && m.text.includes('what people understand')));

  const neutralAb = {
    title: 'Less Is More',
    body: '',
    template: { id: 'stackDiagram' },
    layout: 'compare-neutral',
    rows: [],
    items: [
      { id: 'a', badge: 'A', title: 'Option A', body: 'When you study, choose one task and finish it before you start another one.' },
      { id: 'b', badge: 'B', title: 'Option B', body: 'Finish one task before starting another.' },
    ],
    visualData: { subtitle: 'Which one is easier to read, A or B?' },
  };
  const abScene = compileSlide(neutralAb, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(abScene), []);
  const abRects = abScene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.width > 600);
  assert.equal(abRects.length, 2);
  assert.equal(abRects[0].fill, abRects[1].fill, 'Neutral A/B panels must have equal unbiased fill');

  const beforeAfter = {
    title: 'Keep what matters',
    body: '',
    template: { id: 'stackDiagram' },
    layout: 'before-after',
    rows: [],
    items: [
      { id: 'b', badge: 'BEFORE', icon: 'file-text', title: 'Too many words', body: 'Long text walls distract listeners.' },
      { id: 'a', badge: 'AFTER', icon: 'lightbulb', title: 'One clear idea', body: 'One visual leaves time to speak clearly.' },
    ],
  };
  const baScene = compileSlide(beforeAfter, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(baScene), []);
  assert.ok(baScene.marks.some((m) => m.kind === 'polygon' && m.points.length === 3), 'Directional arrow rendered');

  const closing = {
    title: 'Do less. Do it better.',
    body: 'Keep what is important and do it well.',
    template: { id: 'headline2' },
    layout: 'light',
    rows: [],
    items: [
      { id: 's1', title: 'Study', body: 'One task at a time.' },
      { id: 's2', title: 'Present', body: 'One clear idea.' },
    ],
    visualData: { subtitle: 'TAKEAWAY' },
  };
  const closingScene = compileSlide(closing, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(closingScene), []);
  assert.equal(closingScene.background, '#F7F6F3');

  const flow = {
    title: 'One task at a time',
    body: '',
    template: { id: 'flow_chart' },
    rows: [],
    visualData: {
      diagram: {
        nodes: [
          { id: 'n1', label: 'Homework', sublabel: 'Focus now', icon: 'book-open', variant: 'icon-above', status: 'active' },
          { id: 'n2', label: 'Messages', sublabel: 'Set aside', icon: 'message-square', variant: 'icon-above', status: 'planned' },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    },
  };
  const flowScene = compileSlide(flow, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(flowScene), []);
  assert.ok(flowScene.marks.some((m) => m.kind === 'path' && m.allowOverlapGroup === 'icon'));
});

test('PPTX export embeds crisp SVG icon clusters and triangle arrowheads instead of placeholder rects', async () => {
  const studio = new Studio(':memory:');
  try {
    const deck = studio.execute({ operation: 'createDeck', title: 'Icon PPTX', requestId: 'c1' });
    const slideId = deck.slides[0].id;
    const updated = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: 1,
      requestId: 'e1',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId, layout: 'before-after' },
        { operation: 'updateText', slideId, title: 'Keep what matters', body: '' },
        {
          operation: 'updateSmartItems',
          slideId,
          items: [
            { id: '00000000-0000-4000-8000-000000000011', badge: 'BEFORE', icon: 'file-text', title: 'Too many words', body: 'Dense paragraphs.' },
            { id: '00000000-0000-4000-8000-000000000012', badge: 'AFTER', icon: 'lightbulb', title: 'One clear idea', body: 'Clear focal point.' },
          ],
        },
      ],
    });
    const out = await studio.exportDeck({ deckId: updated.id, expectedRevision: updated.revision, format: 'pptx' });
    assert.ok(out.fidelity.diagnostics.includes('PPTX_ICONS_EMBEDDED_SVG'));
    const zip = await JSZip.loadAsync(out.bytes);
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slideXml, /prst="triangle"/);
    const mediaFiles = Object.keys(zip.files).filter((f) => f.startsWith('ppt/media/'));
    assert.ok(mediaFiles.some((f) => f.endsWith('.svg')), `Expected embedded SVG icon in ppt/media/, got: ${mediaFiles.join(', ')}`);
  } finally {
    studio.close();
  }
});

test('Brand Kit, Slide Master, adaptive archetypes, Dumbbell/table visuals, rubric, and PPTX scrim/cover export cleanly', async () => {
  const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const studio = new Studio(':memory:');
  try {
    const asset = studio.importLocalAsset(PNG_1X1);
    const deck = studio.execute({ operation: 'createDeck', title: 'V2 System Check', requestId: 'c-v2' });
    const s1 = deck.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000022';
    const s3 = '00000000-0000-4000-8000-000000000023';
    const s4 = '00000000-0000-4000-8000-000000000024';
    const s5 = '00000000-0000-4000-8000-000000000025';
    const s6 = '00000000-0000-4000-8000-000000000026';
    const s7 = '00000000-0000-4000-8000-000000000027';

    const updated = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: 1,
      requestId: 'b-v2',
      commands: [
        {
          operation: 'applyTheme',
          theme: {
            id: 'modern-technology',
            name: 'V2 Corp',
            accent: '#0F766E',
            brand: { organization: 'Northstar', primaryLogoSha256: asset.sha256, logoPlacement: 'bottom-right', logoMaxHeight: 36 },
            master: {
              header: { label: 'SYSTEM BRIEF', style: 'minimal', showProgress: true },
              footer: { left: 'Northstar Telemetry', center: 'Confidential', showSlideNumber: true, showTotalSlides: true },
              suppressOn: ['cover', 'divider'],
            },
          },
        },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'image' } },
        { operation: 'setSlideLayout', slideId: s1, layout: 'photo-full-bleed' },
        { operation: 'updateText', slideId: s1, title: 'Design Systems That Scale', body: 'Adaptive hierarchy across every screen.' },
        { operation: 'updateVisualData', slideId: s1, visualData: { mediaMeta: { assetSha256: asset.sha256, fit: 'cover', overlay: 'gradient-left' } } },
        { operation: 'updateNotes', slideId: s1, notes: 'Opening speaker notes stay private.' },

        { operation: 'addSlide', slideId: s2, template: { id: 'textBoxGrid' } },
        { operation: 'setSlideLayout', slideId: s2, layout: 'bento' },
        { operation: 'updateText', slideId: s2, title: 'Bento feature layout', body: '' },
        {
          operation: 'updateSmartItems', slideId: s2, items: [
            { id: '10000000-0000-4000-8000-000000000001', icon: 'zap', state: 'active', accentColor: '#0F766E', title: 'Fast edge reads', body: 'Sub-200ms local cache.' },
            { id: '10000000-0000-4000-8000-000000000002', icon: 'shield', accentColor: '#0369A1', title: 'Zero trust', body: 'Signed tokens.' },
            { id: '10000000-0000-4000-8000-000000000003', icon: 'layers', accentColor: '#D97706', title: 'Unified IR', body: 'Single scene authority.' },
          ],
        },

        { operation: 'addSlide', slideId: s3, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s3, layout: 'priority-focus' },
        { operation: 'updateText', slideId: s3, title: 'Focus one goal at a time', body: '' },
        {
          operation: 'updateSmartItems', slideId: s3, items: [
            { id: '10000000-0000-4000-8000-000000000011', state: 'active', icon: 'target', title: 'Ship core slice', body: 'End-to-end verified path.' },
            { id: '10000000-0000-4000-8000-000000000012', icon: 'bell-off', title: 'Defer extras', body: 'Revisit in Q2.' },
            { id: '10000000-0000-4000-8000-000000000013', icon: 'inbox', title: 'Batch notifications', body: 'Twice daily.' },
          ],
        },

        { operation: 'addSlide', slideId: s4, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s4, layout: 'visual-before-after' },
        { operation: 'updateText', slideId: s4, title: 'From text wall to focal clarity', body: '' },
        {
          operation: 'updateSmartItems', slideId: s4, items: [
            { id: '10000000-0000-4000-8000-000000000021', badge: 'BEFORE', title: 'Cluttered prose', body: 'Twelve dense lines compete.' },
            { id: '10000000-0000-4000-8000-000000000022', badge: 'AFTER', icon: 'sparkles', title: 'Single focal point', body: 'Audience tracks immediately.' },
          ],
        },
        { operation: 'updateVisualData', slideId: s4, visualData: { visualComparison: { beforeLines: 8, afterHeadline: 'One Idea', afterIcon: 'sparkles' } } },

        { operation: 'addSlide', slideId: s5, template: { id: 'compare_horizontal_bars' } },
        { operation: 'updateText', slideId: s5, title: 'Latency fell in every cluster', body: '' },
        {
          operation: 'updateVisualData', slideId: s5, visualData: {
            valueUnit: 'ms',
            sourceLabel: 'Telemetry Q3',
            categories: ['US-East', 'EU-West', 'AP-South'],
            series: [
              { name: 'Before', values: [310, 290, 340] },
              { name: 'After', values: [180, 170, 195] },
            ],
          },
        },

        { operation: 'addSlide', slideId: s6, template: { id: 'table-v2' } },
        { operation: 'updateText', slideId: s6, title: 'Quarterly cost breakdown', body: '' },
        {
          operation: 'updateVisualData', slideId: s6, visualData: {
            sourceLabel: 'Finance Ledger Q3',
            table: {
              headers: ['Unit', 'Budget', 'Actual', 'Variance'],
              rows: [
                ['Compute', 120, 108, '-10%'],
                ['Storage', 80, 74, '-8%'],
                ['Total', 200, 182, '-9%'],
              ],
              align: ['left', 'right', 'right', 'right'],
              highlightRow: 0,
              summaryRow: true,
            },
          },
        },

        { operation: 'addSlide', slideId: s7, template: { id: 'headline2' } },
        { operation: 'setSlideLayout', slideId: s7, layout: 'manifesto' },
        { operation: 'updateText', slideId: s7, title: 'Ship less. Make it unmistakable.', body: 'Focused design raises signal-to-noise.' },
        { operation: 'updateVisualData', slideId: s7, visualData: { masterOverride: { hideHeader: true } } },
      ],
    });

    const validation = studio.validateDeck(updated.id, updated.revision, ['en-US']);
    assert.equal(validation.ok, true, JSON.stringify(validation));

    const preflight = studio.preflightDeck(updated.id, updated.revision, 'en-US');
    assert.equal(preflight.ready, true, JSON.stringify(preflight.deckFindings));
    assert.equal(preflight.compositionFingerprints.length, 7);
    assert.equal(preflight.rubric.method, 'deterministic-and-heuristic');
    assert.equal(preflight.rubric.humanVisualReviewRequired, true);
    assert.ok(preflight.rubric.total >= 80, `Expected strong rubric total >=80, got ${preflight.rubric.total}`);
    assert.ok(!preflight.deckFindings.some((f) => f.code === 'CARD_MONOCULTURE' || f.code === 'MONOTONOUS_COMPOSITION_FINGERPRINT'));

    const svg1 = studio.slideSvg(updated.id, s1, undefined, 'en-US');
    assert.match(svg1, /<linearGradient/);
    const svg2 = studio.slideSvg(updated.id, s2, undefined, 'en-US');
    assert.match(svg2, /2 \/ 7/);
    assert.match(svg2, /SYSTEM BRIEF/);

    const pptx = await studio.exportDeck({ deckId: updated.id, expectedRevision: updated.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(pptx.bytes);
    const slide1Xml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slide1Xml, /<p:pic>/);
    const slide5Xml = await zip.file('ppt/slides/slide5.xml').async('string');
    assert.match(slide5Xml, /US-East/);
  } finally {
    studio.close();
  }
});

test('auditDeckPreflight detects CARD_MONOCULTURE and MONOTONOUS_COMPOSITION_FINGERPRINT on repetitive card decks', () => {
  const studio = new Studio(':memory:');
  try {
    const deck = studio.execute({ operation: 'createDeck', title: 'Monoculture Check', requestId: 'c-mono' });
    const s1 = deck.slides[0].id;
    const cmds = [{ operation: 'switchTemplate', slideId: s1, template: { id: 'title' } }, { operation: 'updateText', slideId: s1, title: 'Opening', body: 'Deck start' }];
    for (let i = 1; i <= 4; i++) {
      const sid = `00000000-0000-4000-8000-00000000009${i}`;
      cmds.push(
        { operation: 'addSlide', slideId: sid, template: { id: 'cards' } },
        { operation: 'updateText', slideId: sid, title: `Point ${i} headline`, body: '' },
        {
          operation: 'updateSmartItems', slideId: sid, items: [
            { id: `20000000-0000-4000-8000-000000000${i}01`, title: 'A', body: 'First column point.' },
            { id: `20000000-0000-4000-8000-000000000${i}02`, title: 'B', body: 'Second column point.' },
            { id: `20000000-0000-4000-8000-000000000${i}03`, title: 'C', body: 'Third column point.' },
          ],
        },
      );
    }
    const updated = studio.execute({ operation: 'batch_commands', deckId: deck.id, expectedRevision: 1, requestId: 'b-mono', commands: cmds });
    const preflight = studio.preflightDeck(updated.id, updated.revision, 'en-US');
    assert.ok(preflight.deckFindings.some((f) => f.code === 'CARD_MONOCULTURE'));
    assert.ok(preflight.deckFindings.some((f) => f.code === 'MONOTONOUS_COMPOSITION_FINGERPRINT'));
  } finally {
    studio.close();
  }
});

test('custom orange brand accent keeps WCAG contrast, eliminates mint leakage, and keeps footer anchors stable across split-right', () => {
  const theme = {
    id: 'scientific-research',
    name: 'Brand Orange',
    accent: '#F37021',
    background: '#FFFFFF',
    master: {
      footer: { left: 'AIF101 — Group 15', center: 'Final Demo', showSlideNumber: true, showTotalSlides: true },
    },
  };
  const slide = {
    id: 'brand-split-1',
    title: 'Workflow & Verification',
    body: 'Four stages from brief to human filter.',
    rows: [],
    template: { id: 'flow_chart' },
    layout: 'split-right',
    visualData: {
      subtitle: 'Human Gate Active',
      diagram: {
        nodes: [
          { id: 'n1', label: 'Brief', variant: 'icon-above', icon: 'file-text' },
          { id: 'n2', label: 'Draft', variant: 'icon-above', icon: 'sparkles', status: 'active', sublabel: '3 rounds' },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'en-US', theme, { index: 2, total: 5, master: theme.master });
  assert.deepEqual(inspectSceneQuality(scene), []);
  assert.ok(!scene.marks.some((m) => 'fill' in m && m.fill === '#CCFBF1'), 'Unexplained mint #CCFBF1 must not appear');
  const leftFooter = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'footer' && m.text === 'AIF101 — Group 15');
  assert.ok(leftFooter && leftFooter.kind === 'text' && leftFooter.x < 200, `Left footer drifted in split-right: ${leftFooter?.x}`);
});

test('proportional table allocates wider action columns and wraps multiline text without truncation', () => {
  const slide = {
    id: 'prop-table-1',
    title: 'Kế hoạch dự phòng rủi ro',
    body: '',
    rows: [],
    template: { id: 'table-v2' },
    visualData: {
      sourceLabel: 'Kịch bản thuyết trình nhóm 15',
      table: {
        headers: ['Rủi ro', 'Dấu hiệu nhận biết', 'Hành động ứng phó cụ thể'],
        rows: [
          [
            'Mất mạng',
            'Slide / demo không tải được quá 10 giây',
            'Bật ngay bản PPTX/PDF dự phòng đã lưu cục bộ trên máy thuyết trình',
          ],
          [
            'Cháy giờ 6 phút',
            'Còn 2 phút trước khi kết thúc ở slide 4',
            'Bỏ qua phần phụ lục, nói thẳng kết quả kiểm chứng và thông điệp kết',
          ],
          [
            'Quên 5W1H / AI',
            'Nhắc thiếu bước kiểm tra nguồn trước khi nộp',
            'Chỉ lỗi & sửa trực tiếp theo nguyên tắc Nếu... thì... để đảm bảo không sai 5W1H',
          ],
        ],
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'vi-VN');
  assert.deepEqual(inspectSceneQuality(scene), []);
  const grid = scene.marks.find(({ tableGrid }) => tableGrid)?.tableGrid;
  assert.ok(grid?.colWidths && grid.colWidths.length === 3, 'Expected proportional colWidths on TableGrid');
  assert.ok(grid.colWidths[2] > grid.colWidths[0] * 1.4, `Expected action column >> risk column, got ${grid.colWidths}`);
  assert.ok(grid?.rowHeights && grid.rowHeights.length === 4, 'Expected rowHeights for header + 3 rows');
  const tableTextMarks = scene.marks.filter((m) => m.kind === 'text' && m.targetId === 'table');
  assert.ok(!tableTextMarks.some((m) => m.truncated), 'Proportional wrapped cells should not truncate long Vietnamese actions');
  assert.ok(tableTextMarks.some((m) => m.text.includes('5W1H')), 'Full action text including 5W1H should appear in scene marks');
});

test('flowchart renders emphasized active gate and conditional rules strip cleanly without overlap', () => {
  const slide = {
    id: 'flow-rules-1',
    title: 'AI Workflow & Bộ lọc con người',
    body: 'AI tạo bản nháp nhanh, con người kiểm chứng 5W1H trước khi duyệt.',
    rows: [],
    template: { id: 'flow_chart' },
    visualData: {
      diagram: {
        nodes: [
          { id: 'n1', label: 'Đặt đề bài & Ẩn danh', sublabel: 'Che tên & link nội bộ', variant: 'icon-above', icon: 'file-text' },
          { id: 'n2', label: 'AI nháp 3 vòng', sublabel: 'Tổng hợp & đối chiếu', variant: 'icon-above', icon: 'sparkles' },
          { id: 'n3', label: 'Human Filter Gate', sublabel: 'Kiểm chứng 5W1H', variant: 'icon-above', icon: 'shield-check', status: 'active' },
          { id: 'n4', label: 'Xuất bản chuẩn', sublabel: 'Đủ nguồn & KPI', variant: 'icon-above', icon: 'check-circle' },
        ],
        edges: [
          { from: 'n1', to: 'n2' },
          { from: 'n2', to: 'n3' },
          { from: 'n3', to: 'n4' },
        ],
        rules: [
          { condition: 'Nếu thiếu 5W1H', action: 'Trả về AI bổ sung đúng dữ kiện còn thiếu trước khi ghép bảng.', icon: 'alert-circle' },
          { condition: 'Nếu giọng khô / sáo', action: 'Viết lại câu khẳng định ngắn với số liệu đối chiếu cụ thể.', icon: 'sparkles' },
          { condition: 'Nếu trích sai nguồn', action: 'Chặn phát hành ngay, đối chiếu lại tài liệu gốc rồi mới ký duyệt.', icon: 'shield-check' },
        ],
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'vi-VN');
  assert.deepEqual(inspectSceneQuality(scene), []);
  const diagramText = scene.marks.filter((m) => m.kind === 'text' && m.targetId === 'diagram');
  assert.ok(!diagramText.some((m) => m.truncated), 'Flowchart nodes and rule cards should not truncate');
  assert.ok(diagramText.some((m) => m.text.includes('Nếu thiếu 5W1H')), 'Rule condition missing from scene');
  assert.ok(diagramText.some((m) => m.text.includes('Chặn phát hành ngay')), 'Rule action missing from scene');
  const ruleHeading = diagramText.find((m) => m.text.includes('Nếu thiếu 5W1H'));
  const nodeTexts = diagramText.filter((m) => m.text.includes('Human Filter Gate'));
  assert.ok(ruleHeading && nodeTexts.length > 0 && ruleHeading.y > nodeTexts[0].y + 80,
    'Conditional rules strip should sit cleanly below the workflow node row');
});

test('Gantt axes do not reinterpret 100 input weeks as 16 weeks', () => {
  for (const [locale, tick] of [['en-US', 'W100'], ['vi-VN', 'T100']]) {
    const scene = compileSlide({ title: 'Delivery schedule', body: '', rows: [], template: { id: 'gantt_chart' },
      visualData: { diagram: { nodes: [{ id: 'audit', label: 'Audit', start: 0, end: 100 }] } },
    }, undefined, locale);
    assert.ok(scene.marks.some((mark) => mark.kind === 'text' && mark.text === tick), tick);
  }
});

test('true-scale Gantt renders week domain ticks W1..W8, proportional bars, and milestone diamond without overlap', () => {
  const slide = {
    id: 'gantt-true-scale',
    title: 'Project Delivery Schedule (Weeks 1–8)',
    body: 'Overlapping build and QA windows leading to week 8 launch.',
    rows: [],
    template: { id: 'gantt_chart' },
    visualData: {
      valueUnit: 'W',
      diagram: {
        nodes: [
          { id: 't1', label: 'Discovery', start: 1, end: 2, status: 'done' },
          { id: 't2', label: 'Design', start: 2, end: 4, status: 'done' },
          { id: 't3', label: 'Development', start: 4, end: 7, status: 'active' },
          { id: 't4', label: 'QA Verification', start: 6, end: 8, status: 'planned' },
          { id: 't5', label: 'Launch', start: 8, end: 8, role: 'milestone', status: 'milestone' },
        ],
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'en-US');
  assert.deepEqual(inspectSceneQuality(scene), []);
  const diagramTexts = scene.marks.filter((m) => m.kind === 'text' && m.targetId === 'diagram');
  assert.ok(diagramTexts.some((m) => m.text === 'W1'), 'Expected W1 axis tick');
  assert.ok(diagramTexts.some((m) => m.text === 'W8'), 'Expected W8 axis tick');
  assert.ok(!diagramTexts.some((m) => m.text === 'W16'), 'Hardcoded W16 should not appear on weeks 1-8 chart');
  const bars = scene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.height < 120 && m.width < 1200);
  assert.ok(bars.length >= 4, `Expected >=4 task bars, got ${bars.length}`);
  const discoveryBar = bars[0];
  const devBar = bars[2];
  assert.ok(devBar.width > discoveryBar.width * 2.2, `Expected 3-week dev bar (${devBar.width}) > 2.2x 1-week discovery bar (${discoveryBar.width})`);
  const polygons = scene.marks.filter((m) => m.kind === 'polygon' && m.targetId === 'diagram');
  assert.equal(polygons.length, 1, 'Expected 1 milestone diamond polygon for Launch');
});

test('user_testimonial renders body quote once inside quote card without subtitle duplication', () => {
  const slide = {
    id: 'quote-nodup',
    title: 'Editorial principle',
    body: 'Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.',
    rows: [],
    template: { id: 'user_testimonial' },
    visualData: { sourceLabel: 'Antoine de Saint-Exupéry' },
  };
  const scene = compileSlide(slide, undefined, 'en-US', { id: 'editorial-premium' });
  assert.deepEqual(inspectSceneQuality(scene), []);
  const textMarks = scene.marks.filter((m) => m.kind === 'text');
  const bodyMarks = textMarks.filter((m) => m.targetId === 'body');
  const quoteMarks = textMarks.filter((m) => m.targetId === 'quote');
  assert.equal(bodyMarks.length, 0, 'user_testimonial should not emit slide.body above the quote card');
  assert.ok(quoteMarks.some((m) => m.text.includes('Perfection is achieved')), 'Expected quote inside quote card');
  assert.ok(quoteMarks.some((m) => m.text.includes('Saint-Exupéry')), 'Expected attribution inside quote card');
});

test('standard slide with side-placed image shape composes title and body in opposite column', () => {
  const slide = {
    id: 'editorial-split-shape',
    title: 'Pair editorial prose with clear geometry',
    body: 'A single structured visual anchors the reader without competing with the headline.',
    rows: [],
    template: { id: 'standard' },
    shapes: [{
      id: '00000000-0000-4000-8000-00000000e102',
      shape: 'image',
      geometry: { x: 1020, y: 240, width: 820, height: 540 },
      fill: '#FFFFFF',
      assetSha256: 'a'.repeat(64),
    }],
  };
  const scene = compileSlide(slide, undefined, 'en-US', { id: 'editorial-premium' });
  const headingAndBody = scene.marks.filter((m) => m.kind === 'text' && (m.targetId === 'title' || m.targetId === 'body'));
  assert.ok(headingAndBody.length >= 2);
  for (const m of headingAndBody) {
    assert.ok(m.bounds.x + m.bounds.width <= 960, `Expected text left of side visual, got right=${m.bounds.x + m.bounds.width}`);
    assert.ok(m.bounds.y >= 240, `Expected vertically balanced title/body beside artwork, got y=${m.bounds.y}`);
  }
});

test('step_chevrons scales height proportionally and indents non-first step text clear of notch', () => {
  const slide = {
    id: 'chevron-prop',
    title: 'Ba bước kiểm tra nhanh',
    body: 'Tránh cắt chữ trên đầu mũi tên khi xuất.',
    rows: [],
    template: { id: 'step_chevrons' },
    items: [
      { id: '1', title: 'Hỏi mục tiêu', body: 'Xác định một quyết định.' },
      { id: '2', title: 'So sánh phương án', body: 'Đặt hai lựa chọn cạnh nhau.' },
      { id: '3', title: 'Phân công việc', body: 'Chốt người phụ trách.' },
    ],
  };
  const scene = compileSlide(slide, undefined, 'vi-VN');
  assert.deepEqual(inspectSceneQuality(scene), []);
  const polys = scene.marks.filter((m) => m.kind === 'polygon' && m.targetId === 'diagram');
  assert.equal(polys.length, 3);
  for (const p of polys) {
    const ys = p.points.map(([, y]) => y);
    const height = Math.max(...ys) - Math.min(...ys);
    assert.ok(height <= 280 && height >= 180, `Expected proportional chevron height 180..280, got ${height}`);
  }
  const secondStepLeft = Math.min(...polys[1].points.map(([x]) => x));
  const secondStepTexts = scene.marks.filter((m) => m.kind === 'text' && m.targetId === 'diagram' && m.bounds.x > secondStepLeft && m.bounds.x < secondStepLeft + 200);
  assert.ok(secondStepTexts.length >= 2);
  for (const t of secondStepTexts) {
    assert.ok(t.bounds.x >= secondStepLeft + 48, `Expected >=48px notch clearance on step 2, got ${t.bounds.x - secondStepLeft}`);
  }
});

test('compact table-v2 uses larger legible typography and stores sizes on TableGrid', () => {
  const slide = {
    id: 'compact-table',
    title: 'Department variance summary',
    body: '',
    rows: [],
    template: { id: 'table-v2' },
    visualData: {
      table: {
        headers: ['Division', 'Allocated', 'Spent', 'Remaining'],
        rows: [
          ['Compute', 110, 92, 18],
          ['Fieldwork', 80, 58, 22],
          ['Total Portfolio', 190, 150, 40],
        ],
        summaryRow: true,
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'en-US');
  assert.deepEqual(inspectSceneQuality(scene), []);
  const grid = scene.marks.find(({ tableGrid }) => tableGrid)?.tableGrid;
  assert.ok(grid?.headerSize && grid.headerSize >= 26, `Expected compact headerSize >= 26, got ${grid?.headerSize}`);
  assert.ok(grid?.bodySize && grid.bodySize >= 24, `Expected compact bodySize >= 24, got ${grid?.bodySize}`);
  assert.deepEqual(grid.rows.map((row) => row.map(({ align }) => align)),
    Array.from({ length: 4 }, () => ['left', 'right', 'right', 'right']));
  const numeric = scene.marks.find((mark) => mark.kind === 'text' && mark.text === '110');
  assert.equal(numeric?.align, 'end');
  assert.equal(numeric?.tabularNums, true);
});

test('dense Vietnamese tables keep wrapped text within each row and disclose omitted rows', () => {
  const rows = Array.from({ length: 8 }, (_, index) => [
    `Điểm khảo sát ${index + 1}`, 'Đã đối chiếu với biên bản và dữ liệu tổng hợp của nhóm kiểm tra độc lập', index,
  ]);
  const slot = { x: 80, y: 320, width: 640, height: 390 };
  const marks = compileVisualTemplate({ title: 'Kết quả khảo sát', body: '', rows: [], template: { id: 'table-v2' },
    visualData: { table: { headers: ['Địa điểm', 'Kết quả xác minh', 'Số lỗi'], rows } } }, slot, 'vi-VN');
  const grid = marks.find(({ tableGrid }) => tableGrid)?.tableGrid;
  assert.ok(grid.omittedRows > 0);
  assert.equal(grid.rows.length - 1 + grid.omittedRows, rows.length);
  assert.ok(marks.some((mark) => mark.kind === 'text' && mark.text === `Hiển thị ${grid.rows.length - 1}/${rows.length} dòng`));
  const boundaries = grid.rowHeights.slice(0, -1).map((_, index) =>
    grid.y + grid.rowHeights.slice(0, index + 1).reduce((sum, height) => sum + height, 0));
  for (const mark of marks.filter((mark) => mark.kind === 'text' && mark.tableGridPart)) {
    assert.ok(!boundaries.some((y) => y > mark.bounds.y && y < mark.bounds.y + mark.bounds.height), mark.text);
  }
  assert.ok(grid.y + grid.height < slot.y + slot.height);
});

test('table alignment respects explicit settings and treats mixed columns as text', () => {
  const scene = compileSlide({ title: 'Kết quả đo', body: '', rows: [], template: { id: 'table-v2' },
    visualData: { table: { headers: ['Mẫu', 'Trạng thái số', 'Trạng thái', 'Lần đo'],
      rows: [['A', 2, 0, 3], ['B', 4, 'Chờ', null]], align: ['left', 'left'] } },
  }, undefined, 'vi-VN');
  const grid = scene.marks.find(({ tableGrid }) => tableGrid)?.tableGrid;
  assert.deepEqual(grid.rows[0].map(({ align }) => align), ['left', 'left', 'left', 'right']);
});

test('action-number hero single KPI uses full-width asymmetric composition with right-hand context', () => {
  const slide = {
    id: 'hero-kpi-single',
    title: 'Độ tương phản trên nền tối',
    body: 'Giữ tỷ lệ tương phản đạt chuẩn WCAG AA.',
    rows: [],
    template: { id: 'action-number' },
    visualData: {
      metrics: [{ label: 'Tỷ lệ tương phản tối thiểu', value: 4.5, unit: ':1', context: 'Chữ thân trên nền tối #0B1220' }],
    },
  };
  const scene = compileSlide(slide, undefined, 'vi-VN', { id: 'dark-professional' });
  assert.deepEqual(inspectSceneQuality(scene), []);
  const kpiCards = scene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'kpi' && m.width >= 1400 && m.height >= 100);
  assert.equal(kpiCards.length, 1, 'Expected full-width hero card instead of small left box');
  const heroNum = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'kpi' && m.text.includes('4,5:1'));
  assert.ok(heroNum && heroNum.size >= 80, `Expected hero numeral >= 80px, got ${heroNum?.size}`);
  const contextMark = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'kpi' && m.text.includes('#0B1220'));
  assert.ok(contextMark && contextMark.bounds.x >= 800, 'Expected context placed in right interpretation column');
});

test('research-method elevates key finding band above question/method/sample and attribution footer', () => {
  const slide = {
    id: 'research-hierarchy',
    title: 'Thiết kế thực nghiệm đối chứng',
    body: 'Cấu trúc hóa câu hỏi, phương pháp, mẫu và giới hạn.',
    rows: [],
    template: { id: 'research-method' },
    visualData: {
      research: {
        question: 'Trang chiếu ít chữ hơn có tăng điểm nhớ ý chính không?',
        method: 'Hai nhóm nghe cùng bài giảng 15 phút.',
        sample: 'n = 48',
        results: 'Nhóm trang chiếu cô đọng trả lời đúng cao hơn.',
        limitation: 'Mẫu minh họa tổng hợp.',
        source: 'SlideForge',
      },
    },
  };
  const scene = compileSlide(slide, undefined, 'vi-VN', { id: 'scientific-research' });
  assert.deepEqual(inspectSceneQuality(scene), []);
  const findingLabel = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'research' && m.text === 'KẾT QUẢ CHÍNH');
  const questionLabel = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'research' && m.text === 'Câu hỏi');
  const limitLabel = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'research' && m.text === 'Giới hạn');
  assert.ok(findingLabel && questionLabel && limitLabel);
  assert.ok(findingLabel.y < questionLabel.y && questionLabel.y < limitLabel.y, 'Expected Results band -> Context row -> Limitation strip');
});

test('user_testimonial and compare-clean hug compact content height cleanly', () => {
  const quoteSlide = {
    id: 'quote-hug',
    title: 'Editorial principle',
    body: 'Perfection is achieved when there is nothing left to take away.',
    rows: [],
    template: { id: 'user_testimonial' },
    visualData: { sourceLabel: 'Saint-Exupéry' },
  };
  const quoteScene = compileSlide(quoteSlide, undefined, 'en-US', { id: 'editorial-premium' });
  assert.deepEqual(inspectSceneQuality(quoteScene), []);
  const quoteBox = quoteScene.marks.find((m) => m.kind === 'rect' && m.targetId === 'quote' && m.width > 1200);
  assert.ok(quoteBox && quoteBox.height <= 420, `Expected hugged quote box <= 420px, got ${quoteBox?.height}`);

  const cmpSlide = {
    id: 'cmp-hug',
    title: 'Less Is More',
    body: 'Compare two ways.',
    rows: [],
    template: { id: 'stackDiagram' },
    layout: 'compare-clean',
    items: [
      { id: '1', badge: 'A', title: 'Option A', body: 'When you study, choose one task.' },
      { id: '2', badge: 'B', title: 'Option B', body: 'Finish one task first.' },
    ],
  };
  const cmpScene = compileSlide(cmpSlide, undefined, 'en-US', { id: 'minimal-swiss' });
  assert.deepEqual(inspectSceneQuality(cmpScene), []);
  const cards = cmpScene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.width > 700 && m.height > 100);
  assert.equal(cards.length, 2);
  assert.ok(cards[0].height <= 340, `Expected hugged compare-clean card <= 340px, got ${cards[0].height}`);
});

test('scene geometry ignores off-canvas marks and counts narrow visible intersections', () => {
  const scene = { width: 480, height: 270, background: '#fff', title: 'Visible bounds', marks: [
    { kind: 'rect', targetId: 'visible', x: -10, y: 30, width: 10.005, height: 10, fill: '#000' },
    { kind: 'rect', targetId: 'outside', x: 480, y: 240, width: 40, height: 60, fill: '#000' },
  ] };
  const metrics = measureSceneGeometry(scene);
  assert.equal(metrics.contentCoverage, 0.001);
  assert.equal(metrics.bottomVoidRatio, 0.852);
});

test('short reference lists center their panel within the available content area', () => {
  const sparseBody = {
    id: 'sparse-citations',
    title: 'References',
    body: 'Two brief citations.',
    rows: [],
    template: { id: 'citation-list' },
    visualData: {
      citations: [
        { key: '[1]', authors: 'Nguyen, A.', year: 2025, title: 'Concise Slide Study', venue: 'EdTech' },
        { key: '[2]', authors: 'Tran, B.', year: 2024, title: 'Cognitive Load', venue: 'UX Conf' },
      ],
    },
  };
  const slot = planSlide(sparseBody).contentSlot;
  const boxedScene = compileSlide(sparseBody, undefined, 'en-US', { id: 'academic-professional' });
  const panel = boxedScene.marks.find((mark) => mark.kind === 'rect' && mark.targetId === 'citations');
  assert.ok(panel);
  assert.ok(Math.abs(panel.y + panel.height / 2 - (slot.y + slot.height / 2)) <= 1);
  const sparseScene = compileSlide(sparseBody, undefined, 'en-US', { id: 'scientific-research' });
  assert.ok(!critiqueSlideDesign(sparseBody, sparseScene, [], 'en-US').issues.some(({ code }) => code === 'BOTTOM_VOID_IMBALANCE'));
});

test('measureSceneGeometry, BOTTOM_VOID_IMBALANCE, and IMAGE_ASPECT_MISMATCH calibrate density and framing', () => {
  const sparseBody = { title: 'Sparse draft', body: 'An isolated statement.', rows: [], template: { id: 'standard' } };
  const sparseScene = compileSlide(sparseBody, undefined, 'en-US', { id: 'scientific-research' });
  const sparseMetrics = measureSceneGeometry(sparseScene);
  assert.ok(sparseMetrics.bottomVoidRatio > 0.45, `Expected sparse body bottomVoidRatio > 0.45, got ${sparseMetrics.bottomVoidRatio}`);
  assert.ok(sparseMetrics.contentCoverage < 0.28, `Expected sparse body contentCoverage < 0.28, got ${sparseMetrics.contentCoverage}`);
  const sparseCritique = critiqueSlideDesign(sparseBody, sparseScene, [], 'en-US');
  assert.ok(sparseCritique.issues.some((i) => i.code === 'BOTTOM_VOID_IMBALANCE' && i.severity === 'warning'));

  const assetHash = 'a'.repeat(64);
  const stretchedSlide = {
    id: 'stretched-img',
    title: 'Hardware prototype',
    body: 'Wide photo placed in a tall portrait frame without cover fit.',
    rows: [],
    template: { id: 'standard' },
    shapes: [{
      id: 'b'.repeat(32).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5'),
      geometry: { x: 1200, y: 260, width: 320, height: 640 },
      shape: 'image',
      assetSha256: assetHash,
    }],
  };
  const imgScene = compileSlide(stretchedSlide, undefined, 'en-US', { id: 'modern-technology' }, {
    assetDimensions: new Map([[assetHash, { width: 1600, height: 900 }]]),
  });
  const imgMetrics = measureSceneGeometry(imgScene);
  assert.equal(imgMetrics.imageAspectMismatches, 1);
  const imgCritique = critiqueSlideDesign(stretchedSlide, imgScene, [], 'en-US');
  assert.ok(imgCritique.issues.some((i) => i.code === 'IMAGE_ASPECT_MISMATCH' && i.severity === 'warning'));
});

test('bento layout supports 2-item and 5-item asymmetric grids and split-left adapts to longer narrative copy', () => {
  for (const count of [2, 5]) {
    const items = Array.from({ length: count }, (_, idx) => ({
      id: `20000000-0000-4000-8000-00000000000${idx + 1}`,
      title: `Pillar ${idx + 1}`,
      body: idx === 0 ? 'Primary anchor with broader narrative context.' : 'Supporting concise takeaway.',
    }));
    const slide = { title: `Bento ${count}-item composition`, body: '', rows: [], template: { id: 'textBoxGrid' }, layout: 'bento', items };
    const plan = planSlide(slide, 'sans');
    assert.equal(plan.canFit, true);
    assert.equal(plan.groups.length, count);
    assert.ok(plan.groups[0].width > plan.groups[1].width, `Expected hero span on ${count}-item bento`);
    const scene = compileSlide(slide, plan, 'en-US', { id: 'minimal-swiss' });
    assert.equal(inspectTextGeometry(scene).length, 0);
  }

  const longSplit = {
    title: 'Hệ thống phân tích dữ liệu đa chiều cho báo cáo tự đọc',
    body: 'Đoạn giải thích chi tiết bằng tiếng Việt dài hơn ngưỡng 90 ký tự để kiểm tra độ rộng cột văn bản tự động mở rộng hợp lý.',
    rows: [{ label: 'Q1', value: 12 }, { label: 'Q2', value: 18 }, { label: 'Q3', value: 25 }],
    template: { id: 'chart_column' },
    layout: 'split-left',
  };
  const splitPlan = planSlide(longSplit, 'sans');
  assert.equal(splitPlan.headerWidth, 660);
  assert.equal(splitPlan.contentSlot.x, 780);
  assert.equal(splitPlan.canFit, true);
});

test('critiqueSlideDesign detects GENERIC_TOPIC_TITLE and OVERCROWDED_CANVAS per McKinsey and whitespace standards', () => {
  const genericTopicSlide = {
    title: 'Overview',
    body: 'Key system components and latency findings.',
    rows: [],
    template: { id: 'textBoxGrid' },
    items: [
      { id: '30000000-0000-4000-8000-000000000001', title: 'Cache hit', body: 'Edge nodes serve 84% of reads.' },
      { id: '30000000-0000-4000-8000-000000000002', title: 'Fallback', body: 'Origin handles cold misses.' },
    ],
  };
  const genericPlan = planSlide(genericTopicSlide, 'sans');
  const genericScene = compileSlide(genericTopicSlide, genericPlan, 'en-US', { id: 'modern-technology' });
  const genericCritique = critiqueSlideDesign(genericTopicSlide, genericScene, [], 'en-US');
  assert.ok(genericCritique.issues.some((i) => i.code === 'GENERIC_TOPIC_TITLE' && i.severity === 'info'));

  const actionTitleSlide = { ...genericTopicSlide, title: 'Q3 latency fell 42% after edge caching' };
  const actionScene = compileSlide(actionTitleSlide, planSlide(actionTitleSlide, 'sans'), 'en-US', { id: 'modern-technology' });
  const actionCritique = critiqueSlideDesign(actionTitleSlide, actionScene, [], 'en-US');
  assert.equal(actionCritique.issues.some((i) => i.code === 'GENERIC_TOPIC_TITLE'), false);

  const crowdedWords = Array.from({ length: 50 }, (_, idx) => `word${idx}`).join(' ');
  const crowdedSlide = {
    title: 'Dense operational checklist across regional clusters',
    body: crowdedWords,
    rows: [],
    template: { id: 'textBoxGrid' },
    items: [
      { id: '30000000-0000-4000-8000-000000000003', title: 'Cluster A', body: 'Replicate shards every 5 minutes.' },
      { id: '30000000-0000-4000-8000-000000000004', title: 'Cluster B', body: 'Audit failovers weekly.' },
    ],
  };
  const compiledCrowded = compileSlide(crowdedSlide, planSlide(crowdedSlide, 'sans'), 'en-US', { id: 'modern-technology' });
  const crowdedScene = {
    ...compiledCrowded,
    marks: [
      ...compiledCrowded.marks,
      { kind: 'rect', targetId: 'dense-block', x: 40, y: 60, width: 1840, height: 960, fill: '#F8FAFC' },
    ],
  };
  assert.ok(measureSceneGeometry(crowdedScene).contentCoverage > 0.84);
  const crowdedCritique = critiqueSlideDesign(crowdedSlide, crowdedScene, [], 'en-US');
  assert.ok(crowdedCritique.issues.some((i) => i.code === 'OVERCROWDED_CANVAS' && i.severity === 'warning'));
});

test('image masks, multi-image use-case grids, asymmetric collage mosaic, and team circular portraits render cleanly', () => {
  const hash1 = '1'.repeat(64);
  const hash2 = '2'.repeat(64);
  const hash3 = '3'.repeat(64);
  const hash4 = '4'.repeat(64);
  const resolver = (sha) => ({ mime: 'image/png', base64: Buffer.from(`img-${sha.slice(0, 4)}`).toString('base64') });

  // 1. All 7 mask shapes emit valid SVG clipPath geometry on photo-split-left
  const maskExpectations = [
    ['circle', /<clipPath id="mask-c-\d+"><circle /],
    ['pill', /<clipPath id="mask-p-\d+"><rect [^>]*rx="/],
    ['arch', /<clipPath id="mask-a-\d+"><path d="M /],
    ['diamond', /<clipPath id="mask-d-\d+"><polygon points="/],
    ['hexagon', /<clipPath id="mask-h-\d+"><polygon points="/],
    ['rounded', /<clipPath id="mask-r-\d+"><rect [^>]*rx="/],
    ['none', /<image /],
  ];
  for (const [mask, pattern] of maskExpectations) {
    const splitSlide = {
      title: `Editorial split with ${mask} mask`,
      body: 'Framing story beside high-resolution imagery.',
      rows: [],
      template: { id: 'image' },
      layout: 'photo-split-left',
      visualData: { mediaMeta: { assetSha256: hash1, fit: 'cover', mask } },
    };
    const scene = compileSlide(splitSlide, planSlide(splitSlide, 'sans'), 'en-US', { id: 'editorial-premium' });
    const svg = renderSvg(scene, resolver);
    assert.match(svg, pattern, `Expected clipPath pattern for mask=${mask}`);
  }

  // 2. Multi-image textgrid_photos with per-item imageAssetSha256 & imageMask + two-tier captions
  const multiUseCaseSlide = {
    title: 'Four field deployments across distinct environments',
    body: '',
    rows: [],
    template: { id: 'textgrid_photos' },
    items: [
      { id: '40000000-0000-4000-8000-000000000001', title: 'Coastal Sensor', body: 'Salt-spray telemetry node.', imageAssetSha256: hash1, imageMask: 'circle' },
      { id: '40000000-0000-4000-8000-000000000002', title: 'Alpine Relay', body: 'Solar-powered ridge station.', imageAssetSha256: hash2, imageMask: 'arch' },
      { id: '40000000-0000-4000-8000-000000000003', title: 'Urban Roof', body: 'Sub-millisecond city mesh.', imageAssetSha256: hash3, imageMask: 'diamond' },
      { id: '40000000-0000-4000-8000-000000000004', title: 'Lab Rig', body: 'Automated calibration bench.', imageAssetSha256: hash4, imageMask: 'hexagon' },
    ],
  };
  const multiScene = compileSlide(multiUseCaseSlide, planSlide(multiUseCaseSlide, 'sans'), 'en-US', { id: 'modern-technology' });
  const multiSvg = renderSvg(multiScene, resolver);
  assert.equal((multiSvg.match(/<image /g) ?? []).length, 4);
  assert.match(multiSvg, /mask-c-/);
  assert.match(multiSvg, /mask-a-/);
  assert.match(multiSvg, /mask-d-/);
  assert.match(multiSvg, /mask-h-/);
  assert.equal(inspectTextGeometry(multiScene).length, 0);

  // 3. Asymmetric 3-item collage mosaic gives item[0] full height hero column
  const mosaicSlide = {
    title: 'Product hardware and workshop highlights',
    body: '',
    rows: [],
    template: { id: 'collage' },
    items: [
      { id: '50000000-0000-4000-8000-000000000001', title: 'Primary Rig', body: 'Hero enclosure assembly.', imageAssetSha256: hash1 },
      { id: '50000000-0000-4000-8000-000000000002', title: 'Optical Array', body: 'Dual-lens calibration.', imageAssetSha256: hash2 },
      { id: '50000000-0000-4000-8000-000000000003', title: 'Field Kit', body: 'Portable ruggedized case.', imageAssetSha256: hash3 },
    ],
  };
  const mosaicScene = compileSlide(mosaicSlide, planSlide(mosaicSlide, 'sans'), 'en-US', { id: 'minimal-swiss' });
  const mosaicImages = mosaicScene.marks.filter((m) => m.kind === 'image');
  assert.equal(mosaicImages.length, 3);
  assert.ok(mosaicImages[0].height > mosaicImages[1].height * 1.5, 'Expected left hero tile taller than right stacked tiles');

  // 4. Team template defaults to circular portrait clipPath
  const teamSlide = {
    title: 'Core research leads',
    body: '',
    rows: [],
    template: { id: 'team' },
    items: [
      { id: '60000000-0000-4000-8000-000000000001', title: 'Dr. Minh Tran', body: 'Lead Systems Architect', imageAssetSha256: hash1 },
      { id: '60000000-0000-4000-8000-000000000002', title: 'Elena Novak', body: 'Design Systems Lead', imageAssetSha256: hash2 },
    ],
  };
  const teamSvg = renderSvg(compileSlide(teamSlide, planSlide(teamSlide, 'sans'), 'en-US', { id: 'editorial-premium' }), resolver);
  assert.equal((teamSvg.match(/<clipPath id="mask-c-/g) ?? []).length, 2);
});

test('stock image helper filters watermarks, detects image signatures, and EN/VI icon synonyms resolve', () => {
  assert.equal(isWatermarkFreeCandidate({
    downloadUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg',
    width: 1920,
    height: 1080,
    mime: 'image/jpeg',
    title: 'Modern glass bridge',
  }, { minWidth: 800, orientation: 'landscape' }), true);

  assert.equal(isWatermarkFreeCandidate({
    downloadUrl: 'https://www.shutterstock.com/image-photo/bridge-123.jpg',
    width: 1920,
    height: 1080,
    mime: 'image/jpeg',
  }), false);

  assert.equal(isWatermarkFreeCandidate({
    downloadUrl: 'https://example.org/portrait.jpg',
    width: 900,
    height: 1400,
    mime: 'image/jpeg',
  }, { orientation: 'landscape' }), false);

  assert.ok(
    scoreCandidate({ width: 1920, height: 1080, license: 'CC0' }, { orientation: 'landscape' })
    > scoreCandidate({ width: 900, height: 800, license: 'CC-BY' }, { orientation: 'landscape' }),
  );

  assert.equal(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(detectImageMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), 'image/png');
  assert.equal(detectImageMime(Buffer.from('RIFF1234WEBP', 'ascii')), 'image/webp');
  assert.equal(detectImageMime(Buffer.from('<svg></svg>', 'utf8')), undefined);

  const parsed = parseArgs(['--query', 'sustainable city', '--count', '3', '--orientation', 'landscape', '--dry-run']);
  assert.equal(parsed.query, 'sustainable city');
  assert.equal(parsed.count, 3);
  assert.equal(parsed.dryRun, true);

  // Verify expanded EN & VI icon synonyms resolve to valid Lucide icons
  for (const query of ['ai', 'trí tuệ nhân tạo', 'tài chính', 'y tế', 'ra mắt', 'toàn cầu', 'chất lượng', 'rủi ro']) {
    const matches = searchIcons(query);
    assert.ok(matches.length >= 1, `Expected icon match for "${query}"`);
    assert.ok(getIconMeta(matches[0].id), `Icon "${matches[0].id}" missing metadata`);
  }
});

test('auditDeckPreflight blocks empty slides and detects decorative clutter behind text', () => {
  const emptySlide = {
    id: '00000000-0000-4000-8000-000000000901',
    title: '',
    body: '',
    rows: [],
  };
  const emptyDeck = {
    version: 1,
    id: '00000000-0000-4000-8000-000000000900',
    revision: 1,
    title: 'Blank Draft',
    slides: [emptySlide],
    sourceLocale: 'en-US',
  };
  const emptyScene = { width: 1920, height: 1080, background: '#FFFFFF', title: '', marks: [] };
  const emptyReport = auditDeckPreflight(emptyDeck, [{ slide: emptySlide, scene: emptyScene }], 'en-US');
  assert.equal(emptyReport.ready, false);
  assert.ok(emptyReport.rubric.hardFailures.includes('EMPTY_SLIDE'));
  assert.ok(emptyReport.rubric.total <= 40, `Expected empty deck <= 40, got ${emptyReport.rubric.total}`);

  const clutteredSlide = {
    id: '00000000-0000-4000-8000-000000000902',
    title: 'Less Is More',
    body: 'Clarity over clutter.',
    rows: [],
    template: { id: 'title' },
  };
  const clutteredScene = {
    width: 1920,
    height: 1080,
    background: '#F7F6F3',
    title: 'Less Is More',
    marks: [
      { kind: 'line', x1: 100, y1: 200, x2: 520, y2: 360, stroke: '#D6D2C9', strokeWidth: 2, targetId: 'decor:1' },
      { kind: 'rect', x: 140, y: 240, width: 220, height: 90, fill: 'none', stroke: '#D6D2C9', strokeWidth: 2, targetId: 'decor:2' },
      {
        kind: 'text',
        text: 'Less Is More',
        x: 120,
        y: 300,
        size: 64,
        weight: 700,
        fill: '#111111',
        textRole: 'cover',
        targetId: 'title',
        bounds: { x: 120, y: 245, width: 420, height: 70 },
      },
    ],
  };
  const critique = critiqueSlideDesign(clutteredSlide, clutteredScene, [], 'en-US');
  assert.ok(critique.issues.some((issue) => issue.code === 'BACKGROUND_TEXT_CLUTTER'));
});

test('dense Vietnamese table-v2 cells adaptively wrap and step font size down instead of truncating', () => {
  const studio = new Studio(':memory:');
  try {
    const base = studio.execute({ operation: 'createDeck', title: 'Dense Table', locale: 'vi-VN', requestId: 'tbl-vi-1' });
    const slideId = base.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: base.id,
      expectedRevision: 1,
      requestId: 'tbl-vi-2',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'table-v2' } },
        { operation: 'updateText', slideId, title: 'Kịch bản dự phòng khi demo trực tiếp', body: '' },
        {
          operation: 'updateVisualData',
          slideId,
          visualData: {
            table: {
              headers: ['Rủi ro', 'Tình huống phát sinh', 'Phương án xử lý chi tiết cho nhóm vận hành'],
              rows: [
                ['Mất mạng', 'Không truy cập được dịch vụ ngoài khi đang trình bày', 'Dùng bộ ảnh chụp và file PDF đã lưu sẵn ngoại tuyến trên máy chiếu'],
                ['Ảo giác', 'Sinh sai thông tin 5W1H ngay trong lúc kiểm thử live', 'Chỉ rõ lỗi sai ngay lập tức và sửa trực tiếp theo quy tắc kiểm chứng nguồn'],
                ['Cháy giờ', 'Thao tác minh họa kéo dài quá khung sáu phút quy định', 'Chỉ trình diễn trực tiếp vòng hai và nhắc mốc thời gian ở phút thứ tư'],
              ],
            },
          },
        },
      ],
    });
    const svg = studio.slideSvg(deck.id, slideId, undefined, 'vi-VN');
    assert.ok(!svg.includes('…'), 'Dense Vietnamese table cells should wrap cleanly without ellipsis');
    assert.equal(studio.validateSlide(deck.id, slideId, 'vi-VN').ok, true);
  } finally {
    studio.close();
  }
});

test('Slice B: 2-spoke hub-and-spoke arranges horizontally with sublabel/icon, cycle renders body text, and KPI infers comparator', () => {
  const hubScene = compileSlide({
    title: 'Hai chế độ vận hành chính',
    body: '',
    rows: [],
    template: { id: 'hub_and_spoke' },
    visualData: {
      diagram: {
        nodes: [
          { id: 'core', label: 'ORBIT Core', role: 'hub' },
          { id: 'sync', label: 'Sync Team', sublabel: 'Họp nhanh 15 phút', icon: 'users', role: 'spoke' },
          { id: 'async', label: 'Async Spec', sublabel: 'Cập nhật tài liệu', icon: 'file-text', role: 'spoke' },
        ],
      },
    },
  }, undefined, 'vi-VN', { id: 'academic-professional' });
  const spokeTexts = hubScene.marks.filter((m) => m.kind === 'text' && (m.text.includes('15 phút') || m.text.includes('Cập nhật')));
  assert.equal(spokeTexts.length, 2);
  const spokeRects = hubScene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.width >= 200 && m.width < 600);
  assert.equal(spokeRects.length, 2);
  assert.ok(Math.abs(spokeRects[0].y - spokeRects[1].y) <= 1, 'Two spokes should align horizontally on same row');
  assert.ok(Math.abs(spokeRects[0].x - spokeRects[1].x) >= 300, 'Two spokes should separate left/right of hub');

  const cycleScene = compileSlide({
    title: 'Chu trình phản hồi nhanh',
    body: '',
    rows: [],
    template: { id: 'cycle_diagram' },
    items: [
      { id: 'c1', title: 'Đo lường', body: 'Thu thập log mỗi ngày' },
      { id: 'c2', title: 'Phân tích', body: 'Tìm điểm nghẽn chính' },
      { id: 'c3', title: 'Cải thiện', body: 'Thử nghiệm theo tuần' },
    ],
  }, undefined, 'vi-VN', { id: 'academic-professional' });
  assert.ok(cycleScene.marks.some((m) => m.kind === 'text' && m.text.includes('Thu thập log')));

  const kpiScene = compileSlide({
    title: 'Ngưỡng hiệu năng mục tiêu',
    body: '',
    rows: [{ label: 'Thời gian họp', value: 15, unit: 'phút' }],
    items: [{ id: 'k1', title: 'Thời gian họp', body: '≤ 15 phút mỗi ngày' }],
    template: { id: 'big-numbers' },
  }, undefined, 'vi-VN', { id: 'academic-professional' });
  assert.ok(kpiScene.marks.some((m) => m.kind === 'text' && m.text.includes('≤ 15 phút')));
});

test('Slice C: 4-item open-metaphor uses 4 columns, step_boxes omits final chevron, and <=4 horizontal bars expand', () => {
  const omPlan = planSlide({
    title: 'Bốn nguyên tắc cốt lõi',
    body: '',
    rows: [],
    layout: 'open-metaphor',
    template: { id: 'icon-grid' },
    items: [
      { id: 'o1', title: 'Rõ mục tiêu', body: 'Chốt đầu ra' },
      { id: 'o2', title: 'Ngắn gọn', body: 'Không lan man' },
      { id: 'o3', title: 'Dữ liệu thật', body: 'Tránh suy đoán' },
      { id: 'o4', title: 'Hành động rõ', body: 'Có người chịu trách nhiệm' },
    ],
  });
  assert.equal(omPlan.groups.length, 4);
  assert.equal(new Set(omPlan.groups.map((g) => g.y)).size, 1, '4-item open-metaphor should stay on 1 row');

  const stepScene = compileSlide({
    title: 'Quy trình 3 bước',
    body: '',
    rows: [],
    template: { id: 'step_boxes' },
    items: [
      { id: 's1', title: 'Chuẩn bị', body: 'Gửi đề mục trước' },
      { id: 's2', title: 'Trao đổi', body: 'Chốt phương án' },
      { id: 's3', title: 'Theo dõi', body: 'Ghi nhận đầu việc' },
    ],
  }, undefined, 'vi-VN', { id: 'academic-professional' });
  const chevrons = stepScene.marks.filter((m) => m.kind === 'polygon' && m.points.length === 6);
  assert.equal(chevrons.length, 2, 'Final step box should omit chevron arrow');

  const barScene = compileSlide({
    title: 'Tỷ lệ hoàn thành theo nhóm',
    body: '',
    rows: [
      { label: 'Core', value: 92 },
      { label: 'Studio', value: 84 },
      { label: 'Exporter', value: 78 },
    ],
    template: { id: 'chart_bar' },
  }, undefined, 'vi-VN', { id: 'academic-professional' });
  const axisLine = barScene.marks.find((m) => m.kind === 'line' && m.targetId === 'chart' && m.x1 === m.x2);
  assert.ok(axisLine);
  assert.ok(axisLine.y2 - axisLine.y1 >= 300, 'Horizontal bar with <=4 rows should expand pitch');
});

test('Slice D: audit detects UNLABELLED_VISUAL_SHAPES and deducts rubric points for void imbalance and generic titles', () => {
  const uid = (n) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
  const shapesDeck = {
    id: uid(1),
    title: 'Visual Rubric Audit',
    revision: 1,
    theme: { id: 'academic-professional' },
    slides: [
      {
        id: uid(2),
        title: 'Results',
        body: 'Tiny line.',
        notes: 'Speaker notes present.',
        rows: [],
        template: { id: 'standard' },
      },
      {
        id: uid(3),
        title: 'Diag',
        body: '',
        notes: 'Notes',
        rows: [],
        template: { id: 'standard' },
        shapes: [
          { id: uid(10), shape: 'rect', geometry: { x: 180, y: 300, width: 300, height: 200 }, fill: '#2563EB' },
          { id: uid(11), shape: 'rect', geometry: { x: 540, y: 300, width: 300, height: 200 }, fill: '#1D4ED8' },
          { id: uid(12), shape: 'rect', geometry: { x: 900, y: 300, width: 300, height: 200 }, fill: '#1E40AF' },
        ],
      },
    ],
  };
  const preflight = auditDeckPreflight(shapesDeck, shapesDeck.slides.map((slide) => ({ slide, scene: compileSlide(slide) })), 'en-US');
  const firstIssues = preflight.slideCritiques[0].critique.issues.map((i) => i.code);
  const secondIssues = preflight.slideCritiques[1].critique.issues.map((i) => i.code);
  assert.ok(firstIssues.includes('GENERIC_TOPIC_TITLE'));
  assert.ok(firstIssues.includes('BOTTOM_VOID_IMBALANCE'));
  assert.ok(secondIssues.includes('UNLABELLED_VISUAL_SHAPES'));
  assert.ok(preflight.rubric.dimensions.composition < 10);
  assert.ok(preflight.rubric.dimensions.hierarchy < 10);
});

test('Pixel QA fixes: 5-spoke hub_and_spoke centers vertically, renders hub icon & edge labels, footer aligns to x=80, and caps eyebrow deduplicates master header', () => {
  const scene = compileSlide(
    {
      title: 'Edge Coordinator Balances Five Nodes',
      body: 'Dispatch coordinates five resources smoothly.',
      rows: [],
      template: { id: 'hub_and_spoke' },
      visualData: {
        subtitle: 'CONTROL TOPOLOGY',
        footer: 'Conceptual control topology.',
        diagram: {
          nodes: [
            { id: 'hub', label: 'Coordinator', sublabel: 'Dispatch core', icon: 'cpu', role: 'hub' },
            { id: 's1', label: 'Solar', sublabel: 'Curtailment', icon: 'sun', role: 'spoke' },
            { id: 's2', label: 'Storage', sublabel: 'Reserve power', icon: 'battery', role: 'spoke' },
            { id: 's3', label: 'Chargers', sublabel: 'V2G scheduling', icon: 'zap', role: 'spoke' },
            { id: 's4', label: 'HVAC', sublabel: 'Thermal load', icon: 'wind', role: 'spoke' },
            { id: 's5', label: 'Grid', sublabel: 'Resync gate', icon: 'shield', role: 'spoke' },
          ],
          edges: [
            { from: 'hub', to: 's1', label: '250 kW' },
            { from: 'hub', to: 's2', label: 'BESS' },
          ],
        },
      },
    },
    undefined,
    'en-US',
    {
      id: 'modern-technology',
      master: {
        header: { show: true, label: 'MASTER HEADER SHOULD HIDE', style: 'theme' },
        footer: { showSlideNumber: true, showTotalSlides: true },
      },
    },
    { index: 0, total: 1 },
  );

  const diagContainer = scene.marks.find((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.width > 1200);
  const spokeCards = scene.marks.filter((m) => m.kind === 'rect' && m.targetId === 'diagram' && m.width >= 230 && m.width <= 400);
  assert.ok(diagContainer);
  assert.equal(spokeCards.length, 5);
  const topGap = Math.min(...spokeCards.map((c) => c.y)) - diagContainer.y;
  const botGap = (diagContainer.y + diagContainer.height) - Math.max(...spokeCards.map((c) => c.y + c.height));
  assert.ok(Math.abs(topGap - botGap) <= 2, `Expected symmetric topGap (${topGap}) vs bottomGap (${botGap})`);

  const edgeLabels = scene.marks.filter((m) => m.kind === 'text' && m.allowOverlapGroup === 'edge-label');
  assert.equal(edgeLabels.length, 2, 'Should render both edge labels between hub and spokes');

  const leftFooter = scene.marks.find((m) => m.kind === 'text' && m.targetId === 'footer' && m.align !== 'end');
  assert.ok(leftFooter);
  assert.equal(leftFooter.x, 80, 'Footer left text should align flush with headerX = 80');

  assert.equal(
    scene.marks.some((m) => m.targetId === 'master-header' && m.kind === 'text'),
    false,
    'Explicit ALL-CAPS eyebrow should suppress duplicate master header label',
  );
  assert.deepEqual(inspectSceneQuality(scene), []);
});

test('authoring omits placeholder text/divider when custom shapes exist and stackDiagram preserves explicit newline breaks', () => {
  const hash = 'a'.repeat(64);
  const shapes = Array.from({ length: 12 }, (_, idx) => ({
    id: `70000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    shape: 'image',
    assetSha256: hash,
    fill: '#FFFFFF',
    geometry: {
      x: 100 + (idx % 4) * 430,
      y: 260 + Math.floor(idx / 4) * 220,
      width: 400,
      height: 180,
    },
    alt: `Tile ${idx + 1}`,
  }));
  const authoredScene = compileSlide(
    {
      title: 'Twelve Distinct Choices',
      body: 'Custom 4x3 grid placed directly via shapes.',
      rows: [],
      template: { id: 'authoring' },
      shapes,
    },
    undefined,
    'en-US',
    { id: 'editorial-premium' },
  );
  assert.equal(
    authoredScene.marks.some((m) => m.kind === 'text' && m.text.includes('Classic freeform authoring canvas')),
    false,
    'Expected authoring placeholder copy to be omitted when shapes exist',
  );
  assert.equal(
    authoredScene.marks.some((m) => m.targetId === 'widget'),
    false,
    'Expected authoring placeholder surfaceBox/divider to be omitted when shapes exist',
  );
  assert.equal(authoredScene.marks.filter((m) => m.kind === 'image').length, 12);

  const blankScene = compileSlide(
    {
      title: 'Clean Blank Freeform',
      body: '',
      rows: [],
      template: { id: 'authoring' },
      layout: 'blank',
    },
    undefined,
    'en-US',
    { id: 'editorial-premium' },
  );
  assert.equal(blankScene.marks.some((m) => m.targetId === 'widget'), false);

  for (const layout of ['compare-neutral', 'compare-clean', 'before-after', 'default']) {
    const stackScene = compileSlide(
      {
        title: 'Multi-line comparison items',
        body: '',
        rows: [],
        template: { id: 'stackDiagram' },
        layout,
        items: [
          {
            id: '71000000-0000-4000-8000-000000000001',
            badge: 'A',
            title: 'Option Alpha',
            body: '“Line 1”\n“Line 2”\n“Line 3”',
          },
          {
            id: '71000000-0000-4000-8000-000000000002',
            badge: 'B',
            title: 'Option Beta',
            body: '“First line”\n“Second line”',
          },
        ],
      },
      undefined,
      'en-US',
      { id: 'minimal-swiss' },
    );
    const l1 = stackScene.marks.find((m) => m.kind === 'text' && m.text === '“Line 1”');
    const l2 = stackScene.marks.find((m) => m.kind === 'text' && m.text === '“Line 2”');
    const l3 = stackScene.marks.find((m) => m.kind === 'text' && m.text === '“Line 3”');
    assert.ok(l1 && l2 && l3, `Expected separate text marks for explicit newlines in stackDiagram (${layout})`);
    assert.ok(l2.y > l1.y && l3.y > l2.y, `Expected monotonically increasing baselines for ${layout}`);
    assert.equal(inspectTextGeometry(stackScene).length, 0, `Unexpected text geometry issue in ${layout}`);
  }
});
