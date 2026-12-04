import { motionTimelineSchema } from '@slideforge/contracts';
import type { MotionProperty, MotionTimeline, MotionTrack } from '@slideforge/contracts';
import { ease } from './ease.js';
import { pathPoint, pathTangentDeg } from './geometry.js';

type MotionErrorCode = 'MOTION_SCHEMA' | 'MOTION_REFERENCE' | 'MOTION_CYCLE' | 'MOTION_CONFLICT' | 'MOTION_KEYFRAME';
export class MotionError extends Error {
  constructor(readonly code: MotionErrorCode, message: string) { super(message); }
}
type Stage = MotionTimeline['stages'][number];
type PlannedTrack = { track: MotionTrack; anchor: Stage; offset: number; span: number };
export type MotionPolicy = 'full' | 'reduced';
export type TargetValues = Partial<Record<MotionProperty, number>>;
export type StageState = { clickStarts: Map<string, number>; activeClickCount: number };

const bounds: Record<MotionProperty, readonly [number, number]> = {
  opacity: [0, 1], translateX: [-7680, 7680], translateY: [-4320, 4320], scaleX: [0, 8], scaleY: [0, 8],
  rotationDeg: [-3600, 3600], progress: [0, 1], clipProgress: [0, 1], strokeProgress: [0, 1],
};
const startsAt = (stage: Stage) => stage.trigger === 'atTime' ? stage.timeMs ?? 0 : 0;

export function planTimeline(input: unknown, targets: ReadonlySet<string>): ReadonlyArray<PlannedTrack> {
  const parsed = motionTimelineSchema.safeParse(input);
  if (!parsed.success) throw new MotionError('MOTION_SCHEMA', 'Invalid motion timeline.');
  const { stages, tracks } = parsed.data;
  const stageById = new Map(stages.map((entry, index) => [entry.id, { entry, index }]));
  const trackById = new Map(tracks.map((entry, index) => [entry.id, { entry, index }]));
  if (stageById.size !== stages.length || trackById.size !== tracks.length) {
    throw new MotionError('MOTION_REFERENCE', 'Stage and track identities must be unique.');
  }
  if (stages.some((stage) => (stage.trigger === 'atTime') !== (stage.timeMs !== undefined))) {
    throw new MotionError('MOTION_REFERENCE', 'An at-time stage needs a time, and other stages do not take one.');
  }

  const planned = new Map<string, PlannedTrack>();
  const visiting = new Set<string>();
  function resolve(track: MotionTrack): PlannedTrack {
    const existing = planned.get(track.id);
    if (existing) return existing;
    if (visiting.has(track.id)) throw new MotionError('MOTION_CYCLE', 'Motion dependencies contain a cycle.');
    visiting.add(track.id);
    const stage = stageById.get(track.stageId);
    if (!stage || !targets.has(track.targetId)) throw new MotionError('MOTION_REFERENCE', 'Motion target or stage is missing.');
    const [min, max] = bounds[track.property];
    if (track.keyframes.some(({ offset, value }, index) =>
      value < min || value > max || (index > 0 && offset <= track.keyframes[index - 1]!.offset))) {
      throw new MotionError('MOTION_KEYFRAME', 'Keyframes are unsorted or out of range.');
    }
    const span = track.durationMs * (track.repeat ?? 1);
    let anchor = stage.entry;
    let offset = track.delayMs;
    if (track.trigger === 'withPrevious' || track.trigger === 'afterPrevious') {
      const previous = track.dependsOn ? trackById.get(track.dependsOn)?.entry : undefined;
      if (!previous || previous.stageId !== track.stageId) {
        throw new MotionError('MOTION_REFERENCE', 'A linked track needs a dependency in the same stage.');
      }
      const parent = resolve(previous);
      anchor = parent.anchor;
      offset += parent.offset + (track.trigger === 'afterPrevious' ? parent.span : 0);
    } else if (track.dependsOn || track.trigger !== stage.entry.trigger) {
      throw new MotionError('MOTION_REFERENCE', 'The track trigger must match its stage or name a dependency.');
    }
    if (startsAt(anchor) + offset + span > 120_000) {
      throw new MotionError('MOTION_REFERENCE', 'A motion track extends beyond the supported timeline length.');
    }
    const result = { track, anchor, offset, span };
    planned.set(track.id, result);
    visiting.delete(track.id);
    return result;
  }

  const result = tracks.map(resolve);
  const groups = new Map<string, PlannedTrack[]>();
  for (const item of result) {
    const { track, anchor } = item;
    const key = track.targetId + '|' + track.property + '|' + (anchor.trigger === 'onClick' ? anchor.id : 'auto');
    const list = groups.get(key) ?? [];
    const start = startsAt(anchor) + item.offset;
    for (const candidate of list) {
      const other = startsAt(candidate.anchor) + candidate.offset;
      if (start === other || (start < other + candidate.span && other < start + item.span)) {
        throw new MotionError('MOTION_CONFLICT', 'Tracks overlap on the same target and property.');
      }
    }
    list.push(item);
    groups.set(key, list);
  }
  return result;
}

