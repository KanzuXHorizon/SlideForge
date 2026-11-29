import type { Mark, Rect, Scene } from './index.js';

export function markBounds(mark: Mark): Rect {
  if (mark.kind === 'text' || mark.kind === 'path') return mark.bounds;
  if (mark.kind === 'line') return {
    x: Math.min(mark.x1, mark.x2) - 1, y: Math.min(mark.y1, mark.y2) - 1,
    width: Math.abs(mark.x2 - mark.x1) + 2, height: Math.abs(mark.y2 - mark.y1) + 2,
  };
  if (mark.kind === 'polygon') {
    const xs = mark.points.map(([x]) => x);
    const ys = mark.points.map(([, y]) => y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }
  return { x: mark.x, y: mark.y, width: mark.width, height: mark.height };
}

export function targetBounds(scene: Scene) {
  const targets = new Map<string, Rect>();
  for (const mark of scene.marks) {
    const id = mark.targetId;
    if (!id) continue;
    const bounds = markBounds(mark);
    const prev = targets.get(id);
    const x = Math.min(prev?.x ?? bounds.x, bounds.x);
    const y = Math.min(prev?.y ?? bounds.y, bounds.y);
    const right = Math.max(prev ? prev.x + prev.width : bounds.x + bounds.width, bounds.x + bounds.width);
    const bottom = Math.max(prev ? prev.y + prev.height : bounds.y + bounds.height, bounds.y + bounds.height);
    targets.set(id, { x, y, width: right - x, height: bottom - y });
  }
  return targets;
}
