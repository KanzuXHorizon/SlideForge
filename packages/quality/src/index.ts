import type { Slide } from '@slideforge/contracts';
import { planSlide } from '@slideforge/layout';
import { inspectTextGeometry, markBounds, type Rect, type Scene } from '@slideforge/scene';

export type QualityDiagnosticCode =
  | 'LAYOUT_OVERFLOW'
  | 'SAFE_AREA_VIOLATION'
  | 'TEXT_COLLISION'
  | 'TYPOGRAPHY_FLOOR'
  | 'CONTRAST_FAILURE';

export type QualityDiagnostic = {
  code: QualityDiagnosticCode;
  message: string;
  mark?: number;
  other?: number;
};

function parseHex(hex: string): [number, number, number] | undefined {
  const clean = hex.trim().replace(/^#/u, '');
  if (!/^[0-9a-f]{6}$/iu.test(clean)) return undefined;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const fg = parseHex(foregroundHex);
  const bg = parseHex(backgroundHex);
  if (!fg || !bg) return 21;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function overlaps(a: Rect, b: Rect, tolerance = 2): boolean {
  const ow = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oh = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return ow > tolerance && oh > tolerance;
}

export function inspectSceneQuality(scene: Scene, options: { safeMargin?: number; minContrast?: number } = {}): QualityDiagnostic[] {
  const safeMargin = options.safeMargin ?? 80;
  const diagnostics: QualityDiagnostic[] = [];

  for (const issue of inspectTextGeometry(scene, safeMargin)) {
    diagnostics.push({
      code: issue.code === 'TEXT_OUTSIDE_SAFE_AREA' ? 'SAFE_AREA_VIOLATION' : 'TEXT_COLLISION',
      message: issue.code === 'TEXT_OUTSIDE_SAFE_AREA' ? 'Text extends outside safe margin.' : 'Text marks overlap without allowOverlapGroup.',
      mark: issue.mark,
      other: issue.other,
    });
  }

  scene.marks.forEach((mark, index) => {
    if (mark.kind !== 'text' || !mark.text.trim()) return;
    const minSize = mark.textRole === 'heading' || mark.textRole === 'cover'
      ? 44
      : mark.textRole === 'body'
        ? 28
        : mark.textRole === 'reference'
          ? 18
          : 20;
    if (mark.size < minSize) {
      diagnostics.push({
        code: 'TYPOGRAPHY_FLOOR',
        message: `Text size ${mark.size}px is below ${minSize}px floor for ${mark.textRole ?? 'chart'}.`,
        mark: index,
      });
    }
    const bg = mark.backgroundFill ?? scene.background;
    const ratio = contrastRatio(mark.fill, bg);
    const largeText = mark.size >= 36 || (mark.size >= 28 && (mark.weight ?? 400) >= 600);
    const required = options.minContrast ?? (largeText ? 3.0 : 4.5);
    if (ratio < required) {
      diagnostics.push({
        code: 'CONTRAST_FAILURE',
        message: `Contrast ${ratio}:1 for "${mark.text}" on ${bg} is below ${required}:1.`,
        mark: index,
      });
    }
  });

  // Also check non-full-bleed non-text marks don't collide unintentionally with non-overlapping text marks
  // unless the mark is a container behind the text or shares allowOverlapGroup.
  const textMarks = scene.marks
    .map((m, i) => ({ m, i, b: markBounds(m) }))
    .filter((entry) => entry.m.kind === 'text' && entry.m.text.trim().length > 0);
  scene.marks.forEach((mark, index) => {
    if (mark.kind === 'text' || mark.kind === 'rect' || mark.kind === 'path' || mark.kind === 'image') return;
    if (mark.kind === 'line') return;
    const bounds = markBounds(mark);
    for (const t of textMarks) {
      if (mark.allowOverlapGroup && mark.allowOverlapGroup === t.m.allowOverlapGroup) continue;
      if (mark.targetId && mark.targetId === t.m.targetId) continue;
      if (overlaps(bounds, t.b, 4)) {
        diagnostics.push({
          code: 'TEXT_COLLISION',
          message: `Graphic mark ${index} overlaps unrelated text mark ${t.i}.`,
          mark: index,
          other: t.i,
        });
      }
    }
  });

  return diagnostics;
}

export function validateSlideQuality(slide: Slide, scene: Scene) {
  const diagnostics: QualityDiagnostic[] = [];
  const plan = planSlide(slide);
  if (!plan.canFit) {
    diagnostics.push({ code: 'LAYOUT_OVERFLOW', message: 'Slide content exceeds layout constraints.' });
  }
  diagnostics.push(...inspectSceneQuality(scene));
  return { ok: diagnostics.length === 0, diagnostics };
}

export { auditDeckPreflight, buildFingerprint, critiqueSlideDesign, measureSceneGeometry } from './audit.js';
export type { CompositionFingerprint, CritiqueIssue, DeckPreflightReport, DesignCritique, SceneGeometryMetrics } from './audit.js';
