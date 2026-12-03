import { readFileSync } from 'node:fs';
import type { LocaleTag } from '@slideforge/contracts';
import type { Mark, Rect } from '@slideforge/scene';

type LucideNode = [string, Record<string, string>];

const iconNodes = JSON.parse(
  readFileSync(new URL(import.meta.resolve('lucide-static/icon-nodes.json')), 'utf8'),
) as Record<string, LucideNode[]>;

const iconTags = JSON.parse(
  readFileSync(new URL(import.meta.resolve('lucide-static/tags.json')), 'utf8'),
) as Record<string, string[]>;

const EN_SYNONYMS: Record<string, string[]> = {
  homework: ['book-open', 'graduation-cap', 'pen-line'],
  study: ['book-open', 'graduation-cap', 'brain'],
  message: ['message-square', 'mail', 'send'],
  messages: ['message-square', 'messages-square', 'mail'],
  english: ['languages', 'book-a', 'globe'],
  language: ['languages', 'globe'],
  review: ['clipboard-check', 'check-circle-2', 'list-checks'],
  checklist: ['clipboard-check', 'list-checks', 'check-square'],
  bag: ['backpack', 'briefcase', 'shopping-bag'],
  backpack: ['backpack', 'briefcase'],
  overload: ['layers', 'files', 'inbox'],
  too_much: ['layers', 'files', 'alert-triangle'],
  fast: ['gauge', 'zap', 'timer'],
  speed: ['gauge', 'zap', 'fast-forward'],
  nervous: ['alert-circle', 'activity', 'heart-pulse'],
  feedback: ['message-circle', 'users', 'speech'],
  teacher: ['graduation-cap', 'users', 'presentation'],
  focus: ['target', 'crosshair', 'focus'],
  clarity: ['lightbulb', 'sparkles', 'eye'],
  idea: ['lightbulb', 'sparkles'],
  presentation: ['presentation', 'monitor', 'mic'],
  speak: ['mic', 'message-circle', 'volume-2'],
  compare: ['scale', 'columns-2', 'git-compare'],
  metric: ['bar-chart-3', 'trending-up', 'gauge'],
  growth: ['trending-up', 'arrow-up-right', 'line-chart'],
  security: ['shield', 'lock', 'key-round'],
  data: ['database', 'bar-chart-3', 'table'],
  process: ['workflow', 'git-branch', 'arrow-right'],
  time: ['clock', 'calendar', 'hourglass'],
  team: ['users', 'user-check', 'handshake'],
  ai: ['brain', 'sparkles', 'bot', 'cpu'],
  automation: ['bot', 'workflow', 'wand-sparkles', 'cpu'],
  design: ['palette', 'layout-grid', 'layers', 'sparkles'],
  photo: ['image', 'images', 'camera', 'image-sparkles'],
  gallery: ['images', 'layout-grid', 'camera'],
  finance: ['wallet', 'dollar-sign', 'circle-dollar-sign', 'trending-up'],
  roi: ['trending-up', 'circle-dollar-sign', 'piggy-bank'],
  healthcare: ['heart-pulse', 'stethoscope', 'activity'],
  sustainability: ['leaf', 'sprout', 'sun'],
  ecommerce: ['shopping-cart', 'store', 'wallet'],
  mobile: ['smartphone', 'tablet', 'monitor'],
  launch: ['rocket', 'flag', 'milestone'],
  quality: ['award', 'badge-check', 'star', 'shield-check'],
  risk: ['shield-exclamation-point', 'shield', 'activity'],
  global: ['globe', 'compass', 'map-pin'],
};

