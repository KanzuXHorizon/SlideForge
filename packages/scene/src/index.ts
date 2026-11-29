export type Rect = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };
export type Matrix = readonly [number, number, number, number, number, number];
export { hitTestScene } from './hit.js';
export { targetBounds } from './geometry.js';

export type Mark = (
  | ({ kind: 'rect'; fill: string; radius?: number; barBase?: number } & Rect)
  | ({ kind: 'image'; assetSha256: string } & Rect)
  | ({ kind: 'ellipse'; fill: string } & Rect)
  | { kind: 'polygon'; points: Array<readonly [number, number]>; fill: string }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string }
  | { kind: 'text'; x: number; y: number; bounds: Rect; text: string; fill: string; size: number; weight?: number; align?: 'start' | 'middle' | 'end' }
) & { targetId?: string };

export type Scene = { width: number; height: number; background: string; title: string; marks: Mark[] };

export function inspectTextGeometry(scene: Scene, safeMargin = 80) {
  const issues: Array<{ code: 'TEXT_OUTSIDE_SAFE_AREA' | 'TEXT_COLLISION'; mark: number; other?: number }> = [];
  const seen: Array<{ index: number; bounds: Rect }> = [];
  scene.marks.forEach((mark, index) => {
    if (mark.kind !== 'text' || !mark.text.trim()) return;
    const { bounds } = mark;
    const { x, y, width, height } = bounds;
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0 || x < safeMargin - 1 || y < safeMargin - 1 ||
        x + width > scene.width - safeMargin + 1 || y + height > scene.height - safeMargin + 1) {
      issues.push({ code: 'TEXT_OUTSIDE_SAFE_AREA', mark: index });
    }
    for (const { index: other, bounds: candidate } of seen) {
      const overlapWidth = Math.min(x + width, candidate.x + candidate.width) - Math.max(x, candidate.x);
      const overlapHeight = Math.min(y + height, candidate.y + candidate.height) - Math.max(y, candidate.y);
      if (overlapWidth > 2 && overlapHeight > 2) issues.push({ code: 'TEXT_COLLISION', mark: index, other });
    }
    seen.push({ index, bounds });
  });
  return issues;
}
