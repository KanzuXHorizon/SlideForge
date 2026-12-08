import type { LocaleTag, Slide, VisualData } from '@slideforge/contracts';
import { stackItemRange } from '@slideforge/contracts';
import { deriveTonalRamp, measureText, mixHex, wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { compileFlowchart, semanticNodeMarks } from './flowchart.js';
import { iconMarks } from './icons.js';
import { compileVenn } from './venn.js';
import {
  contrastTextFor,
  hasPrefixedTarget,
  makeText,
  resolveSlideTheme,
  slideMotionTargets,
  surfaceBox,
  surfaceFill,
  wrapTextLines,
  type SlideThemeSpec,
} from './shared.js';

export type TimelineValidationIssue = {
  code: 'TIMELINE_DURATION_MISMATCH' | 'MISSING_TIMELINE_DURATION';
  message: string;
};

type ParsedTimelineSegment = {
  id: string;
  label: string;
  detail: string;
  duration?: number;
  kind: 'main' | 'qa' | 'buffer' | 'milestone';
};

function parseItemDuration(title: string): { label: string; duration?: number; unit?: string; kind: 'main' | 'qa' } {
  const isQa = /\b(?:q&a|hỏi\s*đáp)\b/iu.test(title);
  const m = title.match(/\(\s*(\d+(?:\.\d+)?)\s*(p|phút|m|min|mins|h|giờ)\s*\)\s*$/iu);
  if (!m) return { label: title, kind: isQa ? 'qa' : 'main' };
  const duration = Number(m[1]);
  const label = title.slice(0, m.index).trim() || title;
  return { label, duration: duration > 0 ? duration : undefined, unit: m[2], kind: isQa ? 'qa' : 'main' };
}

export function validateTimelineData(slide: Slide): TimelineValidationIssue[] {
  const tl = slide.visualData?.timeline;
  if (!tl) return [];
  const issues: TimelineValidationIssue[] = [];
  if (tl.mode === 'proportional' && tl.segments.some((s) => !(typeof s.duration === 'number' && s.duration > 0))) {
    issues.push({
      code: 'MISSING_TIMELINE_DURATION',
      message: 'Proportional timeline segments require positive numeric durations.',
    });
  }
  if (tl.totalDuration !== undefined) {
    const allSum = tl.segments.reduce((sum, s) => sum + (s.duration ?? 0), 0);
    const mainSum = tl.segments
      .filter((s) => s.kind !== 'qa' && s.kind !== 'buffer')
      .reduce((sum, s) => sum + (s.duration ?? 0), 0);
    if (Math.abs(tl.totalDuration - mainSum) > 0.01 && Math.abs(tl.totalDuration - allSum) > 0.01) {
      issues.push({
        code: 'TIMELINE_DURATION_MISMATCH',
        message: `Timeline totalDuration (${tl.totalDuration}) does not match segment sum (${mainSum}${mainSum !== allSum ? ` / ${allSum} total` : ''}).`,
      });
    }
  }
  return issues;
}

export function validateDiagramGraph(slide: Slide): Array<{ code: 'DIAGRAM_CYCLE' | 'MISSING_NODE'; message: string }> {
  const diagram = slide.visualData?.diagram;
  if (!diagram) return [];
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]));
  const issues: Array<{ code: 'DIAGRAM_CYCLE' | 'MISSING_NODE'; message: string }> = [];
  for (const edge of diagram.edges ?? []) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) {
      issues.push({ code: 'MISSING_NODE', message: `Edge references unknown node: ${edge.from} -> ${edge.to}` });
    }
  }
  for (const node of diagram.nodes) {
    const visited = new Set<string>([node.id]);
    let cur = node.parentId;
    while (cur) {
      if (visited.has(cur)) {
        issues.push({ code: 'DIAGRAM_CYCLE', message: `Cycle detected in hierarchy at ${cur}.` });
        break;
      }
      visited.add(cur);
      cur = byId.get(cur)?.parentId;
    }
  }
  return issues;
}

function itemsOf(slide: Slide, min = 3, locale: LocaleTag = 'en-US') {
  const vi = locale === 'vi-VN';
  const list = slide.items?.length ? slide.items : [
    { id: '1', title: vi ? 'Giai đoạn 1' : 'Phase 1', body: vi ? 'Xác định phạm vi nghiên cứu' : 'Define research scope' },
    { id: '2', title: vi ? 'Giai đoạn 2' : 'Phase 2', body: vi ? 'Thu thập mẫu chính' : 'Collect primary samples' },
    { id: '3', title: vi ? 'Giai đoạn 3' : 'Phase 3', body: vi ? 'Kiểm chứng kết quả' : 'Validate findings' },
    { id: '4', title: vi ? 'Giai đoạn 4' : 'Phase 4', body: vi ? 'Công bố bằng chứng' : 'Publish evidence' },
  ];
  return list.slice(0, Math.max(min, list.length));
}

function cardBox(slot: Rect, theme: SlideThemeSpec, targetId: string, fillOverride?: string): Mark {
  if (fillOverride) {
    return {
      kind: 'rect',
      x: slot.x,
      y: slot.y,
      width: slot.width,
      height: slot.height,
      radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius,
      fill: fillOverride,
      stroke: theme.border,
      strokeWidth: 1.5,
      targetId,
    };
  }
  return surfaceBox(slot, theme, targetId);
}

