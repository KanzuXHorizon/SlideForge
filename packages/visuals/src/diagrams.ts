import type { Slide } from '@slideforge/contracts';
import type { Mark, Rect } from '@slideforge/scene';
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

function itemsOf(slide: Slide, min = 3) {
  const list = slide.items?.length ? slide.items : [
    { id: '1', title: 'Phase 1', body: 'Define research scope' },
    { id: '2', title: 'Phase 2', body: 'Collect primary samples' },
    { id: '3', title: 'Phase 3', body: 'Validate findings' },
    { id: '4', title: 'Phase 4', body: 'Publish evidence' },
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

function compileVenn(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 2).slice(0, 4);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const r = Math.min(slot.height * 0.34, 190);
  const quadOffsets: ReadonlyArray<readonly [number, number]> = [[-r * 0.52, -r * 0.25], [r * 0.52, -r * 0.25], [0, r * 0.48], [0, -r * 0.65]];
  const offsets: ReadonlyArray<readonly [number, number]> = items.length === 2
    ? [[-r * 0.55, 0], [r * 0.55, 0]]
    : quadOffsets.slice(0, items.length);
  items.forEach((item, idx) => {
    const [dx, dy] = offsets[idx]!;
    const color = theme.series[idx % theme.series.length]!;
    marks.push({
      kind: 'ellipse', x: cx + dx - r, y: cy + dy - r, width: r * 2, height: r * 2,
      fill: color, opacity: 0.22, stroke: color, strokeWidth: 3, allowOverlapGroup: 'venn', targetId: 'diagram',
    });
    const lx = cx + dx * 1.65;
    const ly = cy + dy * 1.45;
    marks.push(makeText(item.title, lx, ly, 24, { align: 'middle', weight: 700, maxWidth: 220, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  marks.push(makeText('Overlap', cx, cy + 8, 22, { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  return marks;
}

function compileSwot(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const labels = ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'];
  const colors = [theme.positive, theme.negative, theme.accent, theme.series[2] ?? theme.accent];
  const items = itemsOf(slide, 4).slice(0, 4);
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

function compilePyramidOrFunnel(slide: Slide, slot: Rect, funnel: boolean, horizontal: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 6);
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
    marks.push(makeText(item.title, cx, y + rowH / 2 + 8, 24, { align: 'middle', weight: 700, fill: txtFill, maxWidth: Math.min(w0, w1) - 16, backgroundFill: fill, targetId: 'diagram' }));
    marks.push(makeText(item.body || item.title, slot.x + slot.width * 0.68, y + rowH / 2 + 8, 22, { maxWidth: slot.width * 0.28, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileTarget(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 5);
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
    marks.push(makeText(`${item.title}: ${item.body}`, lx + 34, ly, 24, { weight: 600, maxWidth: slot.width * 0.34, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileChevrons(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 6);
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
    marks.push(...wrapTextLines(item.body, x + 36, y + 132, w - 64, 22, 30, 3, { fill: txtFill, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

function compileCircularOrCycle(slide: Slide, slot: Rect, cycle: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 6);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const rx = slot.width * 0.34;
  const ry = slot.height * 0.34;
  marks.push({ kind: 'ellipse', x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2, fill: 'none', stroke: theme.accent, strokeWidth: 4, targetId: 'diagram' });
  if (cycle) {
    marks.push(makeText('Cycle', cx, cy + 10, 30, { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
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
    marks.push(makeText(`${idx + 1}. ${item.title}`, nx, ny + 8, 22, { align: 'middle', weight: 700, fill: txtFill, maxWidth: bw - 24, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

function compileHubAndSpoke(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const nodes = slide.visualData?.diagram?.nodes ?? itemsOf(slide, 4).map((item, i) => ({ id: item.id, label: item.title, role: i === 0 ? 'hub' as const : 'spoke' as const }));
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

function compileFlowOrArchitecture(slide: Slide, slot: Rect, isArch: boolean, theme: SlideThemeSpec): Mark[] {
  const nodes = slide.visualData?.diagram?.nodes ?? itemsOf(slide, 4).map((i, idx) => ({ id: `n${idx}`, label: i.title, role: idx === 1 ? 'decision' as const : 'step' as const }));
  const edges = slide.visualData?.diagram?.edges ?? nodes.slice(1).map((n, i) => ({ from: nodes[i]!.id, to: n.id }));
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
  nodes.slice(0, n).forEach((node, idx) => {
    const { cx, cy } = pos.get(node.id)!;
    const fill = theme.series[idx % theme.series.length]!;
    const txtFill = contrastTextFor(fill);
    if (node.role === 'decision' && !isArch) {
      marks.push({ kind: 'polygon', points: [[cx, cy - 64], [cx + 125, cy], [cx, cy + 64], [cx - 125, cy]], fill, targetId: 'diagram' });
    } else {
      const r = theme.surfaceStyle === 'swiss-sharp' ? 0 : isArch ? 8 : 16;
      marks.push({ kind: 'rect', x: cx - 125, y: cy - 52, width: 250, height: 104, radius: r, fill, targetId: 'diagram' });
    }
    marks.push(makeText(node.label, cx, cy + 8, 22, { align: 'middle', weight: 700, fill: txtFill, maxWidth: 210, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

function compileOrgChart(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const nodes = slide.visualData?.diagram?.nodes ?? [
    { id: 'root', label: 'Director' },
    { id: 'c1', label: 'Methods', parentId: 'root' },
    { id: 'c2', label: 'Analysis', parentId: 'root' },
    { id: 'c3', label: 'Review', parentId: 'root' },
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

function compileTimeline(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 5);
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
    const ty = above ? cy - 118 : cy + 68;
    marks.push(makeText(item.title, cx, ty, 24, { align: 'middle', weight: 700, maxWidth: stepW - 12, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
    marks.push(makeText(item.body, cx, ty + 34, 20, { align: 'middle', fill: theme.muted, maxWidth: stepW - 12, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileGearsOrPuzzle(slide: Slide, slot: Rect, isGears: boolean, theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 4);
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
    marks.push(makeText(item.title, cx, slot.y + slot.height - 86, 24, { align: 'middle', weight: 700, maxWidth: colW - 16, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
    marks.push(makeText(item.body, cx, slot.y + slot.height - 48, 20, { align: 'middle', fill: theme.muted, maxWidth: colW - 16, backgroundFill: bg, targetId: 'diagram' }));
  });
  return marks;
}

function compileColumnsDiagram(slide: Slide, slot: Rect, variant: 'stack' | 'journey' | 'connection' | 'sequence', theme: SlideThemeSpec): Mark[] {
  const items = itemsOf(slide, 3).slice(0, 4);
  const marks: Mark[] = [];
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
      marks.push(makeText(item.title, slot.x + 24, y + (rowH - 16) / 2 + 8, 24, { weight: 700, fill: txtFill, maxWidth: leftW - 48, backgroundFill: fill, targetId: 'diagram' }));
    });
    const targetFill = theme.accent;
    const targetTxt = contrastTextFor(targetFill);
    marks.push({ kind: 'rect', x: tx, y: ty - 84, width: slot.width * 0.34, height: 168, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18, fill: targetFill, targetId: 'diagram' });
    marks.push(makeText(slide.title || 'Unified Target', tx + slot.width * 0.17, ty + 8, 26, { align: 'middle', weight: 700, fill: targetTxt, maxWidth: slot.width * 0.3, backgroundFill: targetFill, targetId: 'diagram' }));
    return marks;
  }
  const gap = 24;
  const w = (slot.width - gap * (items.length - 1)) / items.length;
  const baseBg = surfaceFill(theme);
  items.forEach((item, idx) => {
    const x = slot.x + idx * (w + gap);
    const highlight = variant === 'stack' && idx === 1;
    const fill = highlight ? theme.accent : baseBg;
    const txt = highlight ? contrastTextFor(theme.accent) : theme.ink;
    const subTxt = highlight ? txt : theme.muted;
    marks.push(cardBox({ x, y: slot.y, width: w, height: slot.height }, theme, 'diagram', highlight ? theme.accent : undefined));
    if (variant === 'sequence') {
      marks.push({ kind: 'rect', x: x + 24, y: slot.y + 24, width: 52, height: 42, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill: theme.accent, targetId: 'diagram' });
      marks.push(makeText(String(idx + 1), x + 50, slot.y + 53, 24, { align: 'middle', weight: 700, fill: theme.onAccent, backgroundFill: theme.accent, targetId: 'diagram' }));
    }
    const topOffset = variant === 'sequence' ? 104 : 56;
    marks.push(makeText(item.title, x + 24, slot.y + topOffset, 28, { weight: 700, fill: txt, maxWidth: w - 48, backgroundFill: fill, targetId: 'diagram' }));
    marks.push(...wrapTextLines(item.body, x + 24, slot.y + topOffset + 48, w - 48, 24, 34, 4, { fill: subTxt, backgroundFill: fill, targetId: 'diagram' }));
  });
  return marks;
}

export function compileDiagramTemplate(
  slide: Slide,
  slot: Rect,
  theme: SlideThemeSpec = resolveSlideTheme(),
): Mark[] | undefined {
  switch (slide.template?.id) {
    case 'vennDiagram':
      return compileVenn(slide, slot, theme);
    case 'swot_diagram':
      return compileSwot(slide, slot, theme);
    case 'pyramid':
      return compilePyramidOrFunnel(slide, slot, false, false, theme);
    case 'funnel':
      return compilePyramidOrFunnel(slide, slot, true, false, theme);
    case 'horizontal-funnel':
      return compilePyramidOrFunnel(slide, slot, true, true, theme);
    case 'target':
      return compileTarget(slide, slot, theme);
    case 'step_chevrons':
      return compileChevrons(slide, slot, theme);
    case 'step_circular':
      return compileCircularOrCycle(slide, slot, false, theme);
    case 'cycle_diagram':
      return compileCircularOrCycle(slide, slot, true, theme);
    case 'hub_and_spoke':
      return compileHubAndSpoke(slide, slot, theme);
    case 'flow_chart':
      return compileFlowOrArchitecture(slide, slot, false, theme);
    case 'architecture':
      return compileFlowOrArchitecture(slide, slot, true, theme);
    case 'orgchart':
      return compileOrgChart(slide, slot, theme);
    case 'timeline':
      return compileTimeline(slide, slot, theme);
    case 'gears':
      return compileGearsOrPuzzle(slide, slot, true, theme);
    case 'puzzle':
      return compileGearsOrPuzzle(slide, slot, false, theme);
    case 'stackDiagram':
      return compileColumnsDiagram(slide, slot, 'stack', theme);
    case 'journey':
      return compileColumnsDiagram(slide, slot, 'journey', theme);
    case 'connection_diagram':
      return compileColumnsDiagram(slide, slot, 'connection', theme);
    case 'sequence':
      return compileColumnsDiagram(slide, slot, 'sequence', theme);
    default:
      return undefined;
  }
}
