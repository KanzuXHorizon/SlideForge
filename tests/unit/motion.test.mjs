import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateTimeline, planTimeline, ease, matrixFor, multiply, applyMatrix, pathPoint, resolveTransition } from '../../packages/motion/dist/index.js';

const stage = { id: 'enter', trigger: 'onEnter' };
const walk = { id: 'walk', targetId: 'hero', stageId: 'enter', property: 'translateX', trigger: 'onEnter',
  durationMs: 400, delayMs: 100, easing: 'linear', keyframes: [{ offset: 0, value: -120 }, { offset: 1, value: 0 }] };
const fade = { ...walk, id: 'fade', property: 'opacity', trigger: 'withPrevious', dependsOn: 'walk',
  delayMs: 0, keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] };

test('evaluate fixed samples, delay, exact iteration boundaries and reduced motion without mutating inputs', () => {
  const timeline = { stages: [stage], tracks: [{ ...walk, repeat: 2 }, fade] };
  const before = structuredClone(timeline);
  const plan = planTimeline(timeline, new Set(['hero']));
  const frame = (time, policy) => evaluateTimeline(plan, time, new Map(), policy).get('hero');
  assert.equal(frame(-50).translateX, -120);
  assert.equal(frame(300).translateX, -60);
  assert.equal(frame(300).opacity, 0.5);
  assert.equal(frame(500).translateX, -120);
  assert.equal(frame(900).translateX, 0);
  assert.equal(frame(1200).opacity, 1);
  assert.equal(frame(120, 'reduced').translateX, 0);
  assert.equal(frame(120, 'reduced').opacity, 1);
  assert.deepEqual(timeline, before);
  assert.equal(frame(300).translateX, -60);
});

test('click stages remain pending until advanced, and earlier state is retained while waiting', () => {
  const click = { id: 'click', trigger: 'onClick' };
  const exit = { ...fade, id: 'hide', stageId: 'click', trigger: 'onClick', dependsOn: undefined,
    keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0 }] };
  const timeline = { stages: [stage, click], tracks: [walk, fade, exit] };
  const plan = planTimeline(timeline, new Set(['hero']));
  assert.equal(evaluateTimeline(plan, 600, new Map()).get('hero').opacity, 1);
  assert.equal(evaluateTimeline(plan, 800, new Map([['click', 600]])).get('hero').opacity, 0.5);
  assert.equal(evaluateTimeline(plan, 600, new Map([['click', 600]]), 'reduced').get('hero').opacity, 0);
});

test('reject cycles, overlapping tracks, unknown targets and invalid keyframes', () => {
  const validate = (tracks) => planTimeline({ stages: [stage], tracks }, new Set(['hero']));
  assert.throws(() => validate([{ ...walk, trigger: 'withPrevious', dependsOn: 'fade' }, fade]), { code: 'MOTION_CYCLE' });
  assert.throws(() => validate([walk, { ...walk, id: 'duplicate' }]), { code: 'MOTION_CONFLICT' });
  assert.throws(() => validate([{ ...walk, targetId: 'unknown' }]), { code: 'MOTION_REFERENCE' });
  assert.throws(() => validate([{ ...fade, trigger: 'onEnter', dependsOn: undefined, keyframes: [{ offset: 0, value: 1.5 }] }]), { code: 'MOTION_KEYFRAME' });
});

test('transform composition anchors rotation and path interpolation matches endpoints', () => {
  const local = matrixFor({ translateX: 20, rotationDeg: 90, scaleX: 2, scaleY: 2 }, { x: 10, y: 10 });
  const parent = matrixFor({ translateY: 30 }, { x: 0, y: 0 });
  const point = applyMatrix(multiply(parent, local), { x: 20, y: 10 });
  assert.ok(Math.abs(point.x - 30) < 1e-9);
  assert.ok(Math.abs(point.y - 60) < 1e-9);
  const path = [{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 110 }];
  assert.deepEqual(pathPoint(path, -1), { x: 10, y: 10 });
  assert.deepEqual(pathPoint(path, 0.75), { x: 110, y: 60 });
  assert.deepEqual(pathPoint(path, 10), { x: 110, y: 110 });
  assert.ok(ease('ease-in', 0.5) < 0.5);
  assert.ok(ease('ease-out', 0.5) > 0.5);
  assert.equal(ease({ x1: 0.2, y1: 0, x2: 0.8, y2: 1 }, 0), 0);
});

test('transition snapshots expose deterministic transforms and instant reduced-motion navigation', () => {
  const transition = { type: 'push', direction: 'left', durationMs: 400, easing: 'linear' };
  assert.deepEqual(resolveTransition(transition, 200, { width: 1920, height: 1080 }), {
    outgoing: { opacity: 1, translateX: -960, translateY: 0, scale: 1, clip: 1 },
    incoming: { opacity: 1, translateX: 960, translateY: 0, scale: 1, clip: 1 },
  });
  assert.equal(resolveTransition(transition, 0, { width: 1920, height: 1080 }, 'reduced').outgoing.opacity, 0);
});
