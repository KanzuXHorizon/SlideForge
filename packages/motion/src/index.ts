export { ease } from './ease.js';
export { applyMatrix, matrixFor, multiply, pathPoint, pathTangentDeg } from './geometry.js';
export { buildLayeredFlowTimeline, buildPresetTracks, buildTransitionPreset, motionPresets } from './presets.js';
export type { LayeredFlowEdge, LayeredFlowNode, MotionPresetCategory, MotionPresetMeta } from './presets.js';
export { advanceStage, createStageState, evaluateTimeline, MotionError, planTimeline, presentationStage, resetStages, reverseStage } from './timeline.js';
export type { MotionPolicy, StageState, TargetValues } from './timeline.js';
export { resolveTransition, transitionPlayback } from './transition.js';
export type { TransitionPlayback } from '@slideforge/contracts';