function trackValue(track: MotionTrack, progress: number) {
  const frames = track.keyframes;
  if (progress <= frames[0]!.offset) return frames[0]!.value;
  const next = frames.findIndex(({ offset }) => offset >= progress);
  if (next < 1) return frames.at(-1)!.value;
  const left = frames[next - 1]!;
  const right = frames[next]!;
  const t = ease(track.easing, (progress - left.offset) / (right.offset - left.offset));
  const [min, max] = bounds[track.property];
  return Math.min(max, Math.max(min, left.value + (right.value - left.value) * t));
}

export function evaluateTimeline(plan: ReadonlyArray<PlannedTrack>, timeMs: number, clickStarts: ReadonlyMap<string, number>, policy: MotionPolicy = 'full') {
  if (!Number.isFinite(timeMs)) throw new RangeError('Motion time must be finite.');
  const frames = new Map<string, TargetValues>();
  const values = new Map<string, { start: number; active: boolean }>();
  for (const { track, anchor, offset, span } of plan) {
    const stage = anchor.trigger === 'onClick' ? clickStarts.get(anchor.id) ?? Infinity : startsAt(anchor);
    const start = stage + offset;
    const elapsed = timeMs - start;
    const active = timeMs >= (policy === 'reduced' ? stage : start);
    const fill = track.fill ?? 'both';
    const finished = elapsed >= span || (active && policy === 'reduced');
    if ((!active && fill !== 'both' && fill !== 'backwards') ||
        (finished && elapsed > span && fill !== 'both' && fill !== 'forwards')) continue;
    const key = track.targetId + '|' + track.property;
    const previous = values.get(key);
    if (previous && (active ? previous.active && previous.start > start : previous.active || previous.start <= start)) continue;
    const progress = !active ? 0 : finished || track.durationMs === 0 ? 1 : (elapsed % track.durationMs) / track.durationMs;
    const frame = frames.get(track.targetId) ?? {};
    const val = trackValue(track, progress);
    frame[track.property] = val;
    if (track.pathPoints && track.pathPoints.length >= 2) {
      const pt = pathPoint(track.pathPoints, val);
      frame.translateX = pt.x;
      frame.translateY = pt.y;
      if (track.orientToPath) {
        frame.rotationDeg = pathTangentDeg(track.pathPoints, val);
      }
    }
    frames.set(track.targetId, frame);
    values.set(key, { start, active });
  }
  return frames;
}

export function presentationStage(plan: ReadonlyArray<PlannedTrack>, timeline: MotionTimeline, count: number) {
  const clickStarts = new Map<string, number>();
  let start = 0;
  let end = plan.reduce((latest, { anchor, offset, span }) =>
    anchor.trigger === 'onClick' ? latest : Math.max(latest, startsAt(anchor) + offset + span), 0);
  for (const { id } of timeline.stages.filter(({ trigger }) => trigger === 'onClick').slice(0, count)) {
    start = end + 1;
    clickStarts.set(id, start);
    end = start + plan.reduce((latest, { anchor, offset, span }) =>
      anchor.id === id ? Math.max(latest, offset + span) : latest, 0);
  }
  return { start, end, clickStarts };
}

export function createStageState(): StageState {
  return { clickStarts: new Map(), activeClickCount: 0 };
}

export function advanceStage(timeline: MotionTimeline, state: StageState, timeMs: number): StageState {
  const clicks = timeline.stages.filter((s) => s.trigger === 'onClick');
  if (state.activeClickCount >= clicks.length) return state;
  const nextStage = clicks[state.activeClickCount]!;
  const clickStarts = new Map(state.clickStarts);
  clickStarts.set(nextStage.id, timeMs);
  return { clickStarts, activeClickCount: state.activeClickCount + 1 };
}

export function reverseStage(timeline: MotionTimeline, state: StageState): StageState {
  if (state.activeClickCount <= 0) return state;
  const clicks = timeline.stages.filter((s) => s.trigger === 'onClick');
  const prevStage = clicks[state.activeClickCount - 1];
  const clickStarts = new Map(state.clickStarts);
  if (prevStage) clickStarts.delete(prevStage.id);
  return { clickStarts, activeClickCount: state.activeClickCount - 1 };
}

export function resetStages(): StageState {
  return createStageState();
}
