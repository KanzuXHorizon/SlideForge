import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { planSlide } from '../../packages/layout/dist/index.js';
import {
  extensionTemplates,
  referenceTemplates,
  sampleSlideForTemplate,
  templateRegistry,
} from '../../packages/templates/dist/index.js';
import { hitTestScene } from '../../packages/scene/dist/index.js';
import { matrixFor } from '../../packages/motion/dist/index.js';
import { evaluateCalculator, validateChartData, validateDiagramGraph } from '../../packages/visuals/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

const data = {
  title: 'Evidence overview',
  body: 'Qualitative and quantitative results',
  rows: [],
};
const item = (index) => ({ id: String(index), title: `Research item ${index}`, body: 'Validated results for the current cohort.', icon: 'check' });

test('first-wave templates place meaningful groups and adapt to user item counts', () => {
  assert.equal(referenceTemplates.length, 73);
  assert.equal(extensionTemplates.length, 11);
  assert.equal(templateRegistry.length, 90);
  const spec = JSON.parse(readFileSync('spec/templates.json', 'utf8'));
  const registeredIds = new Set(templateRegistry.map((t) => t.id));
  for (const ref of spec.referenceEntries) {
    assert.ok(registeredIds.has(ref.referenceId), `Missing reference entry: ${ref.referenceId}`);
  }
  for (const ext of spec.extensions) {
    assert.ok(registeredIds.has(ext.id), `Missing extension entry: ${ext.id}`);
  }

  const standard = planSlide(data);
  const cover = planSlide({ ...data, template: { id: 'cover' } });
  assert.equal(cover.tone, 'navy');
  assert.ok(cover.title[0].y > standard.title[0].y);
  const one = planSlide({ ...data, template: { id: 'cards' }, items: [item(1)] });
  const six = planSlide({ ...data, template: { id: 'cards' }, items: Array.from({ length: 6 }, (_, index) => item(index)) });
  assert.ok(one.groups[0].width > six.groups[0].width);
  assert.equal(six.groups.length, 6);
  assert.equal(six.groups[0].y, six.groups[2].y);
  assert.ok(six.groups[3].y > six.groups[0].y);
  assert.ok(six.canFit);
  const list = planSlide({ ...data, template: { id: 'list', columns: 2, marker: 'check' }, items: [item(1), item(2)] });
  assert.equal(list.groups[0].decoration, 'check');
  assert.ok(list.groups[1].x > list.groups[0].x);
  const process = planSlide({ ...data, template: { id: 'process' }, items: [item(1), item(2)] });
  assert.deepEqual(process.groups.map(({ decoration }) => decoration), ['step', 'step']);
  const icons = planSlide({ ...data, template: { id: 'icon-grid' }, items: [item(1)] });
  assert.equal(icons.groups[0].decoration, 'icon');
});

test('dashboard fits its visible chart after metrics and rejects content above template capacity', () => {
  const dashboard = { ...data, template: { id: 'dashboard' }, items: [item(1), item(2)], rows: [{ label: 'Count', value: 20 }] };
  const result = planSlide(dashboard);
  assert.equal(result.groups.length, 2);
  assert.ok(result.chartTop > result.groups[0].y + result.groups[0].height);
  assert.ok(result.canFit);
  assert.equal(planSlide({ ...dashboard, items: [item(1), item(2), item(3), item(4)] }).canFit, false);
});

test('all 73 reference templates and 11 extensions render valid quality-checked scenes in EN and VI without duplicate outputs', () => {
  const studio = new Studio(':memory:');
  try {
    const hashes = new Map();
    const targetIds = [...referenceTemplates, ...extensionTemplates].map((t) => t.id);
    for (const id of targetIds) {
      for (const locale of ['en-US', 'vi-VN']) {
        const slide = sampleSlideForTemplate(id, locale);
        const quality = studio.inspectQuality(slide, locale);
        assert.equal(quality.ok, true, `${id} (${locale}) failed quality: ${JSON.stringify(quality.diagnostics)}`);
        const deck = {
          version: 1,
          id: '00000000-0000-4000-8000-000000000001',
          revision: 1,
          title: 'Catalog check',
          sourceLocale: locale,
          slides: [slide],
        };
        const svg = studio.revisionSvg(deck, slide.id, undefined, locale);
        assert.ok(svg.includes('width="1920" height="1080"'), `${id} did not render 1920x1080`);
        if (locale === 'en-US') {
          hashes.set(id, createHash('sha256').update(svg).digest('hex'));
        }
      }
    }
    assert.equal(new Set(hashes.values()).size, targetIds.length, 'Expected distinct visual renders for every catalog entry.');
  } finally {
    studio.close();
  }
});

