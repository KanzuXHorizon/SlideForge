import type { Transition, TransitionPlayback } from '@slideforge/contracts';
import { ease } from './ease.js';
import type { MotionPolicy } from './timeline.js';

type Layer = { opacity: number; translateX: number; translateY: number; scale: number; clip: number };
const layer = (opacity = 1): Layer => ({ opacity, translateX: 0, translateY: 0, scale: 1, clip: 1 });

export function resolveTransition(transition: Transition, timeMs: number, size: { width: number; height: number }, policy: MotionPolicy = 'full') {
  const incoming = layer();
  const outgoing = layer();
  const ended = timeMs >= transition.durationMs || transition.type === 'cut' || policy === 'reduced';
  if (ended) return { incoming, outgoing: layer(0) };
  const progress = Math.min(1, Math.max(0, ease(transition.easing, timeMs / transition.durationMs)));
  switch (transition.type) {
    case 'push': {
      const direction = transition.direction ?? 'left';
      const dx = direction === 'left' ? -size.width : direction === 'right' ? size.width : 0;
      const dy = direction === 'up' ? -size.height : direction === 'down' ? size.height : 0;
      outgoing.translateX = dx * progress;
      outgoing.translateY = dy * progress;
      incoming.translateX = -dx * (1 - progress) || 0;
      incoming.translateY = -dy * (1 - progress) || 0;
      break;
    }
    case 'wipe':
      incoming.clip = progress;
      break;
    case 'zoom':
      incoming.scale = 0.94 + progress * 0.06;
      incoming.opacity = progress;
      outgoing.opacity = 1 - progress;
      break;
    case 'fade':
    case 'crossfade':
    case 'morph':
      incoming.opacity = progress;
      outgoing.opacity = 1 - progress;
      break;
  }
  return { incoming, outgoing };
}

export function transitionPlayback(transition?: Transition): TransitionPlayback | undefined {
  if (!transition || transition.type === 'cut' || transition.durationMs === 0) return;
  const samples = Array.from({ length: 21 }, (_, index) =>
    resolveTransition(transition, transition.durationMs * index / 20, { width: 100, height: 100 }));
  if (transition.type === 'push') {
    const nearEnd = resolveTransition(transition, transition.durationMs * (1 - 1e-9), { width: 100, height: 100 });
    samples[samples.length - 1]!.outgoing = { ...nearEnd.outgoing, opacity: 0 };
  }
  const trim = (value: number) => Number(value.toFixed(6));
  const toFrame = (entry: Layer) => {
    const remaining = `${trim((1 - entry.clip) * 100)}%`;
    const insets = {
      left: `0 0 0 ${remaining}`, right: `0 ${remaining} 0 0`,
      up: `${remaining} 0 0 0`, down: `0 0 ${remaining} 0`,
    };
    return {
      opacity: trim(entry.opacity),
      transform: `translate(${trim(entry.translateX)}%,${trim(entry.translateY)}%) scale(${trim(entry.scale)})`,
      clipPath: `inset(${insets[transition.direction ?? 'left']})`,
    };
  };
  return { durationMs: transition.durationMs, incoming: samples.map(({ incoming }) => toFrame(incoming)), outgoing: samples.map(({ outgoing }) => toFrame(outgoing)) };
}
