import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSlide } from '../../packages/layout/dist/index.js';
import { templateRegistry } from '../../packages/templates/dist/index.js';
import { hitTestScene } from '../../packages/scene/dist/index.js';
import { matrixFor } from '../../packages/motion/dist/index.js';

const data = {
  title: 'Evidence overview',
  body: 'Qualitative and quantitative results',
  rows: [],
};
const item = (index) => ({ id: String(index), title: `Research item ${index}`, body: 'Validated results for the current cohort.', icon: 'check' });

test('first-wave templates place meaningful groups and adapt to user item counts', () => {
  assert.equal(templateRegistry.length, 7);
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

test('scene selection follows z-order, transform and reveal clipping', () => {
  const back = { kind: 'rect', x: 0, y: 0, width: 900, height: 900, fill: '#fff', targetId: 'background' };
  const polygon = { kind: 'polygon', points: [[10, 10], [100, 10], [10, 100]], fill: '#234', targetId: 'detail' };
  const scene = { width: 1920, height: 1080, background: '#fff', title: 'Geometry', marks: [back, polygon] };
  assert.equal(hitTestScene(scene, { x: 18, y: 18 }).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 98, y: 98 }).targetId, 'background');
  const matrix = matrixFor({ translateX: 120 }, { x: 0, y: 0 });
  const animation = new Map([['detail', { matrix, clipProgress: 0.25 }]]);
  assert.equal(hitTestScene(scene, { x: 138, y: 18 }, animation).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 180, y: 18 }, animation).targetId, 'background');
  assert.equal(hitTestScene(scene, { x: 2200, y: 0 }, animation), undefined);
});
