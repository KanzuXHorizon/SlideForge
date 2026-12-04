import type { Easing, MotionPresetId, MotionProperty, MotionTrack, Transition } from '@slideforge/contracts';

export type MotionPresetCategory = 'entrance' | 'emphasis' | 'exit' | 'movement' | 'chart' | 'transition';

export type MotionPresetMeta = {
  id: MotionPresetId;
  kind: MotionPresetCategory;
  pptxPolicy: 'native-subset-verify' | 'explicit-static-final-or-verified-native';
};

export const motionPresets: ReadonlyArray<MotionPresetMeta> = [
  { id: 'appear', kind: 'entrance', pptxPolicy: 'native-subset-verify' },
  { id: 'fade-in', kind: 'entrance', pptxPolicy: 'native-subset-verify' },
  { id: 'slide-in-left', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-in-right', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-in-up', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-in-down', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'rise', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'float', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'zoom-in', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'wipe-in', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'masked-reveal', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'draw-stroke', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'text-build', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'group-stagger', kind: 'entrance', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'highlight', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'pulse', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'gentle-scale', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'underline-draw', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'color-emphasis', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'count-up', kind: 'emphasis', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'disappear', kind: 'exit', pptxPolicy: 'native-subset-verify' },
  { id: 'fade-out', kind: 'exit', pptxPolicy: 'native-subset-verify' },
  { id: 'slide-out-left', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-out-right', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-out-up', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'slide-out-down', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'shrink', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'wipe-out', kind: 'exit', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'translate', kind: 'movement', pptxPolicy: 'native-subset-verify' },
  { id: 'relative-translate', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'rotate', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'scale', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'combined-transform', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'motion-path', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'orient-to-path', kind: 'movement', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'line-draw', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'bar-grow', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'pie-reveal', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'scatter-reveal', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'kpi-count-up', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'timeline-stage', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'diagram-node-reveal', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'connector-draw', kind: 'chart', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'cut', kind: 'transition', pptxPolicy: 'native-subset-verify' },
  { id: 'fade', kind: 'transition', pptxPolicy: 'native-subset-verify' },
  { id: 'crossfade', kind: 'transition', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'push', kind: 'transition', pptxPolicy: 'native-subset-verify' },
  { id: 'wipe', kind: 'transition', pptxPolicy: 'native-subset-verify' },
  { id: 'zoom', kind: 'transition', pptxPolicy: 'explicit-static-final-or-verified-native' },
  { id: 'shared-element-morph', kind: 'transition', pptxPolicy: 'explicit-static-final-or-verified-native' },
];

type TrackSpec = {
  property: MotionProperty;
  keyframes: Array<{ offset: number; value: number }>;
  easing?: Easing;
  pathPoints?: Array<{ x: number; y: number }>;
  orientToPath?: boolean;
};

const specs: Record<Exclude<MotionPresetId, 'cut' | 'fade' | 'crossfade' | 'push' | 'wipe' | 'zoom' | 'shared-element-morph'>, TrackSpec[]> = {
  appear: [{ property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 0.5, value: 0.5 }, { offset: 1, value: 1 }] }],
  'fade-in': [{ property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }], easing: 'ease-out' }],
  'slide-in-left': [{ property: 'translateX', keyframes: [{ offset: 0, value: -160 }, { offset: 1, value: 0 }], easing: 'ease-out' }],
  'slide-in-right': [{ property: 'translateX', keyframes: [{ offset: 0, value: 160 }, { offset: 1, value: 0 }], easing: 'ease-out' }],
  'slide-in-up': [{ property: 'translateY', keyframes: [{ offset: 0, value: 120 }, { offset: 1, value: 0 }], easing: 'ease-out' }],
  'slide-in-down': [{ property: 'translateY', keyframes: [{ offset: 0, value: -120 }, { offset: 1, value: 0 }], easing: 'ease-out' }],
  rise: [
    { property: 'translateY', keyframes: [{ offset: 0, value: 80 }, { offset: 1, value: 0 }], easing: 'ease-out' },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
  ],
  float: [
    { property: 'translateY', keyframes: [{ offset: 0, value: 48 }, { offset: 1, value: 0 }], easing: 'ease-in-out' },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
  ],
  'zoom-in': [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 0.6 }, { offset: 1, value: 1 }], easing: 'ease-out' },
    { property: 'scaleY', keyframes: [{ offset: 0, value: 0.6 }, { offset: 1, value: 1 }], easing: 'ease-out' },
  ],
  'wipe-in': [{ property: 'clipProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
  'masked-reveal': [{ property: 'clipProgress', keyframes: [{ offset: 0, value: 0.05 }, { offset: 1, value: 1 }], easing: 'ease-in-out' }],
  'draw-stroke': [{ property: 'strokeProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
  'text-build': [
    { property: 'clipProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0.2 }, { offset: 1, value: 1 }] },
  ],
  'group-stagger': [
    { property: 'translateY', keyframes: [{ offset: 0, value: 36 }, { offset: 1, value: 0 }] },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
  ],
  highlight: [{ property: 'scaleX', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 1.08 }, { offset: 1, value: 1 }] }],
  pulse: [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 1.12 }, { offset: 1, value: 1 }] },
    { property: 'scaleY', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 1.12 }, { offset: 1, value: 1 }] },
  ],
  'gentle-scale': [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 1.05 }, { offset: 1, value: 1 }] },
    { property: 'scaleY', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 1.05 }, { offset: 1, value: 1 }] },
  ],
  'underline-draw': [{ property: 'strokeProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 0.5, value: 0.6 }, { offset: 1, value: 1 }] }],
  'color-emphasis': [{ property: 'opacity', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 0.65 }, { offset: 1, value: 1 }] }],
  'count-up': [{ property: 'progress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
  disappear: [{ property: 'opacity', keyframes: [{ offset: 0, value: 1 }, { offset: 0.5, value: 0.4 }, { offset: 1, value: 0 }] }],
  'fade-out': [{ property: 'opacity', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0 }], easing: 'ease-in' }],
  'slide-out-left': [{ property: 'translateX', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: -160 }], easing: 'ease-in' }],
  'slide-out-right': [{ property: 'translateX', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 160 }], easing: 'ease-in' }],
  'slide-out-up': [{ property: 'translateY', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: -120 }], easing: 'ease-in' }],
  'slide-out-down': [{ property: 'translateY', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 120 }], easing: 'ease-in' }],
  shrink: [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0.25 }] },
    { property: 'scaleY', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0.25 }] },
  ],
  'wipe-out': [{ property: 'clipProgress', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 0 }] }],
  translate: [{ property: 'translateX', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 140 }] }],
  'relative-translate': [
    { property: 'translateX', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 90 }] },
    { property: 'translateY', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: -45 }] },
  ],
  rotate: [{ property: 'rotationDeg', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 90 }] }],
  scale: [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 1.25 }] },
    { property: 'scaleY', keyframes: [{ offset: 0, value: 1 }, { offset: 1, value: 1.25 }] },
  ],
  'combined-transform': [
    { property: 'translateX', keyframes: [{ offset: 0, value: -60 }, { offset: 1, value: 60 }] },
    { property: 'rotationDeg', keyframes: [{ offset: 0, value: -15 }, { offset: 1, value: 15 }] },
    { property: 'scaleX', keyframes: [{ offset: 0, value: 0.9 }, { offset: 1, value: 1.1 }] },
  ],
  'motion-path': [{
    property: 'progress',
    keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    pathPoints: [{ x: 0, y: 0 }, { x: 100, y: -40 }, { x: 200, y: 0 }],
    orientToPath: false,
  }],
  'orient-to-path': [{
    property: 'progress',
    keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    pathPoints: [{ x: 0, y: 0 }, { x: 100, y: -80 }, { x: 200, y: 0 }],
    orientToPath: true,
  }],
  'line-draw': [{ property: 'strokeProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
  'bar-grow': [{ property: 'progress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }], easing: 'ease-out' }],
  'pie-reveal': [{ property: 'clipProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }], easing: 'ease-out' }],
  'scatter-reveal': [
    { property: 'scaleX', keyframes: [{ offset: 0, value: 0.4 }, { offset: 1, value: 1 }] },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
  ],
  'kpi-count-up': [
    { property: 'progress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0.4 }, { offset: 1, value: 1 }] },
  ],
  'timeline-stage': [{ property: 'clipProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
  'diagram-node-reveal': [
    { property: 'scaleY', keyframes: [{ offset: 0, value: 0.7 }, { offset: 1, value: 1 }] },
    { property: 'opacity', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] },
  ],
  'connector-draw': [{ property: 'strokeProgress', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
};

export function buildPresetTracks(
  presetId: Exclude<MotionPresetId, 'cut' | 'fade' | 'crossfade' | 'push' | 'wipe' | 'zoom' | 'shared-element-morph'>,
  targetId: string,
  stageId: string,
  options: { idPrefix?: string; trigger?: MotionTrack['trigger']; durationMs?: number; delayMs?: number } = {},
): MotionTrack[] {
  const list = specs[presetId];
  const prefix = options.idPrefix ?? presetId;
  const trigger = options.trigger ?? 'onEnter';
  const durationMs = options.durationMs ?? 400;
  const delayMs = options.delayMs ?? 0;
  return list.map((spec, idx) => ({
    id: `${prefix}-${idx + 1}`,
    targetId,
    stageId,
    presetId,
    property: spec.property,
    trigger,
    durationMs,
    delayMs,
    easing: spec.easing ?? 'linear',
    ...(spec.pathPoints ? { pathPoints: spec.pathPoints } : {}),
    ...(spec.orientToPath !== undefined ? { orientToPath: spec.orientToPath } : {}),
    keyframes: spec.keyframes,
  }));
}

export function buildTransitionPreset(
  presetId: 'cut' | 'fade' | 'crossfade' | 'push' | 'wipe' | 'zoom' | 'shared-element-morph',
  options: { durationMs?: number; direction?: 'left' | 'right' | 'up' | 'down'; sharedKeys?: string[] } = {},
): Transition {
  const type = presetId === 'shared-element-morph' ? 'morph' : presetId;
  return {
    type,
    easing: type === 'cut' ? 'linear' : 'ease-in-out',
    durationMs: type === 'cut' ? 0 : (options.durationMs ?? 400),
    ...(options.direction ? { direction: options.direction } : {}),
    ...(options.sharedKeys ? { sharedKeys: options.sharedKeys } : {}),
  };
}

export type LayeredFlowNode = {
  targetId: string;
  role?: 'container' | 'hub' | 'spoke' | 'bar';
};

export type LayeredFlowEdge = {
  targetId: string;
  packetTargetId?: string;
  pathPoints?: Array<{ x: number; y: number }>;
};

/** Build a synchronized multi-layer choreography timeline for topologies and charts. */
export function buildLayeredFlowTimeline(config: {
  stageId?: string;
  trigger?: 'onEnter' | 'onClick';
  nodes: LayeredFlowNode[];
  edges?: LayeredFlowEdge[];
  staggerMs?: number;
  packetRepeat?: number;
}) {
  const stageId = config.stageId ?? 'cinema_flow';
  const stageTrigger = config.trigger ?? 'onEnter';
  const staggerMs = Math.max(40, config.staggerMs ?? 120);
  const packetRepeat = Math.max(1, Math.min(5, Math.round(config.packetRepeat ?? 3)));
  const tracks: MotionTrack[] = [];

  const containers = config.nodes.filter((n) => n.role === 'container');
  const hubs = config.nodes.filter((n) => n.role === 'hub');
  const spokes = config.nodes.filter((n) => (n.role ?? 'spoke') === 'spoke');
  const bars = config.nodes.filter((n) => n.role === 'bar');
  const edges = config.edges ?? [];

  containers.forEach((node, idx) => {
    tracks.push({
      id: `layer-bg-${idx}`,
      targetId: node.targetId,
      stageId,
      presetId: 'fade-in',
      property: 'opacity',
      trigger: stageTrigger,
      durationMs: 360,
      delayMs: 0,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
  });

  hubs.forEach((node, idx) => {
    tracks.push({
      id: `layer-hub-op-${idx}`,
      targetId: node.targetId,
      stageId,
      presetId: 'fade-in',
      property: 'opacity',
      trigger: stageTrigger,
      durationMs: 420,
      delayMs: 80,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
    for (const axis of ['scaleX', 'scaleY'] as const) {
      tracks.push({
        id: `layer-hub-${axis}-${idx}`,
        targetId: node.targetId,
        stageId,
        presetId: 'zoom-in',
        property: axis,
        trigger: stageTrigger,
        durationMs: 440,
        delayMs: 80,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 0.84 }, { offset: 1, value: 1 }],
      });
    }
  });

  edges.forEach((edge, idx) => {
    tracks.push({
      id: `layer-edge-draw-${idx}`,
      targetId: edge.targetId,
      stageId,
      presetId: 'connector-draw',
      property: 'strokeProgress',
      trigger: stageTrigger,
      durationMs: 480,
      delayMs: 320 + idx * 90,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
    if (edge.packetTargetId && edge.pathPoints && edge.pathPoints.length >= 2) {
      tracks.push({
        id: `layer-packet-flow-${idx}`,
        targetId: edge.packetTargetId,
        stageId,
        presetId: 'motion-path',
        property: 'progress',
        trigger: stageTrigger,
        durationMs: 1100,
        delayMs: 740 + idx * staggerMs,
        repeat: packetRepeat,
        fill: 'both',
        easing: 'linear',
        pathPoints: edge.pathPoints,
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      });
    }
  });

  spokes.forEach((node, idx) => {
    const delayMs = 520 + idx * staggerMs;
    tracks.push({
      id: `layer-spoke-op-${idx}`,
      targetId: node.targetId,
      stageId,
      presetId: 'fade-in',
      property: 'opacity',
      trigger: stageTrigger,
      durationMs: 380,
      delayMs,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
    tracks.push({
      id: `layer-spoke-y-${idx}`,
      targetId: node.targetId,
      stageId,
      presetId: 'slide-in-up',
      property: 'translateY',
      trigger: stageTrigger,
      durationMs: 380,
      delayMs,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 24 }, { offset: 1, value: 0 }],
    });
  });

  bars.forEach((node, idx) => {
    tracks.push({
      id: `layer-bar-grow-${idx}`,
      targetId: node.targetId,
      stageId,
      presetId: 'bar-grow',
      property: 'progress',
      trigger: stageTrigger,
      durationMs: 520,
      delayMs: 220 + idx * staggerMs,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
  });

  return {
    stages: [{ id: stageId, trigger: stageTrigger }],
    tracks,
  };
}
