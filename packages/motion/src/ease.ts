import type { Easing } from '@slideforge/contracts';

const standard = {
  'ease-in': { x1: 0.42, y1: 0, x2: 1, y2: 1 },
  'ease-out': { x1: 0, y1: 0, x2: 0.58, y2: 1 },
  'ease-in-out': { x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
};
const bezier = (t: number, a: number, b: number) =>
  3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;

export function ease(easing: Easing, input: number) {
  const t = Math.min(1, Math.max(0, input));
  if (t === 0 || t === 1 || easing === 'linear') return t;
  const { x1, y1, x2, y2 } = typeof easing === 'string' ? standard[easing] : easing;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (bezier(mid, x1, x2) < t) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, y1, y2);
}
