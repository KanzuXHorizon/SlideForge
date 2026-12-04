import dagre from '@dagrejs/dagre';
import { flowchartDiagram, flowchartRouteTarget, type Slide, type VisualData } from '@slideforge/contracts';
import { measureText, wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Point, Rect } from '@slideforge/scene';
import { iconMarks, resolveRoleIcon } from './icons.js';
import { contrastTextFor, makeText, truncateToWidth, wrapTextLines, type SlideThemeSpec } from './shared.js';

type Graph = NonNullable<VisualData['diagram']>;
type Node = Graph['nodes'][number];
type Edge = NonNullable<Graph['edges']>[number];
type PositionedNode = Rect & { rank: number };
const targetId = 'diagram';

const ICON_ROLES = new Set([
  'service', 'api', 'server', 'queue', 'actor', 'person', 'document', 'milestone',
  'module', 'component', 'external', 'input', 'output', 'state', 'hub', 'spoke',
]);

function groupRanks(nodes: Node[], edges: Edge[]): Node[][] {
  if (!edges.length) {
    const columns = Math.ceil(Math.sqrt(nodes.length * 1.5));
    return Array.from({ length: columns }, (_, column) => nodes.filter((_, index) => index % columns === column));
  }
  const ids = new Map(nodes.map(({ id }, index) => [id, String(index)]));
  const graph = new dagre.graphlib.Graph({ multigraph: true }).setGraph({ rankdir: 'LR' });
  for (const id of ids.values()) graph.setNode(id, { width: 1, height: 1 });
  edges.forEach(({ from, to }, index) => graph.setEdge(ids.get(from)!, ids.get(to)!, {}, String(index)));
  dagre.layout(graph);
  const columns = new Map<number, Array<{ node: Node; order: number }>>();
  for (const node of nodes) {
    const { rank = 0, y: order } = graph.node(ids.get(node.id)!);
    const column = columns.get(rank) ?? [];
    column.push({ node, order });
    columns.set(rank, column);
  }
  return [...columns].sort(([a], [b]) => a - b)
    .map(([, column]) => column.sort((a, b) => a.order - b.order).map(({ node }) => node));
}

function placeNodes(columns: Node[][], slot: Rect, topPadding = 50) {
  const positions = new Map<string, PositionedNode>();
  // Reserve a gutter above the nodes for backward and rank-skipping connections.
  const columnWidth = (slot.width - 48) / columns.length;
  const widestColumn = Math.max(...columns.map((column) => column.length));
  const spaciousIcons = columns.length <= 5 && widestColumn === 1 && columns.flat().some((n) => n.variant === 'icon-above');
  const rowHeight = Math.min(spaciousIcons ? 280 : 190, (slot.height - topPadding - 50) / widestColumn);
  const nodeWidth = Math.min(spaciousIcons ? 288 : 286, columnWidth * (spaciousIcons ? 0.78 : 0.59));
  const nodeHeight = Math.min(spaciousIcons ? 232 : 112, rowHeight * (spaciousIcons ? 0.84 : 0.76));
  for (const [rank, column] of columns.entries()) {
    for (const [row, node] of column.entries()) {
      positions.set(node.id, {
        rank, width: nodeWidth, height: nodeHeight,
        x: slot.x + 24 + (rank + 0.5) * columnWidth - nodeWidth / 2,
        y: slot.y + (slot.height + topPadding - 50) / 2
          + (row - (column.length - 1) / 2) * rowHeight - nodeHeight / 2,
      });
    }
  }
  return positions;
}

function edgeLabelMarks(text: string, left: number, right: number, y: number, theme: SlideThemeSpec) {
  const size = 22;
  const weight = 600;
  const padding = 5;
  const width = Math.min(320, right - left - padding * 2 - 2);
  const lines = width < 16 ? ['…'] : wrapMeasuredText(text, width, size, weight);
  const visible = lines.slice(0, 3);
  const clipped = width < 16 || lines.length > visible.length;
  if (lines.length > visible.length) {
    const ending = visible.at(-1)!;
    visible[visible.length - 1] = truncateToWidth(`${ending}…`, width, size, weight);
  }
  const marks = visible.map((label, index) => ({
    ...makeText(label, (left + right) / 2, y - 13 - (visible.length - index - 1) * 26, size, {
      align: 'middle', weight, fill: theme.ink, backgroundFill: theme.surface, targetId,
    }), ...(clipped && index === visible.length - 1 ? { truncated: true as const } : {}),
  }));
  const x = Math.min(...marks.map(({ bounds }) => bounds.x)) - padding;
  const top = Math.min(...marks.map(({ bounds }) => bounds.y)) - 5;
  const end = Math.max(...marks.map(({ bounds }) => bounds.x + bounds.width)) + padding;
  const bottom = Math.max(...marks.map(({ bounds }) => bounds.y + bounds.height)) + 5;
  return [{ kind: 'rect' as const, x, y: top, width: end - x, height: bottom - top, fill: theme.surface,
    radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 8, stroke: theme.border, strokeWidth: 1, targetId }, ...marks] as const;
}