test('chart, calculator, and diagram semantic validators catch invalid data and cycles', () => {
  const pieIssues = validateChartData({
    id: '1', title: 'Invalid pie', body: '', template: { id: 'chart_pie' },
    rows: [{ label: 'Neg', value: -5 }, { label: 'Pos', value: 10 }],
  });
  assert.equal(pieIssues[0]?.code, 'INVALID_PIE_VALUE');

  const funnelIssues = validateChartData({
    id: '2', title: 'Non-monotonic funnel', body: '', template: { id: 'funnel' },
    rows: [{ label: 'Top', value: 40 }, { label: 'Bottom', value: 80 }],
  });
  assert.equal(funnelIssues[0]?.code, 'NON_MONOTONIC_FUNNEL');

  const divZero = evaluateCalculator({
    label: 'ROI', formula: 'roi',
    inputs: [{ name: 'Benefit', value: 100 }, { name: 'Cost', value: 0 }],
  });
  assert.equal(divZero.value, null);
  assert.ok(divZero.error);

  const cycleIssues = validateDiagramGraph({
    id: '3', title: 'Cyclic org', body: '', rows: [], template: { id: 'orgchart' },
    visualData: {
      diagram: {
        nodes: [
          { id: 'a', label: 'A', parentId: 'b' },
          { id: 'b', label: 'B', parentId: 'a' },
        ],
      },
    },
  });
  assert.equal(cycleIssues[0]?.code, 'DIAGRAM_CYCLE');
});

test('scene selection follows z-order, transform and reveal clipping', () => {
  const back = { kind: 'rect', x: 0, y: 0, width: 900, height: 900, fill: '#fff', targetId: 'background' };
  const polygon = { kind: 'polygon', points: [[10, 10], [100, 10], [10, 100]], fill: '#234', targetId: 'detail' };
  const path = { kind: 'path', d: 'M 200 200 L 300 200 L 300 300 Z', bounds: { x: 200, y: 200, width: 100, height: 100 }, fill: '#155B98', targetId: 'arc' };
  const scene = { width: 1920, height: 1080, background: '#fff', title: 'Geometry', marks: [back, polygon, path] };
  assert.equal(hitTestScene(scene, { x: 18, y: 18 }).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 98, y: 98 }).targetId, 'background');
  assert.equal(hitTestScene(scene, { x: 250, y: 250 }).targetId, 'arc');
  const matrix = matrixFor({ translateX: 120 }, { x: 0, y: 0 });
  const animation = new Map([['detail', { matrix, clipProgress: 0.25 }]]);
  assert.equal(hitTestScene(scene, { x: 138, y: 18 }, animation).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 180, y: 18 }, animation).targetId, 'background');
  assert.equal(hitTestScene(scene, { x: 2200, y: 0 }, animation), undefined);
});

test('all curated catalog fixtures use authentic copy and pass quality checks across all 6 themes', () => {
  const studio = new Studio(':memory:');
  try {
    const themes = studio.listThemes();
    assert.equal(themes.length, 6);
    for (const def of templateRegistry) {
      for (const locale of ['en-US', 'vi-VN']) {
        const slide = sampleSlideForTemplate(def.id, locale);
        assert.equal(/^(Sample:|Mẫu:)/u.test(slide.title), false, `Generic sample title remains on ${def.id} (${locale})`);
      }
    }
    const targetIds = [...referenceTemplates, ...extensionTemplates].map((t) => t.id);
    for (const theme of themes) {
      for (const id of targetIds) {
        const slide = sampleSlideForTemplate(id, 'en-US');
        const quality = studio.inspectQuality(slide, 'en-US', { id: theme.id, name: theme.name, accent: theme.accent, background: theme.background });
        assert.equal(quality.ok, true, `${id} on theme ${theme.id} failed quality: ${JSON.stringify(quality.diagnostics)}`);
      }
    }
  } finally {
    studio.close();
  }
});