const VI_SYNONYMS: Record<string, string[]> = {
  'cơ sở dữ liệu': ['database', 'hard-drive', 'storage'],
  'dữ liệu': ['database', 'bar-chart-3', 'table'],
  'máy chủ': ['server', 'cpu', 'hard-drive'],
  'bảo mật': ['shield', 'lock', 'key'],
  'biểu đồ': ['bar-chart-3', 'line-chart', 'pie-chart'],
  'người dùng': ['user', 'users'],
  'quy trình': ['workflow', 'git-branch'],
  'tài liệu': ['file-text', 'book-open'],
  'mạng': ['network', 'globe', 'share-2'],
  'đám mây': ['cloud', 'server'],
  'thời gian': ['clock', 'calendar'],
  'kiểm tra': ['check-circle-2', 'shield-check'],
  'cảnh báo': ['alert-triangle', 'bell'],
  'mã nguồn': ['code-2', 'terminal'],
  'cột mốc': ['flag', 'milestone'],
  'hàng đợi': ['layers', 'list-ordered'],
  'dịch vụ': ['cog', 'box', 'plug'],
  'học tập': ['book-open', 'graduation-cap'],
  'tập trung': ['target', 'crosshair'],
  'ý tưởng': ['lightbulb', 'sparkles'],
  'trình bày': ['presentation', 'mic'],
  'so sánh': ['scale', 'columns-2'],
  'trí tuệ nhân tạo': ['brain', 'sparkles', 'bot', 'cpu'],
  'thiết kế': ['palette', 'layout-grid', 'layers'],
  'hình ảnh': ['image', 'images', 'camera'],
  'tài chính': ['wallet', 'dollar-sign', 'circle-dollar-sign'],
  'y tế': ['heart-pulse', 'stethoscope', 'activity'],
  'môi trường': ['leaf', 'sprout', 'sun'],
  'khách hàng': ['users', 'user-check', 'shopping-cart'],
  'di động': ['smartphone', 'tablet', 'monitor'],
  'ra mắt': ['rocket', 'flag', 'sparkles'],
  'chất lượng': ['award', 'badge-check', 'star'],
  'rủi ro': ['shield-exclamation-point', 'shield'],
  'toàn cầu': ['globe', 'compass', 'map-pin'],
  'lộ trình': ['milestone', 'flag', 'compass'],
};

const ROLE_ICON_MAP: Record<string, string> = {
  database: 'database',
  storage: 'hard-drive',
  server: 'server',
  service: 'cog',
  api: 'plug',
  queue: 'layers',
  actor: 'user',
  person: 'user',
  document: 'file-text',
  milestone: 'flag',
  decision: 'git-branch',
  start: 'play',
  end: 'check-circle-2',
  external: 'globe',
  module: 'box',
  component: 'cpu',
  state: 'circle-dot',
  input: 'log-in',
  output: 'log-out',
  process: 'workflow',
  step: 'workflow',
  hub: 'network',
  spoke: 'share-2',
};

export type IconMetadata = {
  id: string;
  family: 'lucide';
  license: 'ISC';
  tags: string[];
};

export type IconRenderOptions = {
  color?: string;
  strokeWidth?: number;
  style?: 'outline' | 'solid';
  container?: 'none' | 'circle' | 'square' | 'rounded';
  containerFill?: string;
  containerStroke?: string;
  targetId?: string;
  allowOverlapGroup?: string;
};

export const iconCount = Object.keys(iconNodes).length;

export function resolveRoleIcon(role?: string): string {
  if (!role) return 'box';
  return ROLE_ICON_MAP[role] ?? 'box';
}

export function getIconMeta(id: string): IconMetadata | undefined {
  if (!(id in iconNodes)) return undefined;
  return {
    id,
    family: 'lucide',
    license: 'ISC',
    tags: iconTags[id] ?? [],
  };
}

export function searchIcons(query: string, locale: LocaleTag = 'en-US', limit = 24): IconMetadata[] {
  const normalized = query.normalize('NFC').trim().toLowerCase();
  if (!normalized) {
    return Object.keys(iconNodes).slice(0, limit).map((id) => getIconMeta(id)!);
  }
  const boosted = new Set<string>();
  for (const [phrase, targets] of Object.entries(EN_SYNONYMS)) {
    const key = phrase.replaceAll('_', ' ');
    if (key.includes(normalized) || normalized.includes(key)) {
      for (const id of targets) boosted.add(id);
    }
  }
  if (locale === 'vi-VN' || !/^[\u0020-\u007e]+$/u.test(normalized)) {
    for (const [phrase, targets] of Object.entries(VI_SYNONYMS)) {
      if (phrase.includes(normalized) || normalized.includes(phrase)) {
        for (const id of targets) boosted.add(id);
      }
    }
  }
  const tokens = normalized.split(/\s+/u).filter(Boolean);
  const scored: Array<{ id: string; score: number }> = [];
  for (const id of Object.keys(iconNodes)) {
    const tags = iconTags[id] ?? [];
    let score = 0;
    if (boosted.has(id)) score += 100;
    if (id === normalized) score += 120;
    else if (id.startsWith(normalized)) score += 60;
    else if (id.includes(normalized)) score += 40;
    for (const token of tokens) {
      if (id.includes(token)) score += 20;
      if (tags.some((t) => t.toLowerCase() === token)) score += 25;
      else if (tags.some((t) => t.toLowerCase().includes(token))) score += 10;
    }
    if (score > 0) scored.push({ id, score });
  }
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.slice(0, limit).map(({ id }) => getIconMeta(id)!);
}

