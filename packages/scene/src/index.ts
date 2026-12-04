export type Rect = { x: number; y: number; width: number; height: number };
export const editorialPhotoKey = 'artwork:photo';

export type Point = { x: number; y: number };
export type Matrix = readonly [number, number, number, number, number, number];
export type TableGrid = Rect & {
  rowHeight: number;
  colWidths?: number[];
  rowHeights?: number[];
  headerSize?: number;
  bodySize?: number;
  omittedRows: number;
  border: string;
  rows: Array<Array<{
    text: string;
    align: 'left' | 'center' | 'right';
    fill: string;
    color: string;
    bold: boolean;
  }>>;
};
export { hitTestScene } from './hit.js';
export { markBounds, targetBounds } from './geometry.js';

export type RectGradient = {
  from: string;
  to: string;
  direction: 'vertical' | 'horizontal';
  fromOpacity?: number;
  toOpacity?: number;
};

export type Mark = (
  | ({ kind: 'rect'; fill: string; gradient?: RectGradient; radius?: number; barBase?: number; barBaseY?: number; stroke?: string; strokeWidth?: number; strokeDasharray?: string; opacity?: number } & Rect)
  | ({ kind: 'image'; assetSha256: string; alt?: string; crop?: Rect; fit?: 'contain' | 'cover'; maskRadius?: number; maskCircle?: boolean; maskShape?: 'circle' | 'arch' | 'pill' | 'diamond' | 'hexagon'; opacity?: number; intrinsicWidth?: number; intrinsicHeight?: number } & Rect)
  | ({ kind: 'ellipse'; fill: string; stroke?: string; strokeWidth?: number; opacity?: number } & Rect)
  | { kind: 'polygon'; points: Array<readonly [number, number]>; fill: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; strokeWidth?: number; strokeDasharray?: string; strokeLinecap?: 'round' | 'butt' | 'square'; opacity?: number }
  | { kind: 'path'; d: string; bounds: Rect; fill?: string; stroke?: string; strokeWidth?: number; strokeDasharray?: string; strokeLinecap?: 'round' | 'butt' | 'square'; strokeLinejoin?: 'round' | 'miter' | 'bevel'; opacity?: number }
  | { kind: 'text'; x: number; y: number; bounds: Rect; text: string; truncated?: true; fill: string; size: number; weight?: number; fontFamily?: 'sans' | 'serif' | 'mono'; letterSpacing?: number; tabularNums?: boolean; align?: 'start' | 'middle' | 'end'; opacity?: number }
) & {
  targetId?: string;
  sharedKey?: string;
  allowOverlapGroup?: string;
  backgroundFill?: string;
  textRole?: 'cover' | 'heading' | 'body' | 'chart' | 'reference';
  tableGrid?: TableGrid;
  tableGridPart?: true;
};

export type Scene = { width: number; height: number; background: string; title: string; marks: Mark[] };

export function inspectTextGeometry(scene: Scene, safeMargin = 80) {
  const issues: Array<{ code: 'TEXT_OUTSIDE_SAFE_AREA' | 'TEXT_COLLISION'; mark: number; other?: number }> = [];
  const seen: Array<{ index: number; bounds: Rect; allowOverlapGroup?: string }> = [];
  scene.marks.forEach((mark, index) => {
    if (mark.kind !== 'text' || !mark.text.trim()) return;
    const { bounds } = mark;
    const { x, y, width, height } = bounds;
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0 || x < safeMargin - 1 || y < safeMargin - 1 ||
        x + width > scene.width - safeMargin + 1 || y + height > scene.height - safeMargin + 1) {
      issues.push({ code: 'TEXT_OUTSIDE_SAFE_AREA', mark: index });
    }
    for (const { index: other, bounds: candidate, allowOverlapGroup } of seen) {
      if (mark.allowOverlapGroup && allowOverlapGroup === mark.allowOverlapGroup) continue;
      const overlapWidth = Math.min(x + width, candidate.x + candidate.width) - Math.max(x, candidate.x);
      const overlapHeight = Math.min(y + height, candidate.y + candidate.height) - Math.max(y, candidate.y);
      if (overlapWidth > 2 && overlapHeight > 2) issues.push({ code: 'TEXT_COLLISION', mark: index, other });
    }
    seen.push({ index, bounds, allowOverlapGroup: mark.allowOverlapGroup });
  });
  return issues;
}
