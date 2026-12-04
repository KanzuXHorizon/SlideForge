import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  advanceStage,
  applyMatrix,
  buildPresetTracks,
  buildLayeredFlowTimeline,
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
import { compileSlide } from '../../packages/service/dist/compile.js';
import { renderInteractiveSvg } from '../../packages/renderer/dist/index.js';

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

test('Gói 3: buildLayeredFlowTimeline generates valid multi-layer tracks and granular diagram/chart targets', () => {
  const studio = new Studio(':memory:');
  try {
    const timeline = buildLayeredFlowTimeline({
      nodes: [
        { targetId: 'diagram:container', role: 'container' },
        { targetId: 'diagram:node:hub', role: 'hub' },
        { targetId: 'diagram:node:pv', role: 'spoke' },
        { targetId: 'diagram:node:ev', role: 'spoke' },
      ],
      edges: [
        { targetId: 'diagram:edge:hub_pv', packetTargetId: 'diagram:packet:hub_pv', pathPoints: [{ x: 0, y: 0 }, { x: 0, y: -120 }] },
        { targetId: 'diagram:edge:hub_ev', packetTargetId: 'diagram:packet:hub_ev', pathPoints: [{ x: 0, y: 0 }, { x: 160, y: 90 }] },
      ],
      packetRepeat: 3,
    });
    const base = studio.execute({ operation: 'createDeck', title: 'Topology Flow', requestId: 'flow-create' });
    const s1 = base.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000022';
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: base.id,
      expectedRevision: 1,
      requestId: 'flow-seed',
      commands: [
        { operation: 'updateText', slideId: s1, title: 'Layered Signal Topology', body: 'Signal packets propagate across nodes.' },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'hub_and_spoke' } },
        {
          operation: 'updateVisualData',
          slideId: s1,
          visualData: {
            diagram: {
              nodes: [
                { id: 'hub', label: 'Core', icon: 'cpu', role: 'hub' },
                { id: 'pv', label: 'Solar PV', icon: 'sun', role: 'spoke' },
                { id: 'ev', label: 'EV Fleet', icon: 'zap', role: 'spoke' },
              ],
              edges: [
                { from: 'hub', to: 'pv', label: 'Telemetry' },
                { from: 'hub', to: 'ev', label: 'V2G' },
              ],
            },
          },
        },
        { operation: 'updateMotion', slideId: s1, motion: timeline },
        { operation: 'addSlide', slideId: s2, afterId: s1 },
        { operation: 'updateText', slideId: s2, title: 'Bar Telemetry', body: 'Staggered chart growth.' },
        { operation: 'switchTemplate', slideId: s2, template: { id: 'chart_bar' } },
        { operation: 'updateDataset', slideId: s2, rows: [{ label: 'PV', value: 88 }, { label: 'EV', value: 64 }] },
        {
          operation: 'updateMotion',
          slideId: s2,
          motion: buildLayeredFlowTimeline({
            nodes: [{ targetId: 'chart:bar:0', role: 'bar' }, { targetId: 'chart:bar:1', role: 'bar' }],
          }),
        },
      ],
    });
    const svg1 = renderInteractiveSvg(compileSlide(deck.slides[0], deck.motion, 'en-US', deck.theme));
    assert.match(svg1, /data-sf-target="diagram:node:hub"/);
    assert.match(svg1, /data-sf-target="diagram:node:pv"/);
    assert.match(svg1, /data-sf-target="diagram:edge:hub_pv"/);
    assert.match(svg1, /data-sf-target="diagram:packet:hub_pv"/);
    const svg2 = renderInteractiveSvg(compileSlide(deck.slides[1], deck.motion, 'en-US', deck.theme));
    assert.match(svg2, /data-sf-target="chart:bar:0"/);
    assert.match(svg2, /data-sf-target="chart:bar:1"/);
  } finally {
    studio.close();
  }
});

test('cinematic click build launches every layer from one click and skips stagger in reduced motion', () => {
  const timeline = buildLayeredFlowTimeline({
    trigger: 'onClick',
    nodes: [{ targetId: 'hub', role: 'hub' }, { targetId: 'node' }, { targetId: 'bar', role: 'bar' }],
    edges: [{ targetId: 'link' }],
  });
  const plan = planTimeline(timeline, new Set(['hub', 'node', 'bar', 'link']));
  assert.equal(evaluateTimeline(plan, 900, new Map()).get('hub').opacity, 0);
  const clicked = advanceStage(timeline, createStageState(), 1000).clickStarts;
  const at = (ms, policy) => evaluateTimeline(plan, ms, clicked, policy);
  assert.ok(at(1250).get('hub').opacity > 0);
  assert.equal(at(1250).get('link').strokeProgress, 0);
  assert.equal(at(1250).get('node').opacity, 0);
  assert.ok(at(1550).get('link').strokeProgress > 0);
  assert.equal(at(2500).get('node').opacity, 1);
  const reduced = at(1000, 'reduced');
  assert.equal(reduced.get('hub').opacity, 1);
  assert.equal(reduced.get('hub').scaleX, 1);
  assert.equal(reduced.get('link').strokeProgress, 1);
  assert.equal(reduced.get('bar').progress, 1);
  assert.equal(reduced.get('node').translateY, 0);
});

