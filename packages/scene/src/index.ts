export type Rect = { x: number; y: number; width: number; height: number };

export type Mark = (
  | ({ kind: 'rect'; fill: string; radius?: number; barBase?: number } & Rect)
  | ({ kind: 'image'; assetSha256: string } & Rect)
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string }
  | { kind: 'text'; x: number; y: number; bounds: Rect; text: string; fill: string; size: number; weight?: number; align?: 'start' | 'middle' | 'end' }
) & { targetId?: string };

export type Scene = { width: number; height: number; background: string; title: string; marks: Mark[] };

function markBounds(mark: Mark): Rect {
  if (mark.kind === 'text') return mark.bounds;
  if (mark.kind === 'line') return {
    x: Math.min(mark.x1, mark.x2) - 1, y: Math.min(mark.y1, mark.y2) - 1,
    width: Math.abs(mark.x2 - mark.x1) + 2, height: Math.abs(mark.y2 - mark.y1) + 2,
  };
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
    const right = Math.max(prev ? prev.x + prev.width : 0, bounds.x + bounds.width);
    const bottom = Math.max(prev ? prev.y + prev.height : 0, bounds.y + bounds.height);
    targets.set(id, { x, y, width: right - x, height: bottom - y });
  }
  return targets;
}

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