const entryInset = 16;
const exitInset = 10;
const gutterGap = 8;

function planGutter(edges: Edge[], positions: Map<string, PositionedNode>, slot: Rect, theme: SlideThemeSpec) {
  const spans = edges.flatMap((edge) => {
    const source = positions.get(edge.from)!;
    const target = positions.get(edge.to)!;
    if (target.rank === source.rank + 1) return [];
    const exit = source.x + source.width + exitInset;
    const entry = target.x - entryInset;
    const left = Math.min(exit, entry);
    const right = Math.max(exit, entry);
    const label = edge.label?.trim();
    const badge = label && edgeLabelMarks(label, left, right, 0, theme)[0];
    return [{ edge, left: badge ? Math.min(left, badge.x) : left,
      right: badge ? Math.max(right, badge.x + badge.width) : right, leading: badge ? -badge.y : 0 }];
  }).sort((a, b) => a.left - b.left || b.right - a.right);
  const lanes: Array<{ right: number; leading: number }> = [];
  const assignments = new Map<Edge, number>();
  for (const span of spans) {
    let index = lanes.findIndex(({ right }) => span.left >= right + gutterGap);
    if (index < 0) index = lanes.push({ right: span.right, leading: 0 }) - 1;
    const lane = lanes[index]!;
    lane.right = span.right;
    lane.leading = Math.max(lane.leading, span.leading);
    assignments.set(span.edge, index);
  }
  let used = 6;
  const offsets = lanes.map(({ leading }) => {
    used += leading + gutterGap;
    return used;
  });
  // Keep the first label inside the slot. Compress only the spacing between lanes if needed.
  const first = offsets[0] ?? 0;
  const minimumSpacing = 4;
  const minimum = first + Math.max(0, lanes.length - 1) * minimumSpacing;
  const available = Math.max(minimum, Math.min(slot.height * 0.46, used));
  const scale = used > minimum ? (available - minimum) / (used - minimum) : 1;
  return {
    position(edge: Edge) {
      const index = assignments.get(edge);
      if (index === undefined) return slot.y;
      const minimumOffset = first + index * minimumSpacing;
      return slot.y + minimumOffset + (offsets[index]! - minimumOffset) * scale;
    },
    padding: Math.max(50, available + (lanes.length ? 12 : 0)),
  };
}

function connectionMarks(
  edge: Edge, source: PositionedNode, target: PositionedNode, gutter: number, theme: SlideThemeSpec,
) {
  const start = { x: source.x + source.width, y: source.y + source.height / 2 };
  const end = { x: target.x, y: target.y + target.height / 2 };
  const adjacent = target.rank === source.rank + 1;
  const elbow = (start.x + end.x) / 2;
  const exit = adjacent ? elbow : start.x + exitInset;
  const entry = adjacent ? elbow : end.x - entryInset;
  const points: Point[] = adjacent
    ? [start, { x: elbow, y: start.y }, { x: elbow, y: end.y }, end]
    : [start, { x: exit, y: start.y }, { x: exit, y: gutter }, { x: entry, y: gutter }, { x: entry, y: end.y }, end];
  const marks: Mark[] = [];
  const dashed = !adjacent && target.rank <= source.rank;
  const selected = flowchartRouteTarget(edge);
  for (const [index, from] of points.slice(0, -1).entries()) {
    const to = points[index + 1]!;
    if (from.x === to.x && from.y === to.y) continue;
    marks.push({
      kind: 'line', x1: from.x, y1: from.y, x2: to.x, y2: to.y,
      stroke: theme.muted, strokeWidth: 2.5,
      ...(dashed ? { strokeDasharray: '7 5' } : {}),
      targetId,
    });
  }
  const arrowLength = Math.min(13, Math.max(8, end.x - entry));
  marks.push({ kind: 'polygon', points: [[end.x, end.y], [end.x - arrowLength, end.y - 6], [end.x - arrowLength, end.y + 6]], fill: theme.muted, targetId });
  const accents = selected ? marks.flatMap((mark): Mark[] => {
    if (mark.kind === 'line') return [{ ...mark, targetId: selected, stroke: theme.accentAccessible, strokeWidth: 5 }];
    if (mark.kind === 'polygon') return [{ ...mark, targetId: selected, fill: theme.accentAccessible }];
    return [];
  }) : [];
  const label = edge.label?.trim();
  let labels: readonly Mark[] = [];
  if (label) {
    const fitsLastLeg = measureText(label, 22, 600).width + 12 <= end.x - elbow;
    const x1 = adjacent ? (start.y !== end.y && fitsLastLeg ? elbow : start.x) : Math.min(entry, exit);
    const x2 = adjacent ? end.x : Math.max(entry, exit);
    const y = adjacent ? end.y : gutter;
    labels = edgeLabelMarks(label, x1, x2, y, theme);
  }
  return { marks, labels, accents };
}