const fmt = (n: number) => Number(n.toFixed(2));

function transformSvgPathD(d: string, tx: number, ty: number, scale: number): string {
  const out: string[] = [];
  let idx = 0;
  let cmd = '';

  const skipSep = () => {
    while (idx < d.length && /[\s,]/u.test(d[idx]!)) idx += 1;
  };
  const readNum = (): number | undefined => {
    skipSep();
    const rest = d.slice(idx);
    const match = rest.match(/^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/u);
    if (!match) return undefined;
    idx += match[0].length;
    return Number(match[0]);
  };
  const readFlag = (): number | undefined => {
    skipSep();
    const ch = d[idx];
    if (ch !== '0' && ch !== '1') return undefined;
    idx += 1;
    return Number(ch);
  };

  while (idx < d.length) {
    skipSep();
    if (idx >= d.length) break;
    const ch = d[idx]!;
    if (!/[a-zA-Z]/u.test(ch)) break;
    cmd = ch;
    idx += 1;
    if (cmd === 'Z' || cmd === 'z') {
      out.push(cmd);
      continue;
    }
    const isInitialLowerM = cmd === 'm' && out.length === 0;
    out.push(isInitialLowerM ? 'M' : cmd);
    const upper = cmd.toUpperCase();
    let abs = cmd === upper || isInitialLowerM;

    if (upper === 'H') {
      for (;;) {
        const v = readNum();
        if (v === undefined) break;
        out.push(String(fmt((abs ? tx : 0) + v * scale)));
      }
    } else if (upper === 'V') {
      for (;;) {
        const v = readNum();
        if (v === undefined) break;
        out.push(String(fmt((abs ? ty : 0) + v * scale)));
      }
    } else if (upper === 'A') {
      for (;;) {
        const rx = readNum();
        if (rx === undefined) break;
        const ry = readNum() ?? 0;
        const rot = readNum() ?? 0;
        const large = readFlag() ?? 0;
        const sweep = readFlag() ?? 0;
        const x = readNum() ?? 0;
        const y = readNum() ?? 0;
        out.push(
          String(fmt(rx * scale)),
          String(fmt(ry * scale)),
          String(rot),
          String(large),
          String(sweep),
          String(fmt((abs ? tx : 0) + x * scale)),
          String(fmt((abs ? ty : 0) + y * scale)),
        );
      }
    } else {
      const pairs = upper === 'C' ? 3 : upper === 'S' || upper === 'Q' ? 2 : 1;
      let firstPair = true;
      for (;;) {
        const x0 = readNum();
        if (x0 === undefined) break;
        const y0 = readNum() ?? 0;
        if (isInitialLowerM && !firstPair) {
          out.push('l');
          abs = false;
        }
        out.push(String(fmt((abs ? tx : 0) + x0 * scale)), String(fmt((abs ? ty : 0) + y0 * scale)));
        for (let p = 1; p < pairs; p++) {
          const xn = readNum() ?? 0;
          const yn = readNum() ?? 0;
          out.push(String(fmt((abs ? tx : 0) + xn * scale)), String(fmt((abs ? ty : 0) + yn * scale)));
        }
        firstPair = false;
      }
    }
  }
  return out.join(' ');
}

