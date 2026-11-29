import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measureText } from '../../packages/design-tokens/dist/index.js';
import { planSlide } from '../../packages/layout/dist/index.js';
import { inspectTextGeometry } from '../../packages/scene/dist/index.js';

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
