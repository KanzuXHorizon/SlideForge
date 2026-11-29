import type { Matrix, Point } from '@slideforge/scene';
type Transform = { translateX?: number; translateY?: number; rotationDeg?: number; scaleX?: number; scaleY?: number };

export function matrixFor(transform: Transform, origin: Point): Matrix {
  const theta = (transform.rotationDeg ?? 0) * Math.PI / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const a = cos * (transform.scaleX ?? 1);
  const b = sin * (transform.scaleX ?? 1);
  const c = -sin * (transform.scaleY ?? 1);
  const d = cos * (transform.scaleY ?? 1);
  return [a, b, c, d,
    origin.x - a * origin.x - c * origin.y + (transform.translateX ?? 0),
    origin.y - b * origin.x - d * origin.y + (transform.translateY ?? 0)];
}

export function multiply(parent: Matrix, child: Matrix): Matrix {
  const [a, b, c, d, e, f] = parent;
  const [x, y, z, w, tx, ty] = child;
  return [a * x + c * y, b * x + d * y, a * z + c * w, b * z + d * w, a * tx + c * ty + e, b * tx + d * ty + f];
}

export function applyMatrix(matrix: Matrix, point: Point): Point {
  const [a, b, c, d, e, f] = matrix;
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f };
}

export function pathPoint(points: readonly Point[], at: number): Point {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) throw new RangeError('A path needs at least one point.');
  if (at <= 0) return { ...first };
  if (at >= 1) return { ...last };
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y));
  let distance = at * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (length > 0 && distance <= length) {
      const previous = points[i]!;
      const next = points[i + 1]!;
      return { x: previous.x + (next.x - previous.x) * distance / length, y: previous.y + (next.y - previous.y) * distance / length };
    }
    distance -= length;
  }
  return { ...last };
}

export function pathTangentDeg(points: readonly Point[], at: number): number {
  if (points.length < 2) return 0;
  const clamped = Math.min(1, Math.max(0, at));
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0) return 0;
  let distance = clamped * total;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (length > 0 && (distance <= length || i === lengths.length - 1)) {
      const a = points[i]!;
      const b = points[i + 1]!;
      return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    }
    distance -= length;
  }
  const a = points.at(-2)!;
  const b = points.at(-1)!;
  return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
}