export function iconMarks(
  iconId: string,
  x: number,
  y: number,
  size: number,
  options: IconRenderOptions = {},
): Mark[] {
  const resolvedId = iconId in iconNodes ? iconId : 'box';
  const nodes = iconNodes[resolvedId] ?? [];
  const marks: Mark[] = [];
  const targetId = options.targetId;
  const allowOverlapGroup = options.allowOverlapGroup ?? 'icon';
  const container = options.container ?? 'none';

  if (container !== 'none') {
    const pad = size * 0.28;
    const bx = x - pad;
    const by = y - pad;
    const bSize = size + pad * 2;
    const fill = options.containerFill ?? 'none';
    if (container === 'circle') {
      marks.push({
        kind: 'ellipse', x: bx, y: by, width: bSize, height: bSize, fill,
        stroke: options.containerStroke, strokeWidth: options.containerStroke ? 1.5 : undefined,
        targetId, allowOverlapGroup,
      });
    } else {
      marks.push({
        kind: 'rect', x: bx, y: by, width: bSize, height: bSize,
        radius: container === 'rounded' ? Math.round(bSize * 0.24) : 0,
        fill, stroke: options.containerStroke, strokeWidth: options.containerStroke ? 1.5 : undefined,
        targetId, allowOverlapGroup,
      });
    }
  }

  const scale = size / 24;
  const color = options.color ?? '#0B2545';
  const strokeWidth = Math.max(1.5, (options.strokeWidth ?? 2) * scale);
  const solid = options.style === 'solid';
  const bounds: Rect = { x, y, width: size, height: size };

  for (const [tag, attrs] of nodes) {
    if (tag === 'path' && attrs.d) {
      marks.push({
        kind: 'path',
        d: transformSvgPathD(attrs.d, x, y, scale),
        bounds,
        fill: solid ? color : undefined,
        stroke: color,
        strokeWidth,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        targetId,
        allowOverlapGroup,
      });
    } else if (tag === 'rect') {
      marks.push({
        kind: 'rect',
        x: x + Number(attrs.x ?? 0) * scale,
        y: y + Number(attrs.y ?? 0) * scale,
        width: Math.max(1, Number(attrs.width ?? 0) * scale),
        height: Math.max(1, Number(attrs.height ?? 0) * scale),
        radius: attrs.rx ? Number(attrs.rx) * scale : 0,
        fill: solid ? color : 'none',
        stroke: color,
        strokeWidth,
        targetId,
        allowOverlapGroup,
      });
    } else if (tag === 'circle' || tag === 'ellipse') {
      const cx = x + Number(attrs.cx ?? 12) * scale;
      const cy = y + Number(attrs.cy ?? 12) * scale;
      const rx = Number(attrs.rx ?? attrs.r ?? 1) * scale;
      const ry = Number(attrs.ry ?? attrs.r ?? 1) * scale;
      marks.push({
        kind: 'ellipse',
        x: cx - rx,
        y: cy - ry,
        width: Math.max(1, rx * 2),
        height: Math.max(1, ry * 2),
        fill: solid ? color : 'none',
        stroke: color,
        strokeWidth,
        targetId,
        allowOverlapGroup,
      });
    } else if (tag === 'line') {
      marks.push({
        kind: 'line',
        x1: x + Number(attrs.x1 ?? 0) * scale,
        y1: y + Number(attrs.y1 ?? 0) * scale,
        x2: x + Number(attrs.x2 ?? 0) * scale,
        y2: y + Number(attrs.y2 ?? 0) * scale,
        stroke: color,
        strokeWidth,
        strokeLinecap: 'round',
        targetId,
        allowOverlapGroup,
      });
    } else if ((tag === 'polyline' || tag === 'polygon') && attrs.points) {
      const coords = attrs.points.trim().split(/[\s,]+/u).map(Number);
      const pts: Array<readonly [number, number]> = [];
      for (let i = 0; i + 1 < coords.length; i += 2) {
        pts.push([x + coords[i]! * scale, y + coords[i + 1]! * scale]);
      }
      if (tag === 'polygon' && pts.length >= 3) {
        marks.push({
          kind: 'polygon',
          points: pts,
          fill: solid ? color : 'none',
          stroke: color,
          strokeWidth,
          targetId,
          allowOverlapGroup,
        });
      } else if (pts.length >= 2) {
        const d = pts.map(([px, py], idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(px)} ${fmt(py)}`).join(' ');
        marks.push({
          kind: 'path',
          d,
          bounds,
          stroke: color,
          strokeWidth,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          targetId,
          allowOverlapGroup,
        });
      }
    }
  }
  return marks;
}
