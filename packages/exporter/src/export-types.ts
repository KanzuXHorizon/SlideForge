import type { Slide, TransitionPlayback } from '@slideforge/contracts';
import type { Scene } from '@slideforge/scene';

export type WaapiTargetStyle = {
  opacity?: number;
  transform?: string;
  clipPath?: string;
  strokeDashoffset?: number;
};

export type WaapiTrackSpec = {
  targetId: string;
  stageId: string;
  trigger: 'onEnter' | 'atTime' | 'onClick';
  kind?: 'stroke';
  startMs: number;
  durationMs: number;
  repeat: number;
  fill: 'both' | 'forwards' | 'backwards' | 'none';
  easing: string;
  keyframes: Array<{ offset: number; opacity?: number; transform?: string; clipPath?: string; strokeDashoffset?: number }>;
};

export type WaapiSlideSpec = {
  initialStyles: Record<string, WaapiTargetStyle>;
  stageEndStyles: Array<Record<string, WaapiTargetStyle>>;
  clickStageIds: string[];
  tracks: WaapiTrackSpec[];
};

export type ExportSlide = {
  slide: Slide;
  scene: Scene;
  svg: string;
  frames: string[];
  transitionPlayback?: TransitionPlayback;
  sharedTransition?: string;
  interactiveSvg?: string;
  waapi?: WaapiSlideSpec;
};