test('full-slide blends stay opaque over the outgoing page during a transition', () => {
  for (const preset of ['fade', 'crossfade', 'zoom', 'shared-element-morph']) {
    const transition = { ...buildTransitionPreset(preset), easing: 'linear' };
    const size = { width: 1920, height: 1080 };
    const middle = resolveTransition(transition, transition.durationMs / 2, size);
    assert.equal(middle.incoming.opacity, 0.5);
    assert.equal(middle.outgoing.opacity, 1);
    assert.equal(resolveTransition(transition, transition.durationMs, size).outgoing.opacity, 0);
  }
});

test('Cinema choreography engine generates full-length signal paths, horizontal bar staggers, and item cascades', () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Auto Cinema', requestId: 'auto-1' });
    const s1 = start.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000031';
    const s3 = '00000000-0000-4000-8000-000000000032';
    const deck = studio.execute({
      operation: 'batch_commands',
      deckId: start.id,
      expectedRevision: 1,
      requestId: 'auto-2',
      commands: [
        { operation: 'updateText', slideId: s1, title: 'Hub Dispatches Left and Right', body: 'Two-sided flow.' },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'hub_and_spoke' } },
        {
          operation: 'updateVisualData',
          slideId: s1,
          visualData: {
            diagram: {
              nodes: [
                { id: 'hub', label: 'Core', icon: 'cpu', role: 'hub' },
                { id: 'east', label: 'East', icon: 'sun', role: 'spoke' },
                { id: 'west', label: 'West', icon: 'wind', role: 'spoke' },
              ],
              edges: [{ from: 'hub', to: 'east', label: 'Tx' }, { from: 'hub', to: 'west', label: 'Rx' }],
            },
          },
        },
        { operation: 'addSlide', slideId: s2, afterId: s1 },
        { operation: 'updateText', slideId: s2, title: 'Regional Dispatch', body: '' },
        { operation: 'switchTemplate', slideId: s2, template: { id: 'chart_bar' } },
        { operation: 'updateDataset', slideId: s2, rows: [{ label: 'East', value: 85 }, { label: 'West', value: 72 }] },
        { operation: 'addSlide', slideId: s3, afterId: s2 },
        { operation: 'updateText', slideId: s3, title: 'Three Phases', body: '' },
        { operation: 'switchTemplate', slideId: s3, template: { id: 'step_boxes' } },
        {
          operation: 'updateSmartItems',
          slideId: s3,
          items: [
            { id: '00000000-0000-4000-8000-000000000041', title: 'Capture', body: 'Ingest' },
            { id: '00000000-0000-4000-8000-000000000042', title: 'Dispatch', body: 'Route' },
          ],
        },
      ],
    });
    const m1 = studio.choreographSlide(deck.id, s1, { style: 'cinema' });
    const pkts = m1.tracks.filter((t) => t.targetId.startsWith('diagram:packet:'));
    assert.equal(pkts.length, 2);
    assert.ok(pkts.every((p) => p.pathPoints && Math.hypot(p.pathPoints[1].x, p.pathPoints[1].y) >= 120), 'Packet path should span full connector length');
    const m2 = studio.choreographSlide(deck.id, s2, { style: 'cinema' });
    assert.ok(m2.tracks.some((t) => t.targetId === 'chart:bar:0' && t.presetId === 'bar-grow'));
    assert.ok(m2.tracks.some((t) => t.targetId === 'chart:bar:1' && t.delayMs > m2.tracks.find((x) => x.targetId === 'chart:bar:0').delayMs));
    const m3 = studio.choreographSlide(deck.id, s3, { style: 'cinema' });
    assert.ok(m3.tracks.some((t) => t.targetId === 'item:00000000-0000-4000-8000-000000000041'));
    assert.ok(m3.tracks.some((t) => t.targetId === 'item:00000000-0000-4000-8000-000000000042'));
  } finally {
    studio.close();
  }
});
