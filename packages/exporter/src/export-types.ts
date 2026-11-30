import type { Slide, TransitionPlayback } from '@slideforge/contracts';
import type { Scene } from '@slideforge/scene';

export type ExportSlide = { slide: Slide; scene: Scene; svg: string; frames: string[]; transitionPlayback?: TransitionPlayback };
