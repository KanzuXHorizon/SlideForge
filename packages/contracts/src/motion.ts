import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/);
const ms = z.number().int().min(0).max(120_000);

export const motionPresetIds = [
  'appear', 'fade-in', 'slide-in-left', 'slide-in-right', 'slide-in-up', 'slide-in-down',
  'rise', 'float', 'zoom-in', 'wipe-in', 'masked-reveal', 'draw-stroke', 'text-build', 'group-stagger',
  'highlight', 'pulse', 'gentle-scale', 'underline-draw', 'color-emphasis', 'count-up',
  'disappear', 'fade-out', 'slide-out-left', 'slide-out-right', 'slide-out-up', 'slide-out-down',
  'shrink', 'wipe-out',
  'translate', 'relative-translate', 'rotate', 'scale', 'combined-transform', 'motion-path', 'orient-to-path',
  'line-draw', 'bar-grow', 'pie-reveal', 'scatter-reveal', 'kpi-count-up', 'timeline-stage',
  'diagram-node-reveal', 'connector-draw',
  'cut', 'fade', 'crossfade', 'push', 'wipe', 'zoom', 'shared-element-morph',
] as const;

export const motionPresetIdSchema = z.enum(motionPresetIds);
export type MotionPresetId = z.infer<typeof motionPresetIdSchema>;

export const easingSchema = z.union([
  z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']),
  z.strictObject({
    x1: z.number().min(0).max(1), y1: z.number().min(-2).max(2),
    x2: z.number().min(0).max(1), y2: z.number().min(-2).max(2),
  }),
]);

export const pathPointsSchema = z.array(z.strictObject({
  x: z.number().min(-7680).max(7680),
  y: z.number().min(-4320).max(4320),
})).min(2).max(32);

export const motionTimelineSchema = z.strictObject({
  stages: z.array(z.strictObject({
    id, trigger: z.enum(['onClick', 'onEnter', 'atTime']), timeMs: ms.optional(),
  })).max(100),
  tracks: z.array(z.strictObject({
    id, targetId: id, stageId: id,
    presetId: motionPresetIdSchema.optional(),
    property: z.enum(['opacity', 'translateX', 'translateY', 'scaleX', 'scaleY', 'rotationDeg', 'progress', 'clipProgress', 'strokeProgress']),
    trigger: z.enum(['onClick', 'withPrevious', 'afterPrevious', 'onEnter', 'atTime']),
    dependsOn: id.optional(), durationMs: z.number().int().min(0).max(10_000),
    delayMs: ms, repeat: z.number().int().min(1).max(5).optional(),
    fill: z.enum(['none', 'forwards', 'backwards', 'both']).optional(),
    easing: easingSchema,
    pathPoints: pathPointsSchema.optional(),
    orientToPath: z.boolean().optional(),
    keyframes: z.array(z.strictObject({ offset: z.number().min(0).max(1), value: z.number().min(-1e5).max(1e5) })).min(1).max(64),
  })).max(200),
});

export const transitionSchema = z.strictObject({
  type: z.enum(['cut', 'fade', 'crossfade', 'push', 'wipe', 'zoom', 'morph']),
  easing: easingSchema,
  durationMs: z.number().int().min(0).max(10_000),
  direction: z.enum(['left', 'right', 'up', 'down']).optional(),
  sharedKeys: z.array(id).max(100).optional(),
});

export type Easing = z.infer<typeof easingSchema>;
export type MotionTimeline = z.infer<typeof motionTimelineSchema>;
export type MotionTrack = MotionTimeline['tracks'][number];
export type MotionProperty = MotionTrack['property'];
export type Transition = z.infer<typeof transitionSchema>;
export type TransitionPlayback = {
  durationMs: number;
  incoming: Array<{ opacity: number; transform: string; clipPath: string }>;
  outgoing: Array<{ opacity: number; transform: string; clipPath: string }>;
};
