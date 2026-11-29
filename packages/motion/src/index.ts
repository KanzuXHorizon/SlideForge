export { ease } from './ease.js';
export { applyMatrix, matrixFor, multiply, pathPoint, pathTangentDeg } from './geometry.js';
export { buildPresetTracks, buildTransitionPreset, motionPresets } from './presets.js';
export type { MotionPresetCategory, MotionPresetMeta } from './presets.js';
export { advanceStage, createStageState, evaluateTimeline, MotionError, planTimeline, resetStages, reverseStage } from './timeline.js';
export type { MotionPolicy, StageState, TargetValues } from './timeline.js';
export { resolveTransition } from './transition.js';
