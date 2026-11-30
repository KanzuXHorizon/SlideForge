import type { LocaleTag, Slide, VisualData } from '@slideforge/contracts';
import { stackItemRange } from '@slideforge/contracts';
import { wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { compileFlowchart, semanticNodeMarks } from './flowchart.js';
import { iconMarks } from './icons.js';
import { compileVenn } from './venn.js';
import {
  contrastTextFor,
  makeText,
  resolveSlideTheme,
  surfaceBox,
  surfaceFill,
  wrapTextLines,
  type SlideThemeSpec,
} from './shared.js';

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

function compilePyramidOrFunnel(slide: Slide, slot: Rect, locale: LocaleTag, funnel: boolean, horizontal: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  if (horizontal) {
    const stepW = (slot.width - 64) / items.length;
    const maxH = slot.height - 96;
    items.forEach((item, idx) => {
      const h1 = maxH * (1 - idx * 0.14);
      const h2 = maxH * (1 - (idx + 1) * 0.14);
      const x = slot.x + 32 + idx * stepW;
      const cy = slot.y + slot.height / 2;
      const fill = theme.series[idx % theme.series.length]!;
      const txtFill = contrastTextFor(fill);
      marks.push({
        kind: 'polygon',
        points: [[x, cy - h1 / 2], [x + stepW - 8, cy - h2 / 2], [x + stepW - 8, cy + h2 / 2], [x, cy + h1 / 2]],
        fill, targetId: 'diagram',
      });
      marks.push(makeText(item.title, x + (stepW - 8) / 2, cy + 8, 22, { align: 'middle', weight: 700, fill: txtFill, maxWidth: stepW - 24, backgroundFill: fill, targetId: 'diagram' }));
    });
    return marks;
  }
  const n = items.length;
  const rowH = (slot.height - 64) / n;
  const maxW = slot.width * 0.56;
  const cx = slot.x + slot.width * 0.36;
  items.forEach((item, idx) => {
    const t0 = funnel ? 1 - idx / (n + 1) : (idx + 0.4) / n;
    const t1 = funnel ? 1 - (idx + 1) / (n + 1) : (idx + 1.2) / n;
    const w0 = maxW * t0;
    const w1 = maxW * t1;
    const y = slot.y + 32 + idx * rowH;
    const fill = theme.series[idx % theme.series.length]!;
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'polygon',
      points: [[cx - w0 / 2, y + 4], [cx + w0 / 2, y + 4], [cx + w1 / 2, y + rowH - 6], [cx - w1 / 2, y + rowH - 6]],
      fill, targetId: 'diagram',
    });
    marks.push(makeText(String(idx + 1), cx, y + rowH / 2 + 8, 24,
      { align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
    const lx = slot.x + slot.width * 0.68;
    const labelWidth = slot.width * 0.29;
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
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width * 0.34;
  const cy = slot.y + slot.height / 2;
  const maxR = Math.min(slot.height * 0.42, 230);
  items.forEach((item, idx) => {
    const r = maxR * (1 - idx / (items.length + 0.5));
    const fill = theme.series[idx % theme.series.length]!;
    marks.push({ kind: 'ellipse', x: cx - r, y: cy - r, width: r * 2, height: r * 2, fill, opacity: 0.85, stroke: bg, strokeWidth: 3, allowOverlapGroup: 'target', targetId: 'diagram' });
    const ly = slot.y + 72 + idx * 92;
    const lx = slot.x + slot.width * 0.62;
    marks.push({ kind: 'rect', x: lx, y: ly - 18, width: 22, height: 22, radius: 11, fill, targetId: 'diagram' });
    marks.push(...wrapTextLines(item.body ? `${item.title}: ${item.body}` : item.title,
      lx + 34, ly, slot.width * 0.34 - 34, 24, 30, 3,
      { weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileChevrons(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const marks: Mark[] = [];
  const gap = 12;
  const w = (slot.width - gap * (items.length - 1)) / items.length;
  const h = Math.min(340, slot.height - 40);
  const y = slot.y + (slot.height - h) / 2;
  items.forEach((item, idx) => {
    const x = slot.x + idx * (w + gap);
    const tip = 26;
    const fill = theme.series[idx % theme.series.length]!;
    const txtFill = contrastTextFor(fill);
    marks.push({
      kind: 'polygon',
      points: idx === 0
        ? [[x, y], [x + w - tip, y], [x + w, y + h / 2], [x + w - tip, y + h], [x, y + h]]
        : [[x, y], [x + w - tip, y], [x + w, y + h / 2], [x + w - tip, y + h], [x, y + h], [x + tip, y + h / 2]],
      fill, targetId: 'diagram',
    });
    marks.push(makeText(`${idx + 1}. ${item.title}`, x + 36, y + 84, 24, { weight: 700, fill: txtFill, maxWidth: w - 64, backgroundFill: fill, targetId: 'diagram' }));
    if (item.icon) {
      marks.push(...iconMarks(item.icon, x + 36, y + 26, 28, { color: txtFill, strokeWidth: 2, targetId: 'diagram', allowOverlapGroup: 'icon' }));
    }
    marks.push(...wrapTextLines(item.body, x + 36, y + 132, w - 64, 22, 30, 3, { fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

function compileCircularOrCycle(slide: Slide, slot: Rect, locale: LocaleTag, cycle: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 6);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const rx = slot.width * 0.34;
  const ry = slot.height * 0.34;
  marks.push({ kind: 'ellipse', x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2, fill: 'none', stroke: theme.accent, strokeWidth: 4, targetId: 'diagram' });
  if (cycle) {
    marks.push(makeText(locale === 'vi-VN' ? 'Chu trình' : 'Cycle', cx, cy + 10, 30, { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  }
  items.forEach((item, idx) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / items.length;
    const nx = cx + rx * Math.cos(angle);
    const ny = cy + ry * Math.sin(angle);
    const bw = 260;
    const bh = 88;
    const fill = theme.series[idx % theme.series.length]!;
    const txtFill = contrastTextFor(fill);
    marks.push({ kind: 'rect', x: nx - bw / 2, y: ny - bh / 2, width: bw, height: bh, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 14, fill, targetId: 'diagram' });
    const label = `${idx + 1}. ${item.title}`;
    const labelRows = Math.min(2, wrapMeasuredText(label, bw - 24, 22, 700).length);
    marks.push(...wrapTextLines(label, nx, ny + 8 - (labelRows - 1) * 14, bw - 24, 22, 28, 2,
      { align: 'middle', weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

function compileHubAndSpoke(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const nodes = slide.visualData?.diagram?.nodes ?? itemsOf(slide, 4, locale).map((item, i) => ({ id: item.id, label: item.title, role: i === 0 ? 'hub' as const : 'spoke' as const }));
  const hub = nodes[0]!;
  const spokes = nodes.slice(1, 7);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const rx = slot.width * 0.35;
  const ry = slot.height * 0.34;
  const spokeFill = theme.series[1] ?? theme.accent;
  const spokeTxt = contrastTextFor(spokeFill);
  const hubFill = theme.accent;
  const hubTxt = contrastTextFor(hubFill);
  spokes.forEach((sp, idx) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / Math.max(1, spokes.length);
    const sx = cx + rx * Math.cos(angle);
    const sy = cy + ry * Math.sin(angle);
    marks.push({ kind: 'line', x1: cx, y1: cy, x2: sx, y2: sy, stroke: theme.muted, strokeWidth: 3, targetId: 'diagram' });
    marks.push({ kind: 'rect', x: sx - 135, y: sy - 42, width: 270, height: 84, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12, fill: spokeFill, targetId: 'diagram' });
    marks.push(makeText(sp.label, sx, sy + 8, 22, { align: 'middle', weight: 700, fill: spokeTxt, maxWidth: 240, backgroundFill: spokeFill, targetId: 'diagram' }));
  });
  marks.push({ kind: 'ellipse', x: cx - 120, y: cy - 64, width: 240, height: 128, fill: hubFill, targetId: 'diagram' });
  marks.push(makeText(hub.label, cx, cy + 8, 24, { align: 'middle', weight: 700, fill: hubTxt, maxWidth: 210, backgroundFill: hubFill, targetId: 'diagram' }));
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
  const nodes = slide.visualData?.diagram?.nodes ?? [
    { id: 'root', label: vi ? 'Điều hành' : 'Director' },
    { id: 'c1', label: vi ? 'Phương pháp' : 'Methods', parentId: 'root' },
    { id: 'c2', label: vi ? 'Phân tích' : 'Analysis', parentId: 'root' },
    { id: 'c3', label: vi ? 'Rà soát' : 'Review', parentId: 'root' },
  ];
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const root = nodes.find((n) => !n.parentId) ?? nodes[0]!;
  const children = nodes.filter((n) => n.id !== root.id).slice(0, 4);
  const rootX = slot.x + slot.width / 2;
  const rootY = slot.y + 96;
  const childY = slot.y + slot.height * 0.66;
  const spanW = (slot.width - 96) / Math.max(1, children.length);
  const childFill = theme.series[1] ?? theme.accent;
  const childTxt = contrastTextFor(childFill);
  const rootFill = theme.accent;
  const rootTxt = contrastTextFor(rootFill);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 12;
  children.forEach((child, idx) => {
    const cx = slot.x + 48 + idx * spanW + spanW / 2;
    marks.push({ kind: 'line', x1: rootX, y1: rootY + 44, x2: cx, y2: childY - 44, stroke: theme.muted, strokeWidth: 3, targetId: 'diagram' });
    marks.push({ kind: 'rect', x: cx - 130, y: childY - 44, width: 260, height: 88, radius, fill: childFill, targetId: 'diagram' });
    marks.push(makeText(child.label, cx, childY + 8, 22, { align: 'middle', weight: 700, fill: childTxt, maxWidth: 230, backgroundFill: childFill, targetId: 'diagram' }));
  });
  marks.push({ kind: 'rect', x: rootX - 150, y: rootY - 44, width: 300, height: 88, radius, fill: rootFill, targetId: 'diagram' });
  marks.push(makeText(root.label, rootX, rootY + 8, 24, { align: 'middle', weight: 700, fill: rootTxt, maxWidth: 270, backgroundFill: rootFill, targetId: 'diagram' }));
  return marks;
}

function compileTimeline(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 5);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cy = slot.y + slot.height * 0.48;
  marks.push({ kind: 'line', x1: slot.x + 72, y1: cy, x2: slot.x + slot.width - 72, y2: cy, stroke: theme.ink, strokeWidth: 4, targetId: 'diagram' });
  const stepW = (slot.width - 144) / items.length;
  items.forEach((item, idx) => {
    const cx = slot.x + 72 + idx * stepW + stepW / 2;
    const above = idx % 2 === 0;
    const color = theme.series[idx % theme.series.length]!;
    marks.push({ kind: 'ellipse', x: cx - 18, y: cy - 18, width: 36, height: 36, fill: color, stroke: bg, strokeWidth: 4, targetId: 'diagram' });
    const ty = above ? cy - 160 : cy + 68;
    const title = wrapTextLines(item.title, cx, ty, stepW - 12, 24, 30, 2,
      { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' });
    marks.push(...title, ...wrapTextLines(item.body, cx, ty + 34 + Math.max(0, title.length - 1) * 30, stepW - 12, 20, 28, 3,
      { align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileGearsOrPuzzle(slide: Slide, slot: Rect, locale: LocaleTag, isGears: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3, locale).slice(0, 4);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const colW = (slot.width - 80) / items.length;
  const cy = slot.y + slot.height * 0.42;
  items.forEach((item, idx) => {
    const cx = slot.x + 40 + idx * colW + colW / 2;
    const fill = theme.series[idx % theme.series.length]!;
    if (isGears) {
      const r = 74;
      const d = `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
      marks.push({ kind: 'path', d, fill, stroke: theme.ink, strokeWidth: 4, bounds: { x: cx - r, y: cy - r, width: r * 2, height: r * 2 }, targetId: 'diagram' });
      marks.push({ kind: 'ellipse', x: cx - 28, y: cy - 28, width: 56, height: 56, fill: bg, targetId: 'diagram' });
    } else {
      marks.push({ kind: 'rect', x: cx - 96, y: cy - 72, width: 192, height: 144, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18, fill, targetId: 'diagram' });
      marks.push({ kind: 'ellipse', x: cx + 78, y: cy - 22, width: 36, height: 44, fill, targetId: 'diagram' });
    }
    const title = wrapTextLines(item.title, cx, cy + 125, colW - 16, 24, 30, 2,
      { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' });
    marks.push(...title, ...wrapTextLines(item.body, cx, cy + 159 + Math.max(0, title.length - 1) * 30, colW - 16, 20, 28, 3,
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
        weight: 700, fill: isAfter ? theme.accent : theme.ink, backgroundFill: cardFill, targetId: 'diagram', textRole: 'body',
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
      const title = wrapTextLines(item.title, rightX + inset, rowY + 38, rightW - inset, 30, 38, 2, {
        weight: 600, fill: theme.ink, backgroundFill: focusFill, targetId: 'diagram', textRole: 'body',
      });
      const body = wrapTextLines(item.body, rightX + inset, rowY + 70 + 38 * Math.max(0, title.length - 1), rightW - inset, 24, 32, 3, {
        fill: theme.muted, backgroundFill: focusFill, targetId: 'diagram',
      });
      rightMarks.push({ kind: 'line', x1: rightX, y1: rowY, x2: rightX + rightW, y2: rowY, stroke: theme.border, strokeWidth: 1, targetId: 'diagram' }, ...title, ...body);
      if (item.icon) icons.push({ id: item.icon, y: rowY + 15 });
      rowY += Math.max(72, 54 + 38 * Math.max(0, title.length - 1) + 32 * body.length);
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
      const fill = isAfter ? theme.background : theme.surface;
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
      marks.push({
        kind: 'rect', x: x + 36, y: py + 36, width: 120, height: 36,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18,
        fill: badgeFill, stroke: isAfter ? undefined : theme.border, strokeWidth: 1, targetId: 'diagram',
      });
      marks.push(makeText(badgeLabel, x + 96, py + 61, 20, {
        align: 'middle', weight: 700, fill: badgeInk, backgroundFill: badgeFill, targetId: 'diagram',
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
    const leftW = slot.width * 0.44;
    const rowH = Math.min(112, (slot.height - 32) / items.length);
    const tx = slot.x + slot.width * 0.64;
    const ty = slot.y + slot.height / 2;
    items.forEach((item, idx) => {
      const y = slot.y + idx * rowH;
      const fill = theme.series[idx % theme.series.length]!;
      const txtFill = contrastTextFor(fill);
      marks.push({ kind: 'line', x1: slot.x + leftW, y1: y + (rowH - 16) / 2, x2: tx, y2: ty, stroke: theme.muted, strokeWidth: 3, targetId: 'diagram' });
      marks.push({ kind: 'rect', x: slot.x, y, width: leftW, height: rowH - 16, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12, fill, targetId: 'diagram' });
      const lineCount = Math.min(2, wrapMeasuredText(item.title, leftW - 48, 24, 700).length);
      marks.push(...wrapTextLines(item.title, slot.x + 24, y + (rowH - 16) / 2 + 8 - (lineCount - 1) * 15, leftW - 48, 24, 30, 2,
        { weight: 700, fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
    });
    const targetFill = theme.accent;
    const targetTxt = contrastTextFor(targetFill);
    marks.push({ kind: 'rect', x: tx, y: ty - 84, width: slot.width * 0.34, height: 168, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18, fill: targetFill, targetId: 'diagram' });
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
    const boxH = Math.min(400, slot.height - 24);
    const boxY = slot.y + Math.max(0, Math.round((slot.height - boxH) * 0.35));
    const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
    const insetX = Math.min(12, Math.floor(radius * 0.6));
    list.forEach((item, idx) => {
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
      const badge = item.badge?.trim() ?? '';
      let contentY = boxY + 56;
      if (badge) {
        const badgeW = Math.min(w - 72, Math.max(96, badge.length * 14 + 36));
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
        contentY = boxY + 124;
      }
      if (item.icon) {
        marks.push(...iconMarks(item.icon, x + w - 82, boxY + 32, 34, {
          color: barColor,
          strokeWidth: 2,
          targetId: 'diagram',
          allowOverlapGroup: 'icon',
        }));
      }
      const titleText = item.title.trim();
      const showTitle = Boolean(titleText) && titleText.toLowerCase() !== badge.toLowerCase();
      if (showTitle) {
        const titleLines = wrapTextLines(titleText, x + 36, contentY, w - 72, 34, 44, 2, {
          weight: 700, fill: theme.ink, backgroundFill: fill, targetId: 'diagram', textRole: 'body',
        });
        marks.push(...titleLines);
        const lastTitle = titleLines.at(-1);
        contentY = (lastTitle && lastTitle.kind === 'text' ? lastTitle.y : contentY) + 52;
      }
      if (item.body.trim()) {
        marks.push(...wrapTextLines(item.body, x + 36, contentY, w - 72, 30, 44, 4, {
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
  const neutralTitleBaseline = accessories ? 120 : 66;
  const neutralTitleRows = compareNeutral ? Math.min(2, Math.max(1, ...list.map(({ title }) => wrapMeasuredText(title, w - 64, 34, 700).length))) : 1;
  const neutralBodyRows = compareNeutral ? Math.min(4, Math.max(1, ...list.map(({ body }) => wrapMeasuredText(body, w - 64, 35, 400).length))) : 1;
  const neutralBodyBaseline = neutralTitleBaseline + (neutralTitleRows - 1) * 44 + 60;
  const boxH = compareNeutral ? neutralBodyBaseline + (neutralBodyRows - 1) * 46 + 46 : slot.height;
  const boxY = compareNeutral ? slot.y + Math.max(0, Math.round((slot.height - boxH) * 0.35)) : slot.y;
  list.forEach((item, idx) => {
    const x = slot.x + idx * (w + gap);
    const highlight = variant === 'stack' && !compareNeutral && idx === 1;
    const fill = highlight ? theme.accent : baseBg;
    const txt = highlight ? contrastTextFor(theme.accent) : theme.ink;
    const subTxt = highlight ? txt : theme.muted;
    marks.push(cardBox({ x, y: boxY, width: w, height: boxH }, theme, 'diagram', highlight ? theme.accent : compareNeutral ? theme.surface : undefined));
    if (compareNeutral && item.badge?.trim()) {
      const badgeFill = theme.surfaceAlt;
      const badgeInk = contrastTextFor(badgeFill);
      marks.push({
        kind: 'rect', x: x + 32, y: boxY + 32, width: 52, height: 42,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10,
        fill: badgeFill, stroke: theme.border, strokeWidth: 1.25, targetId: 'diagram',
      });
      marks.push(makeText(item.badge.trim(), x + 58, boxY + 61, 24, {
        align: 'middle', weight: 700, fill: badgeInk, backgroundFill: badgeFill, targetId: 'diagram',
      }));
    } else if (variant === 'sequence') {
      marks.push({ kind: 'rect', x: x + 24, y: boxY + 24, width: 52, height: 42, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill: theme.accent, targetId: 'diagram' });
      marks.push(makeText(String(idx + 1), x + 50, boxY + 53, 24, { align: 'middle', weight: 700, fill: theme.onAccent, backgroundFill: theme.accent, targetId: 'diagram' }));
    }
    if (item.icon) {
      const iconX = compareNeutral && item.badge ? x + w - 76 : x + 24;
      marks.push(...iconMarks(item.icon, iconX, boxY + 30, 30, {
        color: highlight ? txt : theme.accent,
        strokeWidth: 2,
        targetId: 'diagram',
        allowOverlapGroup: 'icon',
      }));
    }
    const topOffset = compareNeutral ? neutralTitleBaseline : variant === 'sequence' || item.icon ? 104 : 56;
    const titleSize = compareNeutral ? 34 : 28;
    const titleLines = wrapTextLines(item.title, x + (compareNeutral ? 32 : 24), boxY + topOffset, w - (compareNeutral ? 64 : 48), titleSize, compareNeutral ? 44 : 42, 2, {
      weight: 700, fill: txt, backgroundFill: compareNeutral ? theme.surface : fill, targetId: 'diagram', textRole: 'body',
    });
    marks.push(...titleLines);
    const lastTitle = titleLines.at(-1);
    const bodyY = compareNeutral ? boxY + neutralBodyBaseline : (lastTitle && lastTitle.kind === 'text' ? lastTitle.y : boxY + topOffset) + 52;
    const bodySize = compareNeutral ? 35 : 24;
    marks.push(...wrapTextLines(item.body, x + (compareNeutral ? 32 : 24), bodyY, w - (compareNeutral ? 64 : 48), bodySize, compareNeutral ? 46 : 34, 4, {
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
