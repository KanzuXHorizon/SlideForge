import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/);
const ms = z.number().int().min(0).max(120_000);
export const easingSchema = z.union([
  z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']),
  z.strictObject({
    x1: z.number().min(0).max(1), y1: z.number().min(-2).max(2),
    x2: z.number().min(0).max(1), y2: z.number().min(-2).max(2),
  }),
]);

export const motionTimelineSchema = z.strictObject({
  stages: z.array(z.strictObject({
    id, trigger: z.enum(['onClick', 'onEnter', 'atTime']), timeMs: ms.optional(),
  })).max(100),
  tracks: z.array(z.strictObject({
    id, targetId: id, stageId: id,
    property: z.enum(['opacity', 'translateX', 'translateY', 'scaleX', 'scaleY', 'rotationDeg', 'progress', 'clipProgress', 'strokeProgress']),
    trigger: z.enum(['onClick', 'withPrevious', 'afterPrevious', 'onEnter', 'atTime']),
    dependsOn: id.optional(), durationMs: z.number().int().min(0).max(10_000),
    delayMs: ms, repeat: z.number().int().min(1).max(5).optional(),
    fill: z.enum(['none', 'forwards', 'backwards', 'both']).optional(),
    easing: easingSchema,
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
