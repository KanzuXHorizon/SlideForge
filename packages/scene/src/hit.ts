import type { Mark, Matrix, Point, Rect, Scene } from './index.js';
import { markBounds, targetBounds } from './geometry.js';

type HitTransform = { matrix: Matrix; opacity?: number; clipProgress?: number };

function inverse(matrix: Matrix, { x, y }: Point): Point | undefined {
  const [a, b, c, d, e, f] = matrix;
  const determinant = a * d - b * c;
  if (Math.abs(determinant) < 1e-10) return;
  return { x: (d * (x - e) - c * (y - f)) / determinant, y: (-b * (x - e) + a * (y - f)) / determinant };
}

function contains(bounds: Rect, point: Point) {
  return point.x >= bounds.x && point.y >= bounds.y && point.x <= bounds.x + bounds.width && point.y <= bounds.y + bounds.height;
}

function polygonContains(points: Array<readonly [number, number]>, point: Point) {
  let inside = false;
  for (let index = 0; index < points.length; index++) {
    const [x0, y0] = points[index]!;
    const [x1, y1] = points[(index + 1) % points.length]!;
    if ((y0 > point.y) !== (y1 > point.y) && point.x < x0 + (x1 - x0) * (point.y - y0) / (y1 - y0)) inside = !inside;
  }
  return inside;
}

function hits(mark: Mark, point: Point, lineTolerance: number) {
  if (mark.kind === 'polygon') return polygonContains(mark.points, point);
  if (mark.kind === 'ellipse') {
    const dx = 2 * (point.x - mark.x) / mark.width - 1;
    const dy = 2 * (point.y - mark.y) / mark.height - 1;
    return dx * dx + dy * dy <= 1;
  }
  if (mark.kind !== 'line') return contains(markBounds(mark), point);
  const vx = mark.x2 - mark.x1;
  const vy = mark.y2 - mark.y1;
  const projection = ((point.x - mark.x1) * vx + (point.y - mark.y1) * vy) / (vx ** 2 + vy ** 2 || 1);
  const t = Math.min(1, Math.max(0, projection));
  return Math.hypot(point.x - mark.x1 - t * vx, point.y - mark.y1 - t * vy) <= lineTolerance;
}

export function hitTestScene(scene: Scene, point: Point, state?: ReadonlyMap<string, HitTransform>, lineTolerance = 4) {
  if (![point.x, point.y].every(Number.isFinite) || !contains({ x: 0, y: 0, width: scene.width, height: scene.height }, point)) return;
  const groups = state?.size ? targetBounds(scene) : undefined;
  for (let index = scene.marks.length - 1; index >= 0; index--) {
    const mark = scene.marks[index]!;
    const id = mark.targetId;
    const transform = id ? state?.get(id) : undefined;
    if (transform?.opacity === 0 || transform?.clipProgress === 0) continue;
    const local = transform ? inverse(transform.matrix, point) : point;
    if (!local) continue;
    const clip = id ? groups?.get(id) : undefined;
    if (clip && transform?.clipProgress !== undefined && !contains({ ...clip, width: clip.width * transform.clipProgress }, local)) continue;
    if (hits(mark, local, lineTolerance)) return { index, targetId: id };
  }
}
