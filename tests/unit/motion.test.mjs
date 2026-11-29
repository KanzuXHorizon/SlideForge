import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  advanceStage,
  applyMatrix,
  buildPresetTracks,
  buildTransitionPreset,
  createStageState,
  ease,
  evaluateTimeline,
  matrixFor,
  motionPresets,
  multiply,
  pathPoint,
  pathTangentDeg,
  planTimeline,
  resetStages,
  resolveTransition,
  reverseStage,
} from '../../packages/motion/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

const stage = { id: 'enter', trigger: 'onEnter' };
const walk = {
  id: 'walk', targetId: 'hero', stageId: 'enter', property: 'translateX', trigger: 'onEnter',
  durationMs: 400, delayMs: 100, easing: 'linear', keyframes: [{ offset: 0, value: -120 }, { offset: 1, value: 0 }],
};
const fade = {
  ...walk, id: 'fade', property: 'opacity', trigger: 'withPrevious', dependsOn: 'walk',
  delayMs: 0, keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
};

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

test('click stages remain pending until advanced, and stage reducer advances, reverses and resets cleanly', () => {
  const click = { id: 'click', trigger: 'onClick' };
  const exit = {
    ...fade, id: 'hide', stageId: 'click', trigger: 'onClick', dependsOn: undefined,
    keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0 }],
  };
  const timeline = { stages: [stage, click], tracks: [walk, fade, exit] };
  const plan = planTimeline(timeline, new Set(['hero']));
  assert.equal(evaluateTimeline(plan, 600, new Map()).get('hero').opacity, 1);
  let state = createStageState();
  state = advanceStage(timeline, state, 600);
  assert.equal(state.activeClickCount, 1);
  assert.equal(evaluateTimeline(plan, 800, state.clickStarts).get('hero').opacity, 0.5);
  assert.equal(evaluateTimeline(plan, 600, state.clickStarts, 'reduced').get('hero').opacity, 0);
  state = reverseStage(timeline, state);
  assert.equal(state.activeClickCount, 0);
  state = advanceStage(timeline, state, 700);
  state = resetStages();
  assert.equal(state.activeClickCount, 0);
});

test('reject cycles, overlapping tracks, unknown targets and invalid keyframes', () => {
  const validate = (tracks) => planTimeline({ stages: [stage], tracks }, new Set(['hero']));
  assert.throws(() => validate([{ ...walk, trigger: 'withPrevious', dependsOn: 'fade' }, fade]), { code: 'MOTION_CYCLE' });
  assert.throws(() => validate([walk, { ...walk, id: 'duplicate' }]), { code: 'MOTION_CONFLICT' });
  assert.throws(() => validate([{ ...walk, targetId: 'unknown' }]), { code: 'MOTION_REFERENCE' });
  assert.throws(() => validate([{ ...fade, trigger: 'onEnter', dependsOn: undefined, keyframes: [{ offset: 0, value: 1.5 }] }]), { code: 'MOTION_KEYFRAME' });
});

test('transform composition anchors rotation and path interpolation matches endpoints and tangents', () => {
  const local = matrixFor({ translateX: 20, rotationDeg: 90, scaleX: 2, scaleY: 2 }, { x: 10, y: 10 });
  const parent = matrixFor({ translateY: 30 }, { x: 0, y: 0 });
  const point = applyMatrix(multiply(parent, local), { x: 20, y: 10 });
  assert.ok(Math.abs(point.x - 30) < 1e-9);
  assert.ok(Math.abs(point.y - 60) < 1e-9);
  const path = [{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 110 }];
  assert.deepEqual(pathPoint(path, -1), { x: 10, y: 10 });
  assert.deepEqual(pathPoint(path, 0.75), { x: 110, y: 60 });
  assert.deepEqual(pathPoint(path, 10), { x: 110, y: 110 });
  assert.equal(pathTangentDeg(path, 0.25), 0);
  assert.equal(pathTangentDeg(path, 0.75), 90);
  assert.ok(ease('ease-in', 0.5) < 0.5);
  assert.ok(ease('ease-out', 0.5) > 0.5);
  assert.equal(ease({ x1: 0.2, y1: 0, x2: 0.8, y2: 1 }, 0), 0);
});

test('all 50 motion presets from spec evaluate deterministically across start, mid and end frames', () => {
  const spec = JSON.parse(readFileSync('spec/motion-presets.json', 'utf8'));
  assert.equal(motionPresets.length, 50);
  assert.deepEqual(motionPresets.map((p) => p.id), spec.presets.map((p) => p.id));

  for (const preset of motionPresets) {
    if (preset.kind === 'transition') {
      const tr = buildTransitionPreset(preset.id, { direction: 'left' });
      const s = resolveTransition(tr, 0, { width: 1920, height: 1080 });
      const m = resolveTransition(tr, tr.durationMs / 2, { width: 1920, height: 1080 });
      const e = resolveTransition(tr, tr.durationMs, { width: 1920, height: 1080 });
      assert.ok(s && m && e);
      assert.equal(resolveTransition(tr, 0, { width: 1920, height: 1080 }, 'reduced').outgoing.opacity, 0);
    } else {
      const tracks = buildPresetTracks(preset.id, 'chart', 'enter');
      const plan = planTimeline({ stages: [stage], tracks }, new Set(['chart']));
      const start = evaluateTimeline(plan, 0, new Map()).get('chart');
      const mid = evaluateTimeline(plan, 200, new Map()).get('chart');
      const end = evaluateTimeline(plan, 400, new Map()).get('chart');
      assert.ok(start && mid && end, `Preset ${preset.id} produced empty frames`);
      assert.notDeepEqual(start, mid, `Preset ${preset.id} did not animate between start and mid`);
      if (preset.id === 'orient-to-path') {
        assert.notEqual(start.rotationDeg, end.rotationDeg);
      }
      const reduced = evaluateTimeline(plan, 10, new Map(), 'reduced').get('chart');
      assert.deepEqual(reduced, end, `Reduced motion should snap to end state for ${preset.id}`);
    }
  }
});

test('chart bar-grow animation preserves chart truth in rendered SVG frames', () => {
  const studio = new Studio(':memory:');
  try {
    const deck = studio.execute({ operation: 'createDeck', title: 'Motion chart', requestId: 'mot-chart-1' });
    const slideId = deck.slides[0].id;
    const tracks = buildPresetTracks('bar-grow', 'chart', 'enter');
    const updated = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: 1,
      requestId: 'mot-chart-2',
      commands: [
        { operation: 'updateText', slideId, title: 'Growth', body: 'Animated bars' },
        { operation: 'updateDataset', slideId, rows: [{ label: 'Hà Nội', value: 40 }, { label: 'Huế', value: -15 }] },
        { operation: 'updateMotion', slideId, motion: { stages: [stage], tracks } },
      ],
    });
    const f0 = studio.revisionSvg(updated, slideId, { timeMs: 0, reduced: false });
    const fMid = studio.revisionSvg(updated, slideId, { timeMs: 200, reduced: false });
    const fEnd = studio.revisionSvg(updated, slideId, { timeMs: 400, reduced: false });
    assert.notEqual(f0, fMid);
    assert.notEqual(fMid, fEnd);
    assert.ok(fEnd.includes('40') && fEnd.includes('-15'));
  } finally {
    studio.close();
  }
});