export function semanticNodeMarks(node: Node, box: PositionedNode, theme: SlideThemeSpec): Mark[] {
  const decision = node.role === 'decision' || node.variant === 'decision';
  const terminal = node.role === 'start' || node.role === 'end';
  const entry = node.role === 'start';
  const database = node.role === 'database' || node.role === 'storage' || node.variant === 'database';
  const iconAbove = node.variant === 'icon-above' && box.height >= 150 && !decision && !database && !terminal;
  const sharp = theme.surfaceStyle === 'swiss-sharp';
  const active = node.status === 'active';
  const done = node.status === 'done';
  const fill = decision ? theme.accent : entry ? theme.background : terminal ? theme.ink : active ? theme.background : theme.surface;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const shapes: Mark[] = [];
  let textCenterX = x;
  let textCenterY = y;
  let maxWidth = decision ? box.width * 0.62 : box.width - 24;

  if (iconAbove) {
    const stroke = active ? theme.accent : done ? theme.positive : theme.border;
    shapes.push({
      kind: 'rect', x: box.x, y: box.y, width: box.width, height: box.height, fill,
      radius: sharp ? 0 : 12, stroke, strokeWidth: active ? 3 : 1.5, targetId,
    });
    if (active) {
      const insetX = sharp ? 0 : 8;
      shapes.push({ kind: 'rect', x: box.x + insetX, y: box.y, width: box.width - insetX * 2, height: 6, radius: 0, fill: theme.accent, targetId });
    }
    const iconId = node.icon ?? resolveRoleIcon(node.role);
    const badgeSize = 56;
    const badgeFill = active ? theme.accent : theme.accentSoft;
    const badgeInk = active ? contrastTextFor(badgeFill) : theme.accentAccessible;
    shapes.push({
      kind: 'ellipse', x: x - badgeSize / 2, y: box.y + 24, width: badgeSize, height: badgeSize,
      fill: badgeFill, targetId, allowOverlapGroup: 'icon',
    });
    shapes.push(...iconMarks(iconId, x - 15, box.y + 37, 30, {
      color: badgeInk, strokeWidth: 2, targetId, allowOverlapGroup: 'icon',
    }));
    const titleLines = wrapTextLines(node.label, x, box.y + 118, box.width - 28, 25, 32, 2, {
      align: 'middle', weight: 700, fill: theme.ink, backgroundFill: fill, targetId,
    });
    shapes.push(...titleLines);
    if (node.sublabel?.trim()) {
      const lastTitle = titleLines.at(-1);
      const subY = (lastTitle && lastTitle.kind === 'text' ? lastTitle.y : box.y + 118) + 38;
      shapes.push(...wrapTextLines(node.sublabel.trim(), x, subY, box.width - 28, 20, 26, 2, {
        align: 'middle', weight: active ? 700 : 400, fill: active ? theme.accentAccessible : theme.muted, backgroundFill: fill, targetId,
      }));
    }
    return shapes;
  }

  if (decision) {
    shapes.push({ kind: 'polygon', points: [[x, box.y], [box.x + box.width, y], [x, box.y + box.height], [box.x, y]], fill, targetId });
  } else if (database) {
    const capH = Math.min(22, Math.max(14, box.height * 0.22));
    shapes.push({
      kind: 'rect', x: box.x, y: box.y + capH / 2, width: box.width, height: box.height - capH / 2,
      fill, radius: sharp ? 0 : 8, stroke: theme.border, strokeWidth: 2, targetId,
    });
    shapes.push({
      kind: 'ellipse', x: box.x, y: box.y, width: box.width, height: capH,
      fill: theme.surfaceAlt, stroke: theme.border, strokeWidth: 2, targetId, allowOverlapGroup: 'node-cap',
    });
    textCenterY = y + capH * 0.3;
  } else {
    shapes.push({
      kind: 'rect', x: box.x, y: box.y, width: box.width, height: box.height, fill,
      radius: sharp ? 0 : terminal ? box.height / 2 : 14,
      stroke: entry || active ? theme.accent : done ? theme.positive : terminal ? undefined : theme.border,
      strokeWidth: entry || active ? 3 : 2, targetId,
    });
    const showIcon = !terminal && box.width >= 150 && (Boolean(node.icon) || (node.role ? ICON_ROLES.has(node.role) : false) || node.variant === 'icon-leading' || node.variant === 'service-card');
    if (showIcon) {
      const iconId = node.icon ?? resolveRoleIcon(node.role);
      const iconSize = Math.min(24, Math.max(18, Math.round(box.height * 0.26)));
      const iconX = box.x + 16;
      const iconY = y - iconSize / 2;
      shapes.push(...iconMarks(iconId, iconX, iconY, iconSize, {
        color: theme.accent,
        strokeWidth: 2,
        targetId,
        allowOverlapGroup: 'icon',
      }));
      const pad = iconSize + 24;
      textCenterX = box.x + pad + (box.width - pad - 12) / 2;
      maxWidth = Math.max(40, box.width - pad - 16);
    }
  }

  const options = { align: 'middle', weight: 700, fill: contrastTextFor(fill), backgroundFill: fill, targetId } as const;
  const maxLines = box.height >= 80 ? 3 : box.height >= 56 ? 2 : 1;
  const copy = [node.label, node.sublabel].filter(Boolean).join(' ');
  const lines = wrapTextLines(copy, textCenterX, 0, Math.max(1, maxWidth), 22, 25, maxLines, options);
  const offset = textCenterY + 7 - (lines.length - 1) * 12.5;
  return [...shapes, ...lines.map((mark) => mark.kind === 'text'
    ? { ...mark, y: mark.y + offset, bounds: { ...mark.bounds, y: mark.bounds.y + offset } }
    : mark)];
}