function compileSwot(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const labels = locale === 'vi-VN'
    ? ['Điểm mạnh', 'Điểm yếu', 'Cơ hội', 'Thách thức']
    : ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'];
  const colors = [theme.positive, theme.negative, theme.accent, theme.series[2] ?? theme.accent];
  const items = itemsOf(slide, 4, locale).slice(0, 4);
  const bg = surfaceFill(theme);
  const gap = 24;
  const w = (slot.width - gap) / 2;
  const h = (slot.height - gap) / 2;
  const marks: Mark[] = [];
  items.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = slot.x + col * (w + gap);
    const y = slot.y + row * (h + gap);
    const color = colors[idx]!;
    marks.push(cardBox({ x, y, width: w, height: h }, theme, 'diagram'));
    marks.push({ kind: 'rect', x, y, width: 10, height: h, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 5, fill: color, targetId: 'diagram' });
    marks.push(makeText(`${labels[idx]}: ${item.title}`, x + 32, y + 48, 28, { weight: 700, maxWidth: w - 60, fill: color, backgroundFill: bg, targetId: 'diagram' }));
    marks.push(...wrapTextLines(item.body || labels[idx]!, x + 32, y + 92, w - 60, 24, 34, 3, { fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function tonalPalette(theme: SlideThemeSpec, count: number): string[] {
  if (count <= 1) return [theme.accent];
  const anchor = theme.isDark ? theme.surfaceAlt : theme.background;
  return Array.from({ length: count }, (_, idx) => {
    const ratio = 1 - (idx / count) * 0.62;
    return mixHex(theme.accent, anchor, ratio);
  });
}

function gearPath(cx: number, cy: number, outerR: number, rootR: number, teeth: number, phaseRad: number): string {
  const step = (Math.PI * 2) / teeth;
  const parts: string[] = [];
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  for (let i = 0; i < teeth; i++) {
    const a0 = phaseRad + i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.28;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.68;
    parts.push(`${i === 0 ? 'M' : 'L'} ${pt(rootR, a0)} L ${pt(rootR, a1)} L ${pt(outerR, a2)} L ${pt(outerR, a3)} L ${pt(rootR, a4)}`);
  }
  return parts.join(' ') + ' Z';
}

function puzzlePiecePath(x: number, y: number, w: number, h: number, leftSocket: boolean, rightTab: boolean, r: number): string {
  const tab = Math.min(26, Math.round(h * 0.17));
  const neck = Math.round(tab * 0.46);
  const midY = y + h / 2;
  const f = (n: number) => Number(n.toFixed(1));
  const segs: string[] = [
    `M ${f(x + r)} ${f(y)}`,
    `L ${f(x + w - r)} ${f(y)}`,
    ...(r > 0 ? [`Q ${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)}`] : []),
  ];
  if (rightTab) {
    segs.push(
      `L ${f(x + w)} ${f(midY - neck)}`,
      `C ${f(x + w + tab * 0.35)} ${f(midY - neck)} ${f(x + w + tab * 0.3)} ${f(midY - tab * 0.92)} ${f(x + w + tab * 0.96)} ${f(midY - tab * 0.68)}`,
      `C ${f(x + w + tab * 1.32)} ${f(midY - tab * 0.44)} ${f(x + w + tab * 1.32)} ${f(midY + tab * 0.44)} ${f(x + w + tab * 0.96)} ${f(midY + tab * 0.68)}`,
      `C ${f(x + w + tab * 0.3)} ${f(midY + tab * 0.92)} ${f(x + w + tab * 0.35)} ${f(midY + neck)} ${f(x + w)} ${f(midY + neck)}`,
    );
  }
  segs.push(
    `L ${f(x + w)} ${f(y + h - r)}`,
    ...(r > 0 ? [`Q ${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)}`] : []),
    `L ${f(x + r)} ${f(y + h)}`,
    ...(r > 0 ? [`Q ${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)}`] : []),
  );
  if (leftSocket) {
    segs.push(
      `L ${f(x)} ${f(midY + neck)}`,
      `C ${f(x + tab * 0.35)} ${f(midY + neck)} ${f(x + tab * 0.3)} ${f(midY + tab * 0.92)} ${f(x + tab * 0.96)} ${f(midY + tab * 0.68)}`,
      `C ${f(x + tab * 1.32)} ${f(midY + tab * 0.44)} ${f(x + tab * 1.32)} ${f(midY - tab * 0.44)} ${f(x + tab * 0.96)} ${f(midY - tab * 0.68)}`,
      `C ${f(x + tab * 0.3)} ${f(midY - tab * 0.92)} ${f(x + tab * 0.35)} ${f(midY - neck)} ${f(x)} ${f(midY - neck)}`,
    );
  }
  segs.push(
    `L ${f(x)} ${f(y + r)}`,
    ...(r > 0 ? [`Q ${f(x)} ${f(y)} ${f(x + r)} ${f(y)}`] : []),
    'Z',
  );
  return segs.join(' ');
}

function compilePyramidOrFunnel(slide: Slide, slot: Rect, locale: LocaleTag, funnel: boolean, horizontal: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const bg = surfaceFill(theme);
  const tones = tonalPalette(theme, items.length);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  if (horizontal) {
    const stepW = (slot.width - 64) / items.length;
    const maxH = slot.height - 96;
    items.forEach((item, idx) => {
      const h1 = maxH * (1 - idx * 0.14);
      const h2 = maxH * (1 - (idx + 1) * 0.14);
      const x = slot.x + 32 + idx * stepW;
      const cy = slot.y + slot.height / 2;
      const fill = tones[idx]!;
      const txtFill = contrastTextFor(fill);
      marks.push({
        kind: 'polygon',
        points: [[x, cy - h1 / 2], [x + stepW - 8, cy - h2 / 2], [x + stepW - 8, cy + h2 / 2], [x, cy + h1 / 2]],
        fill, targetId: 'diagram',
      });
      const labelRows = Math.min(2, wrapMeasuredText(item.title, stepW - 24, 22, 700).length);
      marks.push(...wrapTextLines(item.title, x + (stepW - 8) / 2, cy + 8 - (labelRows - 1) * 14, stepW - 24, 22, 28, 2, {
        align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram',
      }));
    });
    return marks;
  }
  const n = items.length;
  const rowH = (slot.height - 64) / n;
  const maxW = slot.width * 0.50;
  const cx = slot.x + slot.width * 0.31;
  const lx = slot.x + slot.width * 0.64;
  const labelWidth = slot.width * 0.33;
  items.forEach((item, idx) => {
    const t0 = funnel ? 1 - idx / (n + 1) : (idx + 0.35) / n;
    const t1 = funnel ? 1 - (idx + 1) / (n + 1) : (idx + 1.15) / n;
    const w0 = maxW * t0;
    const w1 = maxW * t1;
    const y = slot.y + 32 + idx * rowH;
    const midY = y + rowH / 2;
    const fill = tones[idx]!;
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'polygon',
      points: [[cx - w0 / 2, y + 4], [cx + w0 / 2, y + 4], [cx + w1 / 2, y + rowH - 6], [cx - w1 / 2, y + rowH - 6]],
      fill, targetId: 'diagram',
    });
    marks.push(makeText(String(idx + 1), cx, midY + 8, 24,
      { align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
    const edgeRight = cx + (w0 + w1) / 4;
    marks.push({
      kind: 'line', x1: edgeRight + 8, y1: midY, x2: lx - 22, y2: midY,
      stroke: theme.border, strokeWidth: 2, targetId: 'diagram',
    });
    marks.push({
      kind: 'ellipse', x: lx - 22, y: midY - 5, width: 10, height: 10,
      fill, targetId: 'diagram', allowOverlapGroup: 'leader-dot',
    });
    const title = wrapTextLines(`${idx + 1}. ${item.title}`, lx, y + 32, labelWidth, 24, 30, 2, {
      weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram',
    });
    const bodyY = y + 62 + Math.max(0, title.length - 1) * 30;
    const lines = Math.max(1, Math.floor((rowH - (bodyY - y) - 6) / 26) + 1);
    marks.push(...title, ...wrapTextLines(item.body, lx, bodyY, labelWidth, 20, 26, lines, {
      fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
    }));
  });
  return marks;
}

function compileTarget(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 5);
  const bg = surfaceFill(theme);
  const tones = tonalPalette(theme, items.length);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width * 0.28;
  const cy = slot.y + slot.height / 2;
  const maxR = Math.min(slot.height * 0.40, slot.width * 0.22, 224);
  const lx = slot.x + slot.width * 0.59;
  const labelW = slot.width * 0.37;
  const rowStep = Math.min(108, (slot.height - 96) / Math.max(1, items.length));
  const startY = slot.y + Math.max(58, Math.round((slot.height - rowStep * items.length) / 2) + 28);
  const ringRadii = items.map((_, idx) => maxR * (1 - idx / (items.length + 0.45)));
  items.forEach((_, idx) => {
    const r = ringRadii[idx]!;
    const fill = tones[items.length - 1 - idx]!;
    marks.push({
      kind: 'ellipse', x: cx - r, y: cy - r, width: r * 2, height: r * 2,
      fill, stroke: bg, strokeWidth: 3, allowOverlapGroup: 'target', targetId: 'diagram',
    });
  });
  items.forEach((item, idx) => {
    const rOuter = ringRadii[idx]!;
    const rInner = idx === items.length - 1 ? 0 : ringRadii[idx + 1]!;
    const bandR = (rOuter + rInner) / 2;
    const fill = tones[items.length - 1 - idx]!;
    const ly = startY + idx * rowStep;
    const angle = items.length === 1 ? 0 : -0.62 + (idx / (items.length - 1)) * 1.24;
    const px = cx + bandR * Math.cos(angle);
    const py = cy + bandR * Math.sin(angle);
    const elbowX = cx + maxR + 28;
    const lineY = ly - 7;
    const d = `M ${px.toFixed(1)} ${py.toFixed(1)} L ${elbowX.toFixed(1)} ${lineY.toFixed(1)} L ${(lx - 14).toFixed(1)} ${lineY.toFixed(1)}`;
    marks.push({
      kind: 'path', d, stroke: theme.muted, strokeWidth: 1.75,
      bounds: { x: Math.min(px, lx - 14), y: Math.min(py, lineY), width: Math.max(1, lx - 14 - px), height: Math.max(1, Math.abs(lineY - py)) },
      targetId: 'diagram', allowOverlapGroup: 'target',
    });
    marks.push({
      kind: 'ellipse', x: px - 5, y: py - 5, width: 10, height: 10,
      fill: bg, stroke: theme.ink, strokeWidth: 2, allowOverlapGroup: 'target', targetId: 'diagram',
    });
    marks.push({ kind: 'rect', x: lx - 8, y: ly - 17, width: 20, height: 20, radius: 10, fill, targetId: 'diagram' });
    marks.push(...wrapTextLines(item.body ? `${item.title}: ${item.body}` : item.title,
      lx + 24, ly, labelW - 24, 22, 28, 3,
      { weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileChevrons(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const marks: Mark[] = [];
  const gap = 14;
  const w = (slot.width - gap * (items.length - 1)) / items.length;
  const tip = 26;
  const layouts = items.map((item, idx) => {
    const padL = idx === 0 ? 32 : tip + 24;
    const textW = Math.max(80, w - padL - tip - 16);
    const titleText = `${idx + 1}. ${item.title}`;
    const bodyLines = item.body.trim() ? wrapMeasuredText(item.body, textW, 22, 400).slice(0, 3) : [];
    const iconH = item.icon ? 42 : 0;
    const contentH = iconH + 34 + (bodyLines.length ? 16 + bodyLines.length * 30 : 0);
    return { item, padL, textW, titleText, bodyLines, iconH, contentH };
  });
  const maxContentH = Math.max(...layouts.map((l) => l.contentH));
  const h = Math.min(280, Math.min(slot.height - 32, Math.max(192, maxContentH + 64)));
  const y = slot.y + Math.max(20, Math.round((slot.height - h) * 0.34));
  const ramp = deriveTonalRamp(theme, items.length);
  layouts.forEach(({ item, padL, textW, titleText, bodyLines, iconH, contentH }, idx) => {
    const x = slot.x + idx * (w + gap);
    const fill = ramp[idx]!;
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'polygon',
      points: idx === 0
        ? [[x, y], [x + w - tip, y], [x + w, y + h / 2], [x + w - tip, y + h], [x, y + h]]
        : [[x, y], [x + w - tip, y], [x + w, y + h / 2], [x + w - tip, y + h], [x, y + h], [x + tip, y + h / 2]],
      fill, targetId: 'diagram',
    });
    const topPad = Math.max(24, Math.round((h - contentH) / 2));
    if (item.icon) {
      marks.push(...iconMarks(item.icon, x + padL, y + topPad, 28, { color: txtFill, strokeWidth: 2, targetId: 'diagram', allowOverlapGroup: 'icon' }));
    }
    const titleY = y + topPad + iconH + 24;
    marks.push(makeText(titleText, x + padL, titleY, 24, { weight: 700, fill: txtFill, maxWidth: textW, backgroundFill: fill, targetId: 'diagram' }));
    if (bodyLines.length) {
      marks.push(...wrapTextLines(item.body, x + padL, titleY + 42, textW, 22, 30, 3, { fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
    }
  });
  return marks;
}

function compileCircularOrCycle(slide: Slide, slot: Rect, locale: LocaleTag, cycle: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const hasBody = items.some((it) => Boolean(it.body.trim()));
  const tones = tonalPalette(theme, items.length);
  const targets = slideMotionTargets(slide);
  const granular = hasPrefixedTarget(targets, 'diagram:');
  const marks: Mark[] = [surfaceBox(slot, theme, granular ? 'diagram:container' : 'diagram')];
  const cx = slot.x + slot.width / 2;
  const bw = hasBody
    ? Math.min(340, Math.max(240, Math.round(slot.width * 0.25)))
    : Math.min(280, Math.max(216, Math.round(slot.width * 0.22)));
  const bh = hasBody
    ? Math.min(144, Math.max(122, Math.round(slot.height * 0.21)))
    : Math.min(100, Math.max(84, Math.round(slot.height * 0.15)));
  const angles = items.map((_, idx) => -Math.PI / 2 + (idx * Math.PI * 2) / items.length);
  const sins = angles.map((a) => Math.sin(a));
  const minSin = Math.min(...sins);
  const maxSin = Math.max(...sins);
  const ySpan = Math.max(1, maxSin - minSin);
  const rx = Math.max(140, Math.min(slot.width * 0.34, slot.width / 2 - bw / 2 - 32));
  const ry = Math.max(100, Math.min(slot.height * 0.34, (slot.height - bh - 56) / ySpan));
  const cy = slot.y + slot.height / 2 - ry * (minSin + maxSin) / 2;
  const nodePositions = angles.map((angle) => ({
    angle,
    x: cx + rx * Math.cos(angle),
    y: cy + ry * Math.sin(angle),
  }));

  const insideBox = (px: number, py: number, nx: number, ny: number, padX: number, padY: number) =>
    Math.abs(px - nx) <= bw / 2 + padX && Math.abs(py - ny) <= bh / 2 + padY;

  const arcColor = cycle ? theme.accent : theme.muted;
  for (let idx = 0; idx < items.length; idx++) {
    const a0 = nodePositions[idx]!.angle;
    const nextIdx = (idx + 1) % items.length;
    const a1 = a0 + (Math.PI * 2) / items.length;
    const src = nodePositions[idx]!;
    const dst = nodePositions[nextIdx]!;
    const steps = 40;
    let startA = a0 + 0.12;
    let endA = a1 - 0.16;
    for (let s = 1; s < steps; s++) {
      const a = a0 + ((a1 - a0) * s) / steps;
      const px = cx + rx * Math.cos(a);
      const py = cy + ry * Math.sin(a);
      if (!insideBox(px, py, src.x, src.y, 10, 10)) {
        startA = a;
        break;
      }
    }
    for (let s = steps - 1; s > 0; s--) {
      const a = a0 + ((a1 - a0) * s) / steps;
      const px = cx + rx * Math.cos(a);
      const py = cy + ry * Math.sin(a);
      if (!insideBox(px, py, dst.x, dst.y, 18, 16)) {
        endA = a;
        break;
      }
    }
    if (endA > startA + 0.05) {
      const sx = cx + rx * Math.cos(startA);
      const sy = cy + ry * Math.sin(startA);
      const ex = cx + rx * Math.cos(endA);
      const ey = cy + ry * Math.sin(endA);
      const largeArc = endA - startA > Math.PI ? 1 : 0;
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      const sampleAngles = [startA, endA];
      const firstQ = Math.ceil(startA / (Math.PI / 2));
      const lastQ = Math.floor(endA / (Math.PI / 2));
      for (let q = firstQ; q <= lastQ; q++) {
        const qa = q * (Math.PI / 2);
        if (qa > startA && qa < endA) sampleAngles.push(qa);
      }
      const arcXs = sampleAngles.map((a) => cx + rx * Math.cos(a));
      const arcYs = sampleAngles.map((a) => cy + ry * Math.sin(a));
      const minArcX = Math.min(...arcXs);
      const maxArcX = Math.max(...arcXs);
      const minArcY = Math.min(...arcYs);
      const maxArcY = Math.max(...arcYs);
      const edgeTarget = granular ? `diagram:edge:${idx}` : 'diagram';
      marks.push({
        kind: 'path', d, stroke: arcColor, strokeWidth: 3.5, strokeLinecap: 'round',
        bounds: { x: minArcX - 6, y: minArcY - 6, width: Math.max(12, maxArcX - minArcX + 12), height: Math.max(12, maxArcY - minArcY + 12) },
        targetId: edgeTarget,
      });
      const tx = -rx * Math.sin(endA);
      const ty = ry * Math.cos(endA);
      const len = Math.hypot(tx, ty) || 1;
      const ux = tx / len;
      const uy = ty / len;
      const tipX = ex + ux * 13;
      const tipY = ey + uy * 13;
      marks.push({
        kind: 'polygon',
        points: [
          [Number(tipX.toFixed(1)), Number(tipY.toFixed(1))],
          [Number((ex - uy * 7.5).toFixed(1)), Number((ey + ux * 7.5).toFixed(1))],
          [Number((ex + uy * 7.5).toFixed(1)), Number((ey - ux * 7.5).toFixed(1))],
        ],
        fill: arcColor,
        targetId: edgeTarget,
      });
      if (granular && targets.has(`diagram:packet:${idx}`)) {
        marks.push({
          kind: 'ellipse', x: sx - 7, y: sy - 7, width: 14, height: 14,
          fill: theme.accent, stroke: theme.background, strokeWidth: 2,
          targetId: `diagram:packet:${idx}`, allowOverlapGroup: 'signal-packet',
        });
      }
    }
  }

  if (cycle) {
    const centerLabel = slide.visualData?.subtitle?.trim() || (locale === 'vi-VN' ? 'Chu trình' : 'Cycle');
    const pillW = Math.min(Math.max(150, rx * 0.72), 260);
    const pillH = 60;
    const pillFill = theme.surfaceAlt;
    const centerTarget = granular ? 'diagram:container' : 'diagram';
    marks.push({
      kind: 'rect', x: cx - pillW / 2, y: cy - pillH / 2, width: pillW, height: pillH,
      radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 30,
      fill: pillFill, stroke: theme.border, strokeWidth: 1.5, targetId: centerTarget,
    });
    marks.push(makeText(centerLabel, cx, cy + 8, 22, {
      align: 'middle', weight: 700, fill: theme.ink, maxWidth: pillW - 28, backgroundFill: pillFill, targetId: centerTarget,
    }));
  }

  const cardRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 14;
  items.forEach((item, idx) => {
    const { x: nx, y: ny } = nodePositions[idx]!;
    const fill = tones[idx]!;
    const bodyText = item.body.trim();
    const nodeTarget = granular ? `diagram:node:${item.id}` : 'diagram';
    if (cycle) {
      const txtFill = contrastTextFor(fill);
      marks.push({ kind: 'rect', x: nx - bw / 2, y: ny - bh / 2, width: bw, height: bh, radius: cardRadius, fill, targetId: nodeTarget });
      const label = `${idx + 1}. ${item.title}`;
      const labelRows = Math.min(2, wrapMeasuredText(label, bw - 28, hasBody ? 20 : 22, 700).length);
      if (bodyText) {
        const bodyRows = Math.min(2, wrapMeasuredText(bodyText, bw - 28, 20, 400).length);
        const totalH = labelRows * 25 + 6 + bodyRows * 25;
        const startY = ny - totalH / 2 + 19;
        marks.push(...wrapTextLines(label, nx, startY, bw - 28, 21, 25, 2,
          { align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: nodeTarget }));
        marks.push(...wrapTextLines(bodyText, nx, startY + labelRows * 25 + 4, bw - 28, 20, 25, 2,
          { align: 'middle', weight: 400, fill: txtFill, backgroundFill: fill, targetId: nodeTarget }));
      } else {
        marks.push(...wrapTextLines(label, nx, ny + 8 - (labelRows - 1) * 14, bw - 28, 22, 28, 2,
          { align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: nodeTarget }));
      }
    } else {
      const cardFill = theme.background;
      marks.push({
        kind: 'rect', x: nx - bw / 2, y: ny - bh / 2, width: bw, height: bh, radius: cardRadius,
        fill: cardFill, stroke: fill, strokeWidth: 2.25, targetId: nodeTarget,
      });
      const badgeR = 16;
      const bx = nx - bw / 2 + 24;
      const by = bodyText ? ny - bh / 2 + 30 : ny;
      marks.push({
        kind: 'ellipse', x: bx - badgeR, y: by - badgeR, width: badgeR * 2, height: badgeR * 2,
        fill, targetId: nodeTarget, allowOverlapGroup: 'step-badge',
      });
      marks.push(makeText(String(idx + 1), bx, by + 7, 20, {
        align: 'middle', weight: 700, fill: contrastTextFor(fill), backgroundFill: fill,
        targetId: nodeTarget, allowOverlapGroup: 'step-badge',
      }));
      const textAvail = bw - 62;
      const titleSize = bodyText ? 21 : 21;
      const labelRows = Math.min(2, wrapMeasuredText(item.title, textAvail, titleSize, 700).length);
      if (bodyText) {
        const bodyRows = Math.min(2, wrapMeasuredText(bodyText, textAvail, 20, 400).length);
        const totalH = labelRows * 25 + 4 + bodyRows * 25;
        const startY = ny - totalH / 2 + 19;
        marks.push(...wrapTextLines(item.title, nx - bw / 2 + 50, startY, textAvail, titleSize, 25, 2,
          { weight: 700, fill: theme.ink, backgroundFill: cardFill, targetId: nodeTarget }));
        marks.push(...wrapTextLines(bodyText, nx - bw / 2 + 50, startY + labelRows * 25 + 2, textAvail, 20, 25, 2,
          { weight: 400, fill: theme.muted, backgroundFill: cardFill, targetId: nodeTarget }));
      } else {
        marks.push(...wrapTextLines(item.title, nx - bw / 2 + 50, ny + 7 - (labelRows - 1) * 13, textAvail, 21, 26, 2,
          { weight: 700, fill: theme.ink, backgroundFill: cardFill, targetId: nodeTarget }));
      }
    }
  });
  return marks;
}

function compileHubAndSpoke(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const nodes: Array<{ id: string; label: string; sublabel?: string; icon?: string; role?: string }> =
    slide.visualData?.diagram?.nodes ?? itemsOf(slide, 4, locale).map((item, i) => ({
      id: item.id,
      label: item.title,
      sublabel: item.body.trim() || undefined,
      icon: item.icon,
      role: i === 0 ? 'hub' as const : 'spoke' as const,
    }));
  const hub = nodes.find((n) => n.role === 'hub') ?? nodes[0]!;
  const spokes = nodes.filter((n) => n !== hub).slice(0, 6);
  const targets = slideMotionTargets(slide);
  const granular = hasPrefixedTarget(targets, 'diagram:');
  const marks: Mark[] = [surfaceBox(slot, theme, granular ? 'diagram:container' : 'diagram')];
  const cx = slot.x + slot.width / 2;
  const twoSpokes = spokes.length === 2;
  const spokeW = twoSpokes
    ? Math.min(360, Math.max(220, Math.round(slot.width * 0.28)))
    : Math.min(344, Math.max(230, Math.round(slot.width * 0.22)));
  const preparedSpokes = spokes.map((sp) => {
    const sub = sp.sublabel?.trim();
    const iconPad = sp.icon ? 36 : 0;
    const textW = spokeW - 36 - iconPad;
    const labelRows = Math.min(2, wrapMeasuredText(sp.label, textW, 21, 700).length);
    const subRows = sub ? Math.min(2, wrapMeasuredText(sub, textW, 20, 400).length) : 0;
    const totalH = labelRows * 26 + (subRows ? 4 + subRows * 25 : 0);
    return { sp, sub, iconPad, textW, labelRows, subRows, totalH };
  });
  const spokeH = preparedSpokes.length
    ? Math.max(92, Math.min(132, Math.max(...preparedSpokes.map((p) => p.totalH)) + 44))
    : 88;
  const radialAngles = spokes.map((_, idx) => -Math.PI / 2 + (idx * Math.PI * 2) / Math.max(1, spokes.length));
  const sins = twoSpokes ? [0] : radialAngles.map((a) => Math.sin(a));
  const minSin = Math.min(...sins);
  const maxSin = Math.max(...sins);
  const ySpan = Math.max(1, maxSin - minSin);
  const rx = twoSpokes
    ? Math.max(200, Math.min(slot.width * 0.32, slot.width / 2 - spokeW / 2 - 24))
    : Math.max(180, Math.min(slot.width * 0.35, slot.width / 2 - spokeW / 2 - 24));
  const ry = twoSpokes
    ? 0
    : Math.max(110, Math.min(slot.height * 0.34, (slot.height - spokeH - 56) / ySpan));
  const cy = twoSpokes
    ? slot.y + slot.height / 2
    : slot.y + slot.height / 2 - ry * (minSin + maxSin) / 2;

  const spokeFill = theme.series[1] ?? theme.accent;
  const spokeTxt = contrastTextFor(spokeFill);
  const hubFill = theme.accent;
  const hubTxt = contrastTextFor(hubFill);
  const cardRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 12;
  const hubSub = hub.sublabel?.trim();
  const hubHasIcon = Boolean(hub.icon);
  const hubW = hubSub
    ? Math.min(328, Math.max(220, Math.round(slot.width * 0.22)))
    : Math.min(264, Math.max(210, Math.round(slot.width * 0.21)));
  const hubH = hubSub ? (hubHasIcon ? 172 : 148) : (hubHasIcon ? 148 : 128);
  const edges = slide.visualData?.diagram?.edges ?? [];
  const edgeBadges: Array<{ x: number; y: number; text: string; targetId: string }> = [];
  const packetDots: Array<{ x: number; y: number; targetId: string }> = [];

  preparedSpokes.forEach(({ sp, sub, iconPad, textW, labelRows, totalH }, idx) => {
    const angle = radialAngles[idx]!;
    const sx = twoSpokes ? cx + (idx === 0 ? -rx : rx) : cx + rx * Math.cos(angle);
    const sy = twoSpokes ? cy : cy + ry * Math.sin(angle);
    const tx = sp.icon ? sx - spokeW / 2 + 18 + iconPad : sx;
    const align = sp.icon ? 'start' as const : 'middle' as const;
    const edgeTarget = granular ? `diagram:edge:${hub.id}_${sp.id}` : 'diagram';
    const nodeTarget = granular ? `diagram:node:${sp.id}` : 'diagram';
    const packetTarget = `diagram:packet:${hub.id}_${sp.id}`;
    marks.push({ kind: 'line', x1: cx, y1: cy, x2: sx, y2: sy, stroke: theme.muted, strokeWidth: 3, targetId: edgeTarget });

    const dx = sx - cx;
    const dy = sy - cy;
    const tHub = Math.min(1, 1 / Math.max(1e-6, Math.hypot(dx / (hubW / 2), dy / (hubH / 2))));
    const tSpoke = Math.min(1, 1 / Math.max(1e-6, Math.max(Math.abs(dx) / (spokeW / 2), Math.abs(dy) / (spokeH / 2))));
    const p1x = cx + dx * tHub;
    const p1y = cy + dy * tHub;
    const p2x = sx - dx * tSpoke;
    const p2y = sy - dy * tSpoke;
    if (granular && targets.has(packetTarget)) {
      packetDots.push({ x: p1x, y: p1y, targetId: packetTarget });
    }
    const edge = edges.find((e) => ((e.from === hub.id && e.to === sp.id) || (e.to === hub.id && e.from === sp.id)) && Boolean(e.label?.trim()));
    if (edge?.label?.trim() && Math.hypot(p2x - p1x, p2y - p1y) >= 72) {
      edgeBadges.push({ x: (p1x + p2x) / 2, y: (p1y + p2y) / 2, text: edge.label.trim(), targetId: edgeTarget });
    }

    marks.push({ kind: 'rect', x: sx - spokeW / 2, y: sy - spokeH / 2, width: spokeW, height: spokeH, radius: cardRadius, fill: spokeFill, targetId: nodeTarget });
    if (sub) {
      const startY = sy - totalH / 2 + 19;
      if (sp.icon) {
        marks.push(...iconMarks(sp.icon, sx - spokeW / 2 + 18, sy - 13, 26, { color: spokeTxt, strokeWidth: 2, targetId: nodeTarget, allowOverlapGroup: 'icon' }));
      }
      marks.push(...wrapTextLines(sp.label, tx, startY, textW, 21, 26, 2, { align, weight: 700, fill: spokeTxt, backgroundFill: spokeFill, targetId: nodeTarget }));
      marks.push(...wrapTextLines(sub, tx, startY + labelRows * 26 + 2, textW, 20, 25, 2, { align, weight: 400, fill: spokeTxt, backgroundFill: spokeFill, targetId: nodeTarget }));
    } else {
      if (sp.icon) {
        marks.push(...iconMarks(sp.icon, sx - spokeW / 2 + 18, sy - 13, 26, { color: spokeTxt, strokeWidth: 2, targetId: nodeTarget, allowOverlapGroup: 'icon' }));
      }
      marks.push(...wrapTextLines(sp.label, tx, sy + 7 - (labelRows - 1) * 13, textW, 21, 26, 2, { align, weight: 700, fill: spokeTxt, backgroundFill: spokeFill, targetId: nodeTarget }));
    }
  });
  for (const badge of edgeBadges) {
    const bw = Math.min(180, Math.max(64, Math.ceil(measureText(badge.text, 20, 600).width) + 24));
    const bh = 32;
    const bFill = theme.background;
    marks.push({
      kind: 'rect', x: badge.x - bw / 2, y: badge.y - bh / 2, width: bw, height: bh, radius: cardRadius,
      fill: bFill, stroke: theme.border, strokeWidth: 1.5, targetId: badge.targetId, allowOverlapGroup: 'edge-label',
    });
    marks.push(makeText(badge.text, badge.x, badge.y + 7, 20, {
      align: 'middle', weight: 600, maxWidth: bw - 16, fill: theme.ink, backgroundFill: bFill,
      targetId: badge.targetId, allowOverlapGroup: 'edge-label',
    }));
  }
  const hubTarget = granular ? `diagram:node:${hub.id}` : 'diagram';
  marks.push({ kind: 'ellipse', x: cx - hubW / 2, y: cy - hubH / 2, width: hubW, height: hubH, fill: hubFill, targetId: hubTarget });
  const hubTextW = hubW - 36;
  const hubLabelRows = Math.min(2, wrapMeasuredText(hub.label, hubTextW, 23, 700).length);
  const hubTextCenterY = hub.icon ? cy + 16 : cy;
  if (hubSub) {
    const subRows = Math.min(2, wrapMeasuredText(hubSub, hubTextW - 12, 20, 400).length);
    const totalH = hubLabelRows * 28 + 4 + subRows * 24;
    const startY = hubTextCenterY - totalH / 2 + 22;
    if (hub.icon) {
      marks.push(...iconMarks(hub.icon, cx - 12, startY - 46, 24, { color: hubTxt, strokeWidth: 2, targetId: hubTarget, allowOverlapGroup: 'icon' }));
    }
    marks.push(...wrapTextLines(hub.label, cx, startY, hubTextW, 23, 28, 2, { align: 'middle', weight: 700, fill: hubTxt, backgroundFill: hubFill, targetId: hubTarget }));
    marks.push(...wrapTextLines(hubSub, cx, startY + hubLabelRows * 28 + 2, hubTextW - 12, 20, 24, 2, { align: 'middle', weight: 400, fill: hubTxt, backgroundFill: hubFill, targetId: hubTarget }));
  } else {
    const startY = hubTextCenterY + 8 - (hubLabelRows - 1) * 14;
    if (hub.icon) {
      marks.push(...iconMarks(hub.icon, cx - 12, startY - 46, 24, { color: hubTxt, strokeWidth: 2, targetId: hubTarget, allowOverlapGroup: 'icon' }));
    }
    marks.push(...wrapTextLines(hub.label, cx, startY, hubTextW, 23, 28, 2, { align: 'middle', weight: 700, fill: hubTxt, backgroundFill: hubFill, targetId: hubTarget }));
  }
  for (const pkt of packetDots) {
    marks.push({
      kind: 'ellipse', x: pkt.x - 7, y: pkt.y - 7, width: 14, height: 14,
      fill: theme.accent, stroke: theme.background, strokeWidth: 2,
      targetId: pkt.targetId, allowOverlapGroup: 'signal-packet',
    });
  }
  return marks;
}

function compileArchitecture(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const raw = slide.visualData?.diagram;
  const nodes: NonNullable<VisualData['diagram']>['nodes'] = raw?.nodes?.length
    ? raw.nodes
    : itemsOf(slide, 4, locale).map((i, idx) => ({
        id: `n${idx}`,
        label: i.title,
        sublabel: i.body,
        role: (['api', 'service', 'queue', 'database'] as const)[idx % 4],
      }));
  const edges: NonNullable<NonNullable<VisualData['diagram']>['edges']> =
    raw?.edges ?? nodes.slice(1).map((n, i) => ({ from: nodes[i]!.id, to: n.id }));
  const hasExplicitRoles = nodes.some((n) => n.role || n.icon || n.variant) || edges.some((e) => e.label);
  if (hasExplicitRoles && nodes.length <= 12) {
    return compileFlowchart({ ...slide, visualData: { ...slide.visualData, diagram: { nodes, edges } } }, slot, theme);
  }
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const n = Math.min(nodes.length, 6);
  const cols = Math.min(n, 4);
  const cellW = (slot.width - 80) / cols;
  const pos = new Map<string, { cx: number; cy: number }>();
  nodes.slice(0, n).forEach((node, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = slot.x + 40 + col * cellW + cellW / 2;
    const cy = slot.y + (n <= cols ? slot.height / 2 : row === 0 ? slot.height * 0.32 : slot.height * 0.72);
    pos.set(node.id, { cx, cy });
  });
  for (const edge of edges) {
    const a = pos.get(edge.from);
    const b = pos.get(edge.to);
    if (!a || !b) continue;
    marks.push({ kind: 'line', x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy, stroke: theme.ink, strokeWidth: 3, targetId: 'diagram' });
  }
  nodes.slice(0, n).forEach((node) => {
    const { cx, cy } = pos.get(node.id)!;
    marks.push(...semanticNodeMarks(node, { x: cx - 125, y: cy - 52, width: 250, height: 104, rank: 0 }, theme));
  });
  return marks;
}

function compileOrgChart(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const diagram = slide.visualData?.diagram;
  const nodes = diagram?.nodes ?? [
    { id: 'root', label: vi ? 'Điều hành' : 'Director' },
    { id: 'c1', label: vi ? 'Phương pháp' : 'Methods', parentId: 'root' },
    { id: 'c2', label: vi ? 'Phân tích' : 'Analysis', parentId: 'root' },
    { id: 'c3', label: vi ? 'Rà soát' : 'Review', parentId: 'root' },
  ];
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  if (!nodes.length) return marks;
  const nodeIds = new Set(nodes.map(({ id }) => id));
  const hasParents = nodes.some(({ parentId }) => parentId) || Boolean(diagram?.edges?.length);
  const parents = new Map(nodes.map((node, index) => {
    const parent = hasParents ? (node.parentId ?? diagram?.edges?.find(({ to }) => to === node.id)?.from)
      : (index === 0 ? undefined : nodes[0]!.id);
    return [node.id, parent && nodeIds.has(parent) ? parent : undefined] as const;
  }));
  const tiers = [nodes.filter(({ id }) => !parents.get(id))];
  const placed = new Set(tiers[0]!.map(({ id }) => id));
  for (let level = 0; level < tiers.length && placed.size < nodes.length; level += 1) {
    const next = tiers[level]!.flatMap(({ id }) => nodes.filter((node) => !placed.has(node.id) && parents.get(node.id) === id));
    if (!next.length) break;
    next.forEach(({ id }) => placed.add(id));
    tiers.push(next);
  }
  const unplaced = nodes.filter(({ id }) => !placed.has(id));
  if (unplaced.length) tiers.push(unplaced);
  const nodeHeight = 88;
  const gap = tiers.length > 1 ? Math.min(132, Math.max(28, (slot.height - 64 - tiers.length * nodeHeight) / (tiers.length - 1))) : 0;
  const totalHeight = tiers.length * nodeHeight + (tiers.length - 1) * gap;
  const top = slot.y + Math.max(24, (slot.height - totalHeight) / 2);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 12;
  const boxes = tiers.flatMap((tier, level) => tier.map((node, index) => {
    const cell = (slot.width - 64) / tier.length;
    return { node, level, cx: slot.x + 32 + (index + 0.5) * cell, y: top + level * (nodeHeight + gap), width: Math.min(360, cell - 20) };
  }));
  const byId = new Map(boxes.map((box) => [box.node.id, box]));
  for (const box of boxes) {
    const parent = byId.get(parents.get(box.node.id) ?? '');
    if (!parent || parent.level >= box.level) continue;
    marks.push({ kind: 'line', x1: parent.cx, y1: parent.y + nodeHeight, x2: box.cx, y2: box.y,
      stroke: theme.muted, strokeWidth: 3, targetId: 'diagram' });
  }
  for (const { node, level, cx, y, width } of boxes) {
    const fill = level === 0 ? theme.accent : theme.series[1] ?? theme.accent;
    const size = level === 0 ? 24 : 22;
    const labelWidth = width - 28;
    const lineHeight = 28;
    const labelRows = Math.min(2, wrapMeasuredText(node.label, labelWidth, size, 700).length);
    marks.push({ kind: 'rect', x: cx - width / 2, y, width, height: nodeHeight, radius, fill, targetId: 'diagram' });
    marks.push(...wrapTextLines(node.label, cx, y + nodeHeight / 2 + 8 - (labelRows - 1) * lineHeight / 2,
      labelWidth, size, lineHeight, 2, { align: 'middle', weight: 700, fill: contrastTextFor(fill), backgroundFill: fill, targetId: 'diagram' }));
  }
  return marks;
}

function formatDur(value: number, unit: string): string {
  const rounded = Number.isInteger(value) ? String(value) : value.toFixed(1);
  if (/^phút$/iu.test(unit)) return `${rounded}p`;
  if (/^min/iu.test(unit)) return `${rounded}m`;
  if (!unit) return rounded;
  return /^[a-zA-ZÀ-ỹ]{2,}/u.test(unit) ? `${rounded} ${unit}` : `${rounded}${unit}`;
}

function compileProportionalTimeline(
  segments: readonly (ParsedTimelineSegment & { duration: number })[],
  unit: string,
  tSlot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec,
): Mark[] {
  const vi = locale === 'vi-VN';
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(tSlot, theme, 'diagram')];
  const mainSegs = segments.filter((s) => s.kind !== 'qa' && s.kind !== 'buffer');
  const extraSegs = segments.filter((s) => s.kind === 'qa' || s.kind === 'buffer');
  const mainSum = mainSegs.reduce((s, seg) => s + seg.duration, 0);
  const extraSum = extraSegs.reduce((s, seg) => s + seg.duration, 0);
  const totalSum = mainSum + extraSum;
  if (totalSum <= 0) return marks;

  const summary = extraSum > 0
    ? (vi
        ? `${Number.isInteger(mainSum) ? mainSum : mainSum.toFixed(1)} ${unit} trình bày + ${Number.isInteger(extraSum) ? extraSum : extraSum.toFixed(1)} ${unit} Q&A = ${Number.isInteger(totalSum) ? totalSum : totalSum.toFixed(1)} ${unit}`
        : `${Number.isInteger(mainSum) ? mainSum : mainSum.toFixed(1)} ${unit} main + ${Number.isInteger(extraSum) ? extraSum : extraSum.toFixed(1)} ${unit} Q&A = ${Number.isInteger(totalSum) ? totalSum : totalSum.toFixed(1)} ${unit}`)
    : `${Number.isInteger(mainSum) ? mainSum : mainSum.toFixed(1)} ${unit}`;

  marks.push(makeText(summary, tSlot.x + 32, tSlot.y + 48, 22, {
    weight: 700, tabularNums: true, fill: theme.ink, maxWidth: tSlot.width - 64, backgroundFill: bg, targetId: 'diagram',
  }));

  const qaGap = extraSegs.length > 0 && mainSegs.length > 0 ? 40 : 0;
  const barX = tSlot.x + 36;
  const usableW = Math.max(240, tSlot.width - 72 - qaGap);
  const scale = usableW / totalSum;
  const barH = 52;
  const barY = tSlot.y + Math.round(tSlot.height * 0.44);

  const ordered = [...mainSegs, ...extraSegs];
  const placed: Array<{ seg: ParsedTimelineSegment & { duration: number }; x: number; w: number; cx: number; isExtra: boolean }> = [];
  let cursor = barX;
  let elapsed = 0;
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 8;

  // Axis start tick
  marks.push(makeText('0', barX, barY + barH + 26, 20, {
    align: 'middle', tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
  }));

  const maxDur = Math.max(...mainSegs.map((s) => s.duration));
  const longestIndices = mainSegs.reduce<number[]>((acc, s, i) => (s.duration === maxDur ? [...acc, i] : acc), []);
  const highlightIdx = longestIndices.length === 1 ? longestIndices[0]! : -1;
  const baseToneRatios = [0.95, 0.72, 0.86, 0.62, 0.78];

  mainSegs.forEach((seg, idx) => {
    const rawW = seg.duration * scale;
    const segW = Math.max(12, rawW - (idx < mainSegs.length - 1 ? 3 : 0));
    const toneRatio = baseToneRatios[idx % baseToneRatios.length]!;
    const fill = idx === highlightIdx ? theme.accent : mixHex(theme.ink, theme.background, toneRatio);
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'rect', x: cursor, y: barY, width: segW, height: barH, radius, fill,
      targetId: `timeline-seg:${seg.id}`,
    });
    const durText = formatDur(seg.duration, unit);
    if (segW >= measureText(durText, 20, 700).width + 16) {
      marks.push(makeText(durText, cursor + segW / 2, barY + barH / 2 + 7, 20, {
        align: 'middle', weight: 700, tabularNums: true, fill: txtFill, backgroundFill: fill, targetId: `timeline-seg:${seg.id}`,
      }));
    }
    placed.push({ seg, x: cursor, w: segW, cx: cursor + segW / 2, isExtra: false });
    cursor += rawW;
    elapsed += seg.duration;
    if (rawW >= 44) {
      marks.push(makeText(formatDur(elapsed, unit), cursor, barY + barH + 26, 20, {
        align: 'middle', tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
      }));
    }
  });

  if (extraSegs.length > 0 && mainSegs.length > 0) {
    marks.push(makeText('+', cursor + qaGap / 2, barY + barH / 2 + 8, 24, {
      align: 'middle', weight: 700, fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
    }));
    cursor += qaGap;
  }

  extraSegs.forEach((seg, idx) => {
    const rawW = seg.duration * scale;
    const segW = Math.max(12, rawW - (idx < extraSegs.length - 1 ? 3 : 0));
    const fill = theme.surfaceAlt;
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'rect', x: cursor, y: barY, width: segW, height: barH, radius, fill,
      stroke: theme.accent, strokeWidth: 2, strokeDasharray: '6 4',
      targetId: `timeline-seg:${seg.id}`,
    });
    const durText = `+${formatDur(seg.duration, unit)}`;
    if (segW >= measureText(durText, 20, 700).width + 16) {
      marks.push(makeText(durText, cursor + segW / 2, barY + barH / 2 + 7, 20, {
        align: 'middle', weight: 700, tabularNums: true, fill: txtFill, backgroundFill: fill, targetId: `timeline-seg:${seg.id}`,
      }));
    }
    placed.push({ seg, x: cursor, w: segW, cx: cursor + segW / 2, isExtra: true });
    cursor += rawW;
  });

  // Check if alternating above/below callouts have enough horizontal clearance
  const above = placed.filter((_, idx) => idx % 2 === 0);
  const below = placed.filter((_, idx) => idx % 2 === 1);
  const minNeighborGap = (lane: typeof placed) => {
    let min = Infinity;
    for (let i = 1; i < lane.length; i++) min = Math.min(min, lane[i]!.cx - lane[i - 1]!.cx);
    return min;
  };
  const canAlternate = ordered.length <= 6 && minNeighborGap(above) >= 175 && minNeighborGap(below) >= 175;

  if (canAlternate) {
    const placeLane = (lane: typeof placed, isAbove: boolean) => {
      lane.forEach((entry, laneIdx) => {
        const leftBound = laneIdx === 0 ? tSlot.x + 24 : (lane[laneIdx - 1]!.cx + entry.cx) / 2 + 8;
        const rightBound = laneIdx === lane.length - 1 ? tSlot.x + tSlot.width - 24 : (entry.cx + lane[laneIdx + 1]!.cx) / 2 - 8;
        const boxW = Math.min(270, Math.max(150, rightBound - leftBound));
        const anchorX = Math.max(tSlot.x + 24 + boxW / 2, Math.min(tSlot.x + tSlot.width - 24 - boxW / 2, entry.cx));
        const stemColor = entry.isExtra ? theme.accent : theme.muted;
        const stemStart = isAbove ? barY : barY + barH + 30;
        const stemEnd = isAbove ? barY - 24 : barY + barH + 54;
        marks.push({ kind: 'line', x1: entry.cx, y1: stemStart, x2: entry.cx, y2: stemEnd, stroke: stemColor, strokeWidth: 2, targetId: 'diagram' });
        const titleStr = `${entry.seg.label}`;
        const titleLines = wrapMeasuredText(titleStr, boxW, 20, 700).slice(0, 2);
        const detailLines = entry.seg.detail ? wrapMeasuredText(entry.seg.detail, boxW, 20, 400).slice(0, 2) : [];
        const totalLines = titleLines.length + detailLines.length;
        const startY = isAbove
          ? Math.max(tSlot.y + 84, stemEnd - 12 - (totalLines - 1) * 25)
          : stemEnd + 24;
        const tMarks = wrapTextLines(titleStr, anchorX, startY, boxW, 20, 25, 2, {
          align: 'middle', weight: 700, fill: entry.isExtra ? theme.accentAccessible : theme.ink, backgroundFill: bg, targetId: 'diagram',
        });
        marks.push(...tMarks);
        if (entry.seg.detail) {
          const dY = startY + titleLines.length * 25 + 2;
          marks.push(...wrapTextLines(entry.seg.detail, anchorX, dY, boxW, 20, 24, 2, {
            align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
          }));
        }
      });
    };
    placeLane(above, true);
    placeLane(below, false);
  } else {
    // Fallback multi-column legend grid below the axis guarantees zero collisions for dense/skewed distributions
    const cols = Math.min(3, ordered.length);
    const colW = (tSlot.width - 72 - (cols - 1) * 20) / cols;
    const legendTop = barY + barH + 56;
    ordered.forEach((seg, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const lx = tSlot.x + 36 + c * (colW + 20);
      const ly = legendTop + r * 68;
      const swatch = seg.kind === 'qa' || seg.kind === 'buffer' ? theme.surfaceAlt : (theme.series[idx % theme.series.length] ?? theme.accent);
      marks.push({
        kind: 'rect', x: lx, y: ly + 4, width: 14, height: 14, radius: 3, fill: swatch,
        ...(seg.kind === 'qa' ? { stroke: theme.accent, strokeWidth: 1.5 } : {}),
        targetId: 'diagram',
      });
      marks.push(makeText(`${seg.label} (${formatDur(seg.duration, unit)})`, lx + 24, ly + 18, 20, {
        weight: 700, maxWidth: colW - 28, fill: theme.ink, backgroundFill: bg, targetId: 'diagram',
      }));
      if (seg.detail) {
        marks.push(makeText(seg.detail, lx + 24, ly + 44, 20, {
          maxWidth: colW - 28, fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
        }));
      }
    });
  }

  return marks;
}

function compileTimeline(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const bg = surfaceFill(theme);
  const tl = slide.visualData?.timeline;

  if (tl) {
    const hasSide = Boolean(tl.sidePanel);
    const gap = hasSide ? 28 : 0;
    const tSlot: Rect = hasSide
      ? { x: slot.x, y: slot.y, width: Math.round((slot.width - gap) * 0.63), height: slot.height }
      : slot;
    const marks: Mark[] = [];

    if (tl.mode === 'proportional' && tl.segments.every((s) => typeof s.duration === 'number' && s.duration > 0)) {
      const segs = tl.segments.map((s, idx) => ({
        id: s.id ?? String(idx + 1),
        label: s.label,
        detail: s.detail ?? '',
        duration: s.duration!,
        kind: s.kind ?? 'main',
      }));
      marks.push(...compileProportionalTimeline(segs, tl.unit ?? (vi ? 'phút' : 'min'), tSlot, locale, theme));
    } else {
      marks.push(...compileSequenceTimeline(
        tl.segments.map((s, idx) => ({ id: s.id ?? String(idx + 1), title: s.label, body: s.detail ?? '' })),
        tSlot, locale, theme, true,
      ));
    }

    if (tl.sidePanel) {
      const sSlot: Rect = {
        x: tSlot.x + tSlot.width + gap,
        y: slot.y,
        width: slot.width - tSlot.width - gap,
        height: slot.height,
      };
      marks.push(surfaceBox(sSlot, theme, 'diagram-side'));
      const insetX = theme.surfaceStyle === 'swiss-sharp' ? 0 : Math.min(12, Math.floor(theme.radius * 0.6));
      marks.push({
        kind: 'rect', x: sSlot.x + insetX, y: sSlot.y, width: sSlot.width - insetX * 2, height: 5, radius: 0,
        fill: theme.accent, targetId: 'diagram-side',
      });
      const titleLines = wrapTextLines(tl.sidePanel.title, sSlot.x + 28, sSlot.y + 62, sSlot.width - 56, 28, 36, 2, {
        weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram-side',
      });
      marks.push(...titleLines);
      let by = sSlot.y + 62 + titleLines.length * 36 + 18;
      for (const bullet of tl.sidePanel.bullets) {
        if (by + 30 > sSlot.y + sSlot.height - 20) break;
        marks.push({
          kind: 'rect', x: sSlot.x + 28, y: by - 14, width: 8, height: 8, radius: 4,
          fill: theme.accent, targetId: 'diagram-side',
        });
        const bLines = wrapTextLines(bullet, sSlot.x + 48, by, sSlot.width - 76, 24, 34, 4, {
          fill: theme.ink, backgroundFill: bg, targetId: 'diagram-side',
        });
        marks.push(...bLines);
        by += Math.max(1, bLines.length) * 34 + 16;
      }
    }
    return marks;
  }

  const rawItems = itemsOf(slide, 3, locale).slice(0, 8);
  const parsedItems = rawItems.map((it) => ({ item: it, parsed: parseItemDuration(it.title) }));
  if (slide.layout !== 'sequence' && parsedItems.every((p) => p.parsed.duration !== undefined)) {
    const unit = parsedItems[0]?.parsed.unit ?? (vi ? 'phút' : 'min');
    const segs = parsedItems.map(({ item, parsed }, idx) => ({
      id: item.id ?? String(idx + 1),
      label: parsed.label,
      detail: item.body,
      duration: parsed.duration!,
      kind: parsed.kind,
    }));
    return compileProportionalTimeline(segs, unit, slot, locale, theme);
  }

  return compileSequenceTimeline(rawItems, slot, locale, theme, true);
}

function compileSequenceTimeline(
  items: ReadonlyArray<{ id: string; title: string; body: string }>,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec,
  discloseUnscaled: boolean,
): Mark[] {
  const vi = locale === 'vi-VN';
  const bg = surfaceFill(theme);
  const tones = tonalPalette(theme, items.length);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cy = slot.y + slot.height * 0.48;
  const trackStart = slot.x + 64;
  const trackEnd = slot.x + slot.width - 64;
  marks.push({ kind: 'line', x1: trackStart, y1: cy, x2: trackEnd, y2: cy, stroke: theme.border, strokeWidth: 6, strokeLinecap: 'round', targetId: 'diagram' });
  marks.push({ kind: 'line', x1: trackStart, y1: cy, x2: trackEnd, y2: cy, stroke: theme.accent, strokeWidth: 3, strokeLinecap: 'round', opacity: 0.7, targetId: 'diagram' });
  const stepW = (slot.width - 128) / items.length;
  items.forEach((item, idx) => {
    const cx = trackStart + idx * stepW + stepW / 2;
    const above = idx % 2 === 0;
    const color = tones[idx]!;
    const nodeR = 22;
    const stemLen = 30;
    const stemStart = above ? cy - nodeR : cy + nodeR;
    const stemEnd = above ? cy - nodeR - stemLen : cy + nodeR + stemLen;
    marks.push({ kind: 'line', x1: cx, y1: stemStart, x2: cx, y2: stemEnd, stroke: color, strokeWidth: 2, targetId: 'diagram' });
    marks.push({ kind: 'ellipse', x: cx - nodeR, y: cy - nodeR, width: nodeR * 2, height: nodeR * 2, fill: color, stroke: bg, strokeWidth: 4, allowOverlapGroup: 'timeline', targetId: 'diagram' });
    marks.push(makeText(String(idx + 1), cx, cy + 7, 20, { align: 'middle', weight: 700, fill: contrastTextFor(color), backgroundFill: color, allowOverlapGroup: 'timeline', targetId: 'diagram' }));
    const colAvail = Math.max(140, stepW - 14);
    const titleLines = wrapMeasuredText(item.title, colAvail, 22, 700).slice(0, 2);
    const bodyLines = item.body.trim() ? wrapMeasuredText(item.body, colAvail, 20, 400).slice(0, 3) : [];
    const blockH = titleLines.length * 28 + (bodyLines.length ? 8 + bodyLines.length * 26 : 0);
    const ty = above ? Math.max(slot.y + 42, stemEnd - 12 - blockH + 22) : stemEnd + 28;
    const title = wrapTextLines(item.title, cx, ty, colAvail, 22, 28, 2,
      { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' });
    const bodyY = ty + 32 + Math.max(0, title.length - 1) * 28;
    marks.push(...title, ...wrapTextLines(item.body, cx, bodyY, colAvail, 20, 26, 3,
      { align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
  });
  if (discloseUnscaled) {
    const note = vi ? 'Trình tự các mốc (không theo tỷ lệ thời gian)' : 'Ordered sequence (not to time scale)';
    marks.push(makeText(note, slot.x + 32, slot.y + slot.height - 20, 20, {
      fill: theme.muted, backgroundFill: bg, targetId: 'diagram',
    }));
  }
  return marks;
}

function compileGearsOrPuzzle(slide: Slide, slot: Rect, locale: LocaleTag, isGears: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 4);
  const n = items.length;
  const bg = surfaceFill(theme);
  const tones = tonalPalette(theme, n);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const colW = (slot.width - 80) / n;
  const baseCy = slot.y + Math.min(184, Math.round(slot.height * 0.34));
  const sharp = theme.surfaceStyle === 'swiss-sharp';

  if (isGears) {
    const teeth = 10;
    const outerR = Math.min(78, Math.max(52, Math.floor(colW * 0.24)));
    const rootR = Math.round(outerR * 0.78);
    const staggerY = 18;
    const meshDist = outerR + rootR + 4;
    const pitchX = Math.round(Math.sqrt(Math.max(100, meshDist * meshDist - (staggerY * 2) ** 2)));
    const startX = slot.x + slot.width / 2 - ((n - 1) * pitchX) / 2;
    const labelY = baseCy + outerR + staggerY + 62;

    items.forEach((item, idx) => {
      const gx = startX + idx * pitchX;
      const gy = baseCy + (idx % 2 === 0 ? -staggerY : staggerY);
      const fill = tones[idx]!;
      const phase = idx % 2 === 0 ? 0 : Math.PI / teeth;
      const d = gearPath(gx, gy, outerR, rootR, teeth, phase);
      marks.push({
        kind: 'path', d, fill, stroke: bg, strokeWidth: 2,
        bounds: { x: gx - outerR, y: gy - outerR, width: outerR * 2, height: outerR * 2 },
        targetId: 'diagram', allowOverlapGroup: 'gear',
      });
      const hubR = Math.round(rootR * 0.54);
      marks.push({
        kind: 'ellipse', x: gx - hubR, y: gy - hubR, width: hubR * 2, height: hubR * 2,
        fill: bg, stroke: fill, strokeWidth: 3, targetId: 'diagram', allowOverlapGroup: 'gear',
      });
      marks.push(makeText(String(idx + 1), gx, gy + 8, 22, {
        align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram', allowOverlapGroup: 'gear',
      }));

      const colCx = slot.x + 40 + idx * colW + colW / 2;
      marks.push({
        kind: 'line', x1: gx, y1: gy + outerR + 6, x2: colCx, y2: labelY - 34,
        stroke: theme.border, strokeWidth: 1.5, targetId: 'diagram',
      });
      const title = wrapTextLines(item.title, colCx, labelY, colW - 16, 22, 28, 2,
        { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' });
      marks.push(...title, ...wrapTextLines(item.body, colCx, labelY + 32 + Math.max(0, title.length - 1) * 28, colW - 16, 20, 26, 3,
        { align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
    });
    return marks;
  }

  const seam = 6;
  const pieceW = Math.min(236, Math.max(150, Math.floor((slot.width - 132 - seam * (n - 1)) / n)));
  const pieceH = Math.min(144, Math.round(pieceW * 0.64));
  const tab = Math.min(26, Math.round(pieceH * 0.17));
  const stripW = n * pieceW + (n - 1) * seam;
  const startX = slot.x + (slot.width - stripW) / 2;
  const py = baseCy - pieceH / 2;
  const labelY = py + pieceH + 54;

  items.forEach((item, idx) => {
    const px = startX + idx * (pieceW + seam);
    const fill = tones[idx]!;
    const leftSocket = idx > 0;
    const rightTab = idx < n - 1;
    const d = puzzlePiecePath(px, py, pieceW, pieceH, leftSocket, rightTab, sharp ? 0 : 14);
    marks.push({
      kind: 'path', d, fill, stroke: bg, strokeWidth: 2,
      bounds: { x: px, y: py, width: pieceW + (rightTab ? tab * 1.3 : 0), height: pieceH },
      targetId: 'diagram', allowOverlapGroup: 'puzzle',
    });
    const centerShift = leftSocket && !rightTab ? tab * 0.35 : leftSocket ? tab * 0.25 : 0;
    const pcx = px + pieceW / 2 + centerShift;
    marks.push(makeText(String(idx + 1), pcx, py + pieceH / 2 + 10, 28, {
      align: 'middle', weight: 700, fill: contrastTextFor(fill), backgroundFill: fill, targetId: 'diagram', allowOverlapGroup: 'puzzle',
    }));

    const colCx = slot.x + 40 + idx * colW + colW / 2;
    marks.push({
      kind: 'line', x1: pcx, y1: py + pieceH + 6, x2: colCx, y2: labelY - 34,
      stroke: theme.border, strokeWidth: 1.5, targetId: 'diagram',
    });
    const title = wrapTextLines(item.title, colCx, labelY, colW - 16, 22, 28, 2,
      { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' });
    marks.push(...title, ...wrapTextLines(item.body, colCx, labelY + 32 + Math.max(0, title.length - 1) * 28, colW - 16, 20, 26, 3,
      { align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileColumnsDiagram(slide: Slide, slot: Rect, locale: LocaleTag, variant: 'stack' | 'journey' | 'connection' | 'sequence', theme: SlideThemeSpec): Mark[] {
  const priority = variant === 'stack' && slide.layout === 'priority-focus';
  const { min, max } = stackItemRange(variant === 'stack' ? slide.layout : undefined);
  const items = (min > 0 ? slide.items ?? [] : itemsOf(slide, 3, locale)).slice(0, max);
  const marks: Mark[] = [];
  if (items.length === 0) return marks;
  if (variant === 'stack' && slide.layout === 'visual-before-after' && items.length >= 2) {
    const pair = items.slice(0, 2);
    const vi = locale === 'vi-VN';
    const arrowGap = 96;
    const w = (slot.width - arrowGap) / 2;
    const h = Math.min(520, slot.height - 24);
    const py = slot.y + Math.max(0, Math.round((slot.height - h) * 0.35));
    const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
    const beforeLinesCount = slide.visualData?.visualComparison?.beforeLines ?? 8;
    const afterHeadline = slide.visualData?.visualComparison?.afterHeadline ?? (vi ? 'Một thông điệp trọng tâm' : 'One Focused Message');
    const afterIcon = slide.visualData?.visualComparison?.afterIcon ?? pair[1]?.icon ?? 'sparkles';
    pair.forEach((item, idx) => {
      const isAfter = idx === 1;
      const x = slot.x + idx * (w + arrowGap);
      const cardFill = isAfter ? theme.background : theme.surface;
      const cardStroke = isAfter ? theme.accent : theme.border;
      marks.push({
        kind: 'rect', x, y: py, width: w, height: h, radius, fill: cardFill, stroke: cardStroke,
        strokeWidth: isAfter ? 3 : 1.5, targetId: 'diagram',
      });
      // Miniature 16:9 slide frame sized so caption & body fit cleanly inside the outer card
      const maxMiniW = w - 72;
      const maxMiniH = Math.max(180, h - 188);
      const miniH = Math.min(Math.round(maxMiniW * 9 / 16), maxMiniH);
      const miniW = Math.round(miniH * 16 / 9);
      const miniX = x + Math.round((w - miniW) / 2);
      const miniY = py + 28;
      const miniBg = isAfter ? theme.background : theme.surfaceAlt;
      marks.push({
        kind: 'rect', x: miniX, y: miniY, width: miniW, height: miniH,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12,
        fill: miniBg, stroke: isAfter ? theme.accent : theme.border, strokeWidth: isAfter ? 2 : 1.25,
        targetId: 'diagram',
      });
      if (!isAfter) {
        // Cluttered wall-of-text miniature mockup
        marks.push({ kind: 'rect', x: miniX + 24, y: miniY + 24, width: miniW * 0.56, height: 14, radius: 4, fill: theme.ink, opacity: 0.72, targetId: 'diagram' });
        marks.push({ kind: 'rect', x: miniX + 24, y: miniY + 46, width: miniW * 0.42, height: 8, radius: 3, fill: theme.muted, opacity: 0.6, targetId: 'diagram' });
        const lineRows = Math.min(10, Math.max(4, beforeLinesCount));
        const usableH = miniH - 90;
        const stepY = usableH / lineRows;
        for (let r = 0; r < lineRows; r++) {
          const lw = miniW - 48 - ((r % 3) * 44);
          marks.push({
            kind: 'rect',
            x: miniX + 24,
            y: miniY + 72 + r * stepY,
            width: Math.max(80, lw),
            height: Math.max(6, Math.min(11, stepY * 0.48)),
            radius: 3,
            fill: theme.muted,
            opacity: r % 2 === 0 ? 0.58 : 0.42,
            targetId: 'diagram',
          });
        }
      } else {
        // Serene, focused single-idea miniature mockup
        const haloR = 46;
        const cx = miniX + miniW / 2;
        const cy = miniY + miniH * 0.42;
        marks.push({
          kind: 'ellipse', x: cx - haloR, y: cy - haloR, width: haloR * 2, height: haloR * 2,
          fill: theme.accentSoft, stroke: theme.accent, strokeWidth: 2, targetId: 'diagram', allowOverlapGroup: 'icon',
        });
        marks.push(...iconMarks(afterIcon, cx - 22, cy - 22, 44, {
          color: theme.accent, strokeWidth: 2.25, targetId: 'diagram', allowOverlapGroup: 'icon',
        }));
        marks.push(makeText(afterHeadline, cx, miniY + miniH - 42, 24, {
          align: 'middle', weight: 700, fill: theme.ink, maxWidth: miniW - 48, backgroundFill: miniBg, targetId: 'diagram', textRole: 'chart',
        }));
      }
      const badgeLabel = item.badge?.trim() || (isAfter ? (vi ? 'SAU' : 'AFTER') : (vi ? 'TRƯỚC' : 'BEFORE'));
      const captionY = miniY + miniH + 46;
      marks.push(...wrapTextLines(`${badgeLabel}: ${item.title}`, x + 36, captionY, w - 72, 30, 40, 2, {
        weight: 700, fill: isAfter ? theme.accentAccessible : theme.ink, backgroundFill: cardFill, targetId: 'diagram', textRole: 'body',
      }));
      if (item.body.trim()) {
        marks.push(...wrapTextLines(item.body, x + 36, captionY + 56, w - 72, 26, 36, 2, {
          fill: isAfter ? theme.ink : theme.muted, backgroundFill: cardFill, targetId: 'diagram', textRole: 'chart',
        }));
      }
    });
    const ax1 = slot.x + w + 18;
    const ax2 = slot.x + w + arrowGap - 22;
    const ay = py + h * 0.42;
    marks.push({ kind: 'line', x1: ax1, y1: ay, x2: ax2 - 12, y2: ay, stroke: theme.accent, strokeWidth: 4, targetId: 'diagram' });
    marks.push({ kind: 'polygon', points: [[ax2, ay], [ax2 - 18, ay - 11], [ax2 - 18, ay + 11]], fill: theme.accent, targetId: 'diagram' });
    return marks;
  }
  if (priority && items.length >= 2) {
    const vi = locale === 'vi-VN';
    const focusIdx = Math.max(0, items.findIndex((i) => i.state === 'active'));
    const focusItem = items[focusIdx] ?? items[0]!;
    const rest = items.filter((_, i) => i !== focusIdx);
    const gap = 36;
    const leftW = Math.round((slot.width - gap) * 0.52);
    const rightW = slot.width - gap - leftW;
    const rightX = slot.x + leftW + gap;
    const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
    const focusFill = theme.background;
    const cardAccent = focusItem.accentColor ?? theme.accent;
    const focusMarks: Mark[] = [];
    const focusBadge = focusItem.badge?.trim() || (vi ? 'TRỌNG TÂM DUY NHẤT' : 'PRIMARY FOCUS');
    focusMarks.push(makeText(focusBadge, slot.x + 32, 34, 24, {
      weight: 700, fill: theme.ink, maxWidth: leftW - (focusItem.icon ? 124 : 64),
      backgroundFill: focusFill, targetId: 'diagram',
    }));
    const focusTitleLines = wrapTextLines(focusItem.title, slot.x + 32, 124, leftW - 64, 56, 66, 3, {
      weight: 700, fill: theme.ink, backgroundFill: focusFill, targetId: 'diagram', textRole: 'body',
    });
    focusMarks.push(...focusTitleLines, ...wrapTextLines(focusItem.body, slot.x + 32, 178 + 66 * Math.max(0, focusTitleLines.length - 1), leftW - 64, 32, 44, 5, {
      fill: theme.ink, backgroundFill: focusFill, targetId: 'diagram', textRole: 'body',
    }));
    const rightMarks: Mark[] = [makeText(vi ? 'Tạm gác lại' : 'Set aside for now', rightX, 34, 24, {
      weight: 700, fill: theme.muted, backgroundFill: focusFill, targetId: 'diagram',
    })];
    let rowY = 64;
    const icons: Array<{ id: string; y: number }> = [];
    for (const item of rest) {
      const inset = item.icon ? 48 : 0;
      const title = wrapTextLines(item.title, rightX + inset, rowY + 42, rightW - inset, 30, 38, 2, {
        weight: 600, fill: theme.ink, backgroundFill: focusFill, targetId: 'diagram', textRole: 'body',
      });
      const body = wrapTextLines(item.body, rightX + inset, rowY + 76 + 38 * Math.max(0, title.length - 1), rightW - inset, 24, 32, 3, {
        fill: theme.muted, backgroundFill: focusFill, targetId: 'diagram',
      });
      rightMarks.push({ kind: 'line', x1: rightX, y1: rowY, x2: rightX + rightW, y2: rowY, stroke: theme.border, strokeWidth: 1, targetId: 'diagram' }, ...title, ...body);
      if (item.icon) icons.push({ id: item.icon, y: rowY + 18 });
      rowY += Math.max(88, 62 + 38 * Math.max(0, title.length - 1) + 32 * body.length + 14);
    }
    const focusHeight = Math.max(170, ...focusMarks.map((mark) => mark.kind === 'text' ? mark.bounds.y + mark.bounds.height + 18 : 0));
    const top = slot.y + Math.max(0, Math.round((slot.height - Math.max(focusHeight, rowY)) * 0.36));
    marks.push({ kind: 'rect', x: slot.x, y: top + 8, width: 5, height: focusHeight - 8, radius: Math.min(radius, 2), fill: cardAccent, targetId: 'diagram' });
    if (focusItem.icon) {
      marks.push(...iconMarks(focusItem.icon, slot.x + leftW - 64, top + 5, 44, {
        color: cardAccent, strokeWidth: 2.25, targetId: 'diagram', allowOverlapGroup: 'icon',
      }));
    }
    for (const { id, y } of icons) {
      marks.push(...iconMarks(id, rightX, top + y, 26, {
        color: theme.muted, strokeWidth: 1.85, targetId: 'diagram', allowOverlapGroup: 'icon',
      }));
    }
    for (const mark of [...focusMarks, ...rightMarks]) {
      if (mark.kind === 'line') marks.push({ ...mark, y1: mark.y1 + top, y2: mark.y2 + top });
      if (mark.kind === 'text') marks.push({ ...mark, y: mark.y + top, bounds: { ...mark.bounds, y: mark.bounds.y + top } });
    }
    return marks;
  }
  if (variant === 'stack' && slide.layout === 'before-after' && items.length >= 2) {
    const pair = items.slice(0, 2);
    const arrowGap = 96;
    const w = (slot.width - arrowGap) / 2;
    const titleRows = Math.min(2, Math.max(1, ...pair.map(({ title }) => wrapMeasuredText(title, w - 72, 34, 700).length)));
    const bodyRows = Math.min(4, Math.max(1, ...pair.map(({ body }) => wrapMeasuredText(body, w - 72, 32, 400).length)));
    const bodyBaseline = 174 + (titleRows - 1) * 44;
    const h = bodyBaseline + (bodyRows - 1) * 42 + 40;
    const py = slot.y + Math.max(0, Math.round((slot.height - h) * 0.4));
    const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
    const insetX = Math.min(12, Math.floor(radius * 0.6));
    pair.forEach((item, idx) => {
      const isAfter = idx === 1;
      const x = slot.x + idx * (w + arrowGap);
      const fill = isAfter ? theme.background : theme.surfaceAlt;
      const stroke = isAfter ? theme.accent : theme.border;
      marks.push({
        kind: 'rect', x, y: py, width: w, height: h, radius, fill, stroke,
        strokeWidth: isAfter ? 3 : 1.5, targetId: 'diagram',
      });
      marks.push({
        kind: 'rect', x: x + insetX, y: py, width: Math.max(24, w - insetX * 2), height: isAfter ? 6 : 3, radius: 0,
        fill: item.accentColor ?? (isAfter ? theme.accent : theme.muted), targetId: 'diagram',
      });
      const badgeLabel = item.badge?.trim() || (isAfter ? (locale === 'vi-VN' ? 'SAU' : 'AFTER') : (locale === 'vi-VN' ? 'TRƯỚC' : 'BEFORE'));
      const badgeFill = isAfter ? theme.accent : theme.surfaceAlt;
      const badgeInk = contrastTextFor(badgeFill);
      const pillW = Math.min(w - (item.icon ? 132 : 72), Math.max(120, Math.ceil(measureText(badgeLabel, 20, 700, 'sans').width) + 32));
      marks.push({
        kind: 'rect', x: x + 36, y: py + 36, width: pillW, height: 36,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18,
        fill: badgeFill, stroke: isAfter ? undefined : theme.border, strokeWidth: 1, targetId: 'diagram',
      });
      marks.push(makeText(badgeLabel, x + 36 + pillW / 2, py + 61, 20, {
        align: 'middle', weight: 700, maxWidth: pillW - 16, fill: badgeInk, backgroundFill: badgeFill, targetId: 'diagram',
      }));
      if (item.icon) {
        const iconBoxFill = isAfter ? theme.accentSoft : theme.background;
        marks.push({
          kind: 'rect', x: x + w - 88, y: py + 32, width: 52, height: 52,
          radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12,
          fill: iconBoxFill, stroke: isAfter ? theme.accent : theme.border, strokeWidth: 1.5,
          targetId: 'diagram', allowOverlapGroup: 'icon',
        });
        marks.push(...iconMarks(item.icon, x + w - 76, py + 44, 28, {
          color: isAfter ? theme.accent : theme.muted,
          strokeWidth: 2,
          targetId: 'diagram',
          allowOverlapGroup: 'icon',
        }));
      }
      marks.push(...wrapTextLines(item.title, x + 36, py + 122, w - 72, 34, 44, 2, {
        weight: 700, fill: theme.ink, backgroundFill: fill, targetId: 'diagram', textRole: 'body',
      }));
      if (item.body.trim()) {
        marks.push(...wrapTextLines(item.body, x + 36, py + bodyBaseline, w - 72, 32, 42, 4, {
          fill: isAfter ? theme.ink : theme.muted, backgroundFill: fill, targetId: 'diagram', textRole: 'body',
        }));
      }
    });
    const ax1 = slot.x + w + 18;
    const ax2 = slot.x + w + arrowGap - 22;
    const ay = py + h / 2;
    marks.push({ kind: 'line', x1: ax1, y1: ay, x2: ax2 - 12, y2: ay, stroke: theme.accent, strokeWidth: 4, targetId: 'diagram' });
    marks.push({ kind: 'polygon', points: [[ax2, ay], [ax2 - 18, ay - 11], [ax2 - 18, ay + 11]], fill: theme.accent, targetId: 'diagram' });
    return marks;
  }
  if (variant === 'connection') {
    const tones = tonalPalette(theme, items.length);
    const leftW = slot.width * 0.42;
    const rowH = Math.min(112, (slot.height - 32) / items.length);
    const totalLeftH = items.length * rowH - 16;
    const startY = slot.y + Math.max(0, Math.round((slot.height - totalLeftH) / 2));
    const tx = slot.x + slot.width * 0.65;
    const ty = slot.y + slot.height / 2;
    const targetH = 180;
    const portSpan = Math.min(112, targetH - 56);
    items.forEach((item, idx) => {
      const y = startY + idx * rowH;
      const sy = y + (rowH - 16) / 2;
      const sx = slot.x + leftW;
      const portY = items.length === 1 ? ty : ty - portSpan / 2 + (idx / (items.length - 1)) * portSpan;
      const endX = tx - 12;
      const midX = (sx + endX) / 2;
      const fill = tones[idx]!;
      const txtFill = contrastTextFor(fill);
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${midX.toFixed(1)} ${sy.toFixed(1)} ${midX.toFixed(1)} ${portY.toFixed(1)} ${endX.toFixed(1)} ${portY.toFixed(1)}`;
      marks.push({
        kind: 'path', d, stroke: theme.muted, strokeWidth: 2.5, strokeLinecap: 'round',
        bounds: { x: sx, y: Math.min(sy, portY), width: Math.max(1, endX - sx), height: Math.max(1, Math.abs(portY - sy)) },
        targetId: 'diagram',
      });
      marks.push({
        kind: 'polygon',
        points: [[tx - 1, portY], [tx - 13, portY - 6], [tx - 13, portY + 6]],
        fill: theme.muted, targetId: 'diagram',
      });
      marks.push({ kind: 'rect', x: slot.x, y, width: leftW, height: rowH - 16, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12, fill, targetId: 'diagram' });
      const lineCount = Math.min(2, wrapMeasuredText(item.title, leftW - 48, 24, 700).length);
      marks.push(...wrapTextLines(item.title, slot.x + 24, sy + 8 - (lineCount - 1) * 15, leftW - 48, 24, 30, 2,
        { weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
    });
    const targetFill = theme.accent;
    const targetTxt = contrastTextFor(targetFill);
    marks.push({ kind: 'rect', x: tx, y: ty - targetH / 2, width: slot.width * 0.34, height: targetH, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18, fill: targetFill, targetId: 'diagram' });
    const targetLabel = slide.title || (locale === 'vi-VN' ? 'Mục tiêu thống nhất' : 'Unified Target');
    const targetRows = Math.min(3, wrapMeasuredText(targetLabel, slot.width * 0.3, 26, 700).length);
    marks.push(...wrapTextLines(targetLabel, tx + slot.width * 0.17, ty + 8 - (targetRows - 1) * 17, slot.width * 0.3, 26, 34, 3,
      { align: 'middle', weight: 700, fill: targetTxt, backgroundFill: targetFill, targetId: 'diagram' }));
    return marks;
  }
  if (variant === 'stack' && slide.layout === 'compare-clean') {
    const list = items.slice(0, 2);
    const gap = 36;
    const w = (slot.width - gap * Math.max(0, list.length - 1)) / Math.max(1, list.length);
    const cardLayouts = list.map((item) => {
      const badge = item.badge?.trim() ?? '';
      const titleText = item.title.trim();
      const showTitle = Boolean(titleText) && titleText.toLowerCase() !== badge.toLowerCase();
      const titleLines = showTitle ? wrapMeasuredText(titleText, w - 72, 34, 700).slice(0, 2) : [];
      const bodyLines = item.body.trim() ? wrapMeasuredText(item.body, w - 72, 30, 400).slice(0, 5) : [];
      const topOffset = badge ? 124 : 56;
      const afterTitle = titleLines.length ? topOffset + (titleLines.length - 1) * 44 + 52 : topOffset;
      const bottomOffset = bodyLines.length ? afterTitle + (bodyLines.length - 1) * 44 + 16 : afterTitle;
      return { item, badge, showTitle, titleLines, bodyLines, topOffset, bottomOffset };
    });
    const maxBottom = Math.max(180, ...cardLayouts.map((c) => c.bottomOffset));
    const boxH = Math.min(slot.height - 24, Math.max(220, maxBottom + 44));
    const boxY = slot.y + Math.max(0, Math.round((slot.height - boxH) * 0.35));
    const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
    const insetX = Math.min(12, Math.floor(radius * 0.6));
    cardLayouts.forEach(({ item, badge, showTitle, topOffset }, idx) => {
      const x = slot.x + idx * (w + gap);
      const fill = theme.surface;
      const barColor = item.accentColor ?? (idx === 0 ? theme.accent : theme.series[idx % theme.series.length]!);
      marks.push(cardBox({ x, y: boxY, width: w, height: boxH }, theme, 'diagram', fill));
      marks.push({
        kind: 'rect',
        x: x + insetX,
        y: boxY,
        width: Math.max(24, w - insetX * 2),
        height: 5,
        radius: 0,
        fill: barColor,
        targetId: 'diagram',
      });
      let contentY = boxY + topOffset;
      if (badge) {
        const badgeW = Math.min(w - 72, Math.max(56, Math.ceil(measureText(badge, 20, 700).width) + 32));
        marks.push({
          kind: 'rect',
          x: x + 36,
          y: boxY + 34,
          width: badgeW,
          height: 38,
          radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 19,
          fill: theme.surfaceAlt,
          stroke: barColor,
          strokeWidth: 1.5,
          targetId: 'diagram',
        });
        marks.push(makeText(badge, x + 36 + badgeW / 2, boxY + 60, 20, {
          align: 'middle',
          weight: 700,
          fill: theme.ink,
          maxWidth: badgeW - 16,
          backgroundFill: theme.surfaceAlt,
          targetId: 'diagram',
          textRole: 'chart',
        }));
      }
      if (item.icon) {
        marks.push(...iconMarks(item.icon, x + w - 82, boxY + 32, 34, {
          color: barColor,
          strokeWidth: 2,
          targetId: 'diagram',
          allowOverlapGroup: 'icon',
        }));
      }
      if (showTitle) {
        const titleLines = wrapTextLines(item.title.trim(), x + 36, contentY, w - 72, 34, 44, 2, {
          weight: 700, fill: theme.ink, backgroundFill: fill, targetId: 'diagram', textRole: 'body',
        });
        marks.push(...titleLines);
        const lastTitle = titleLines.at(-1);
        contentY = (lastTitle && lastTitle.kind === 'text' ? lastTitle.y : contentY) + 52;
      }
      if (item.body.trim()) {
        marks.push(...wrapTextLines(item.body, x + 36, contentY, w - 72, 30, 44, 5, {
          fill: theme.ink, backgroundFill: fill, targetId: 'diagram', textRole: 'body',
        }));
      }
    });
    return marks;
  }
  const gap = 24;
  const compareNeutral = variant === 'stack' && slide.layout === 'compare-neutral';
  const list = compareNeutral ? items.slice(0, 2) : items;
  const w = (slot.width - gap * (list.length - 1)) / list.length;
  const baseBg = surfaceFill(theme);
  const accessories = compareNeutral && list.some(({ badge, icon }) => badge?.trim() || icon);
  const neutralPad = 36;
  const neutralTitleBaseline = accessories ? 124 : 68;
  const neutralTitleRows = compareNeutral ? Math.min(2, Math.max(1, ...list.map(({ title }) => wrapMeasuredText(title, w - neutralPad * 2, 34, 700).length))) : 1;
  const neutralBodyBaseline = neutralTitleBaseline + (neutralTitleRows - 1) * 44 + 60;
  const maxNeutralBodyLines = compareNeutral ? Math.min(6, Math.max(4, Math.floor((slot.height - neutralBodyBaseline - 48) / 46) + 1)) : 4;
  const neutralBodyRows = compareNeutral ? Math.min(maxNeutralBodyLines, Math.max(1, ...list.map(({ body }) => wrapMeasuredText(body, w - neutralPad * 2, 35, 400).length))) : 1;
  const boxH = compareNeutral ? Math.min(slot.height, neutralBodyBaseline + (neutralBodyRows - 1) * 46 + 48) : slot.height;
  const boxY = compareNeutral ? slot.y + Math.max(0, Math.round((slot.height - boxH) * 0.35)) : slot.y;
  const neutralRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  const neutralInsetX = Math.min(12, Math.floor(neutralRadius * 0.6));
  list.forEach((item, idx) => {
    const x = slot.x + idx * (w + gap);
    const highlight = variant === 'stack' && !compareNeutral && idx === 1;
    const fill = highlight ? theme.accent : baseBg;
    const txt = highlight ? contrastTextFor(theme.accent) : theme.ink;
    const subTxt = highlight ? txt : theme.muted;
    marks.push(cardBox({ x, y: boxY, width: w, height: boxH }, theme, 'diagram', highlight ? theme.accent : compareNeutral ? theme.surface : undefined));
    if (compareNeutral) {
      marks.push({
        kind: 'line',
        x1: x + neutralInsetX,
        y1: boxY + 2,
        x2: x + w - neutralInsetX,
        y2: boxY + 2,
        stroke: theme.muted,
        strokeWidth: 4,
        targetId: 'diagram',
      });
    }
    if (compareNeutral && item.badge?.trim()) {
      const badgeLabel = item.badge.trim();
      const badgeFill = theme.surfaceAlt;
      const badgeInk = contrastTextFor(badgeFill);
      const badgeW = Math.min(w - neutralPad * 2 - (item.icon ? 64 : 0), Math.max(52, Math.ceil(measureText(badgeLabel, 24, 700, 'sans').width) + 28));
      marks.push({
        kind: 'rect', x: x + neutralPad, y: boxY + 34, width: badgeW, height: 42,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10,
        fill: badgeFill, stroke: theme.border, strokeWidth: 1.25, targetId: 'diagram',
      });
      marks.push(makeText(badgeLabel, x + neutralPad + badgeW / 2, boxY + 63, 24, {
        align: 'middle', weight: 700, maxWidth: badgeW - 14, fill: badgeInk, backgroundFill: badgeFill, targetId: 'diagram',
      }));
    } else if (variant === 'sequence') {
      marks.push({ kind: 'rect', x: x + 24, y: boxY + 24, width: 52, height: 42, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill: theme.accent, targetId: 'diagram' });
      marks.push(makeText(String(idx + 1), x + 50, boxY + 53, 24, { align: 'middle', weight: 700, fill: theme.onAccent, backgroundFill: theme.accent, targetId: 'diagram' }));
    }
    if (item.icon) {
      const iconX = compareNeutral && item.badge ? x + w - 76 : x + (compareNeutral ? neutralPad : 24);
      marks.push(...iconMarks(item.icon, iconX, boxY + 30, 30, {
        color: highlight ? txt : theme.accent,
        strokeWidth: 2,
        targetId: 'diagram',
        allowOverlapGroup: 'icon',
      }));
    }
    const topOffset = compareNeutral ? neutralTitleBaseline : variant === 'sequence' || item.icon ? 104 : 56;
    const titleSize = compareNeutral ? 34 : 28;
    const titleLines = wrapTextLines(item.title, x + (compareNeutral ? neutralPad : 24), boxY + topOffset, w - (compareNeutral ? neutralPad * 2 : 48), titleSize, compareNeutral ? 44 : 42, 2, {
      weight: 700, fill: txt, backgroundFill: compareNeutral ? theme.surface : fill, targetId: 'diagram', textRole: 'body',
    });
    marks.push(...titleLines);
    const lastTitle = titleLines.at(-1);
    const bodyY = compareNeutral ? boxY + neutralBodyBaseline : (lastTitle && lastTitle.kind === 'text' ? lastTitle.y : boxY + topOffset) + 52;
    const bodySize = compareNeutral ? 35 : 24;
    const bodyLineH = compareNeutral ? 46 : 34;
    const defaultMaxLines = Math.max(4, Math.floor((boxY + boxH - bodyY - 24) / bodyLineH) + 1);
    const bodyMaxLines = compareNeutral ? maxNeutralBodyLines : defaultMaxLines;
    marks.push(...wrapTextLines(item.body, x + (compareNeutral ? neutralPad : 24), bodyY, w - (compareNeutral ? neutralPad * 2 : 48), bodySize, bodyLineH, bodyMaxLines, {
      fill: compareNeutral ? theme.ink : subTxt, backgroundFill: compareNeutral ? theme.surface : fill, targetId: 'diagram', textRole: bodySize >= 28 ? 'body' : 'chart',
    }));
  });
  return marks;
}

export function compileDiagramTemplate(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec = resolveSlideTheme(),
): Mark[] | undefined {
  switch (slide.template?.id) {
    case 'vennDiagram':
      return compileVenn(slide, slot, locale, theme);
    case 'swot_diagram':
      return compileSwot(slide, slot, locale, theme);
    case 'pyramid':
      return compilePyramidOrFunnel(slide, slot, locale, false, false, theme);
    case 'funnel':
      return compilePyramidOrFunnel(slide, slot, locale, true, false, theme);
    case 'horizontal-funnel':
      return compilePyramidOrFunnel(slide, slot, locale, true, true, theme);
    case 'target':
      return compileTarget(slide, slot, locale, theme);
    case 'step_chevrons':
      return compileChevrons(slide, slot, locale, theme);
    case 'step_circular':
      return compileCircularOrCycle(slide, slot, locale, false, theme);
    case 'cycle_diagram':
      return compileCircularOrCycle(slide, slot, locale, true, theme);
    case 'hub_and_spoke':
      return compileHubAndSpoke(slide, slot, locale, theme);
    case 'flow_chart':
      return compileFlowchart(slide, slot, theme);
    case 'architecture':
      return compileArchitecture(slide, slot, locale, theme);
    case 'orgchart':
      return compileOrgChart(slide, slot, locale, theme);
    case 'timeline':
      return compileTimeline(slide, slot, locale, theme);
    case 'gears':
      return compileGearsOrPuzzle(slide, slot, locale, true, theme);
    case 'puzzle':
      return compileGearsOrPuzzle(slide, slot, locale, false, theme);
    case 'stackDiagram':
      return compileColumnsDiagram(slide, slot, locale, 'stack', theme);
    case 'journey':
      return compileColumnsDiagram(slide, slot, locale, 'journey', theme);
    case 'connection_diagram':
      return compileColumnsDiagram(slide, slot, locale, 'connection', theme);
    case 'sequence':
      return compileColumnsDiagram(slide, slot, locale, 'sequence', theme);
    default:
      return undefined;
  }
}
