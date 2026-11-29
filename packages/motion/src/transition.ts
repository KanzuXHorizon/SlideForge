import type { Transition } from '@slideforge/contracts';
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