type Rule = NonNullable<Graph['rules']>[number];

function ruleStripMarks(rules: readonly Rule[], slot: Rect, theme: SlideThemeSpec): Mark[] {
  if (!rules.length) return [];
  const gap = 18;
  const cardW = (slot.width - gap * (rules.length - 1)) / Math.max(1, rules.length);
  const sharp = theme.surfaceStyle === 'swiss-sharp';
  const radius = sharp ? 0 : 12;
  const marks: Mark[] = [];
  rules.forEach((rule, idx) => {
    const cx = slot.x + idx * (cardW + gap);
    const cy = slot.y;
    marks.push({
      kind: 'rect', x: cx, y: cy, width: cardW, height: slot.height,
      radius, fill: theme.surface, stroke: theme.border, strokeWidth: 1.5, targetId,
    });
    marks.push({
      kind: 'rect', x: cx, y: cy + (sharp ? 0 : 10), width: 4, height: slot.height - (sharp ? 0 : 20),
      radius: 0, fill: theme.accent, targetId,
    });
    let headX = cx + 20;
    if (rule.icon) {
      marks.push(...iconMarks(rule.icon, cx + 18, cy + 20, 20, {
        color: theme.accentAccessible, strokeWidth: 2, targetId, allowOverlapGroup: 'icon',
      }));
      headX = cx + 46;
    }
    marks.push(makeText(rule.condition, headX, cy + 37, 20, {
      weight: 700, fill: theme.accentAccessible,
      maxWidth: Math.max(40, cardW - (headX - cx) - 18),
      backgroundFill: theme.surface, targetId,
    }));
    marks.push(...wrapTextLines(rule.action, cx + 20, cy + 72, Math.max(40, cardW - 38), 20, 27, 3, {
      fill: theme.ink, backgroundFill: theme.surface, targetId,
    }));
  });
  return marks;
}

export function compileFlowchart(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const { nodes, edges = [], rules = [] } = flowchartDiagram(slide);
  if (!nodes.length) return [];
  const visibleRules = rules.slice(0, 4);
  const hasRules = visibleRules.length > 0;
  const rulesH = hasRules ? Math.min(200, Math.max(146, Math.round(slot.height * 0.32))) : 0;
  const flowSlot: Rect = hasRules
    ? { ...slot, height: Math.max(200, slot.height - rulesH - 20) }
    : slot;
  const rulesSlot: Rect = {
    x: slot.x, y: flowSlot.y + flowSlot.height + 20, width: slot.width, height: rulesH,
  };
  const ids = new Set(nodes.map(({ id }) => id));
  const valid = edges.filter(({ from, to }) => ids.has(from) && ids.has(to));
  const columns = groupRanks(nodes, valid);
  const gutter = planGutter(valid, placeNodes(columns, flowSlot), flowSlot, theme);
  const positions = placeNodes(columns, flowSlot, gutter.padding);
  const connections = valid.map((edge) =>
    connectionMarks(edge, positions.get(edge.from)!, positions.get(edge.to)!, gutter.position(edge), theme));
  return [
    ...connections.flatMap(({ marks }) => marks),
    ...connections.flatMap(({ accents }) => accents),
    ...connections.flatMap(({ labels }) => labels),
    ...nodes.flatMap((node) => semanticNodeMarks(node, positions.get(node.id)!, theme)),
    ...ruleStripMarks(visibleRules, rulesSlot, theme),
  ];
}
