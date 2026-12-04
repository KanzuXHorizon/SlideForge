import type { LocaleTag, Slide } from '@slideforge/contracts';
import { namedChartData } from '@slideforge/contracts';
import { measureText, resolveSlideTheme, wcagContrastRatio, type FontFamily, type FontWeight, type SlideThemeSpec } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';

export type { SlideThemeSpec };
export { resolveSlideTheme };

export function contrastTextFor(backgroundHex: string): string {
  const light = wcagContrastRatio(backgroundHex, '#FFFFFF');
  const dark = wcagContrastRatio(backgroundHex, '#0B1220');
  return light >= dark ? '#FFFFFF' : '#0B1220';
}

export const PALETTE = {
  paper: '#F8F9FA',
  card: '#EEF2F6',
  cardBorder: '#CBD5E1',
  navy: '#192C48',
  navyText: '#FFFFFF',
  navyMuted: '#D9E4F1',
  ink: '#0B2545',
  muted: '#475569',
  accent: '#A83C08',
  accentSoft: '#F5E3D7',
  blue: '#155B98',
  blueSoft: '#DBEAFE',
  green: '#166534',
  greenSoft: '#DCFCE7',
  violet: '#6D28D9',
  teal: '#0F766E',
  grid: '#CBD5E1',
  series: ['#A83C08', '#155B98', '#166534', '#6D28D9', '#0F766E', '#9F1239'],
} as const;

export function formatNum(locale: LocaleTag, value: number, decimals = 1): string {
  const fixed = Number.isInteger(value) ? 0 : decimals;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: fixed }).format(value);
}

export function formatPercentPoints(locale: LocaleTag, points: number, fractionDigits = 2): string {
  const small = points !== 0 && Math.abs(points) < 10 ** -fractionDigits;
  return new Intl.NumberFormat(locale, small
    ? { style: 'percent', notation: 'scientific', maximumSignificantDigits: 12 }
    : { style: 'percent', maximumFractionDigits: fractionDigits }).format(points / 100);
}

export function formatMeasure(locale: LocaleTag, value: number, unit = ''): string {
  const suffix = unit.trim();
  if (suffix === '%') return formatPercentPoints(locale, value);
  const number = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 12,
    notation: value !== 0 && Math.abs(value) < 0.01 ? 'scientific' : 'standard',
  }).format(value);
  if (suffix === 'n') return `n = ${number}`;
  if (suffix.startsWith(':') || suffix.startsWith('/') || suffix.startsWith('%')) return `${number}${suffix}`;
  return suffix ? `${number} ${suffix}` : number;
}

export function truncateToWidth(
  text: string,
  maxWidth: number,
  size: number,
  weight: FontWeight = 400,
  family: FontFamily = 'sans',
): string {
  const normalized = text.normalize('NFC').trim();
  if (!normalized || measureText(normalized, size, weight, family).width <= maxWidth) return normalized;
  const chars = [...normalized];
  let out = '';
  for (const ch of chars) {
    if (measureText(out + ch + '…', size, weight, family).width > maxWidth) break;
    out += ch;
  }
  return (out.trimEnd() || chars[0] || '') + '…';
}

export function slideMotionTargets(slide: Slide): Set<string> {
  const out = new Set<string>();
  for (const track of slide.motion?.tracks ?? []) out.add(track.targetId);
  for (const key of slide.transition?.sharedKeys ?? []) out.add(key);
  return out;
}

export function hasPrefixedTarget(targets: ReadonlySet<string>, prefix: string): boolean {
  for (const target of targets) {
    if (target.startsWith(prefix)) return true;
  }
  return false;
}

export function makeText(
  text: string,
  x: number,
  baselineY: number,
  size: number,
  options: {
    weight?: FontWeight;
    fontFamily?: FontFamily;
    letterSpacing?: number;
    tabularNums?: boolean;
    fill?: string;
    backgroundFill?: string;
    align?: 'start' | 'middle' | 'end';
    maxWidth?: number;
    targetId?: string;
    allowOverlapGroup?: string;
    textRole?: 'cover' | 'heading' | 'body' | 'chart' | 'reference';
  } = {},
): Extract<Mark, { kind: 'text' }> {
  const weight = options.weight ?? 400;
  const fontFamily = options.fontFamily ?? 'sans';
  const align = options.align ?? 'start';
  const normalized = text.normalize('NFC');
  const content = options.maxWidth ? truncateToWidth(normalized, options.maxWidth, size, weight, fontFamily) : normalized;
  const measured = measureText(content || ' ', size, weight, fontFamily);
  const left = align === 'end'
    ? x - measured.advance + measured.left
    : align === 'middle'
      ? x - measured.width / 2
      : x;
  const drawX = align === 'start' ? x - measured.left : x;
  return {
    kind: 'text',
    x: drawX,
    y: baselineY,
    text: content,
    ...(content !== normalized.trim() && options.maxWidth ? { truncated: true } : {}),
    size,
    weight,
    ...(fontFamily !== 'sans' ? { fontFamily } : {}),
    ...(options.letterSpacing ? { letterSpacing: options.letterSpacing } : {}),
    ...(options.tabularNums ? { tabularNums: true } : {}),
    align,
    fill: options.fill ?? PALETTE.ink,
    backgroundFill: options.backgroundFill ?? PALETTE.paper,
    textRole: options.textRole ?? 'chart',
    targetId: options.targetId,
    allowOverlapGroup: options.allowOverlapGroup,
    bounds: {
      x: left,
      y: baselineY + measured.top,
      width: Math.max(1, measured.width),
      height: Math.max(1, measured.height),
    },
  };
}

export function wrapTextLines(
  text: string,
  x: number,
  firstBaseline: number,
  maxWidth: number,
  size: number,
  lineHeight: number,
  maxLines: number,
  options: Omit<NonNullable<Parameters<typeof makeText>[4]>, 'maxWidth'> = {},
): Mark[] {
  const words = text.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  const weight = options.weight ?? 400;
  const fontFamily = options.fontFamily ?? 'sans';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measureText(candidate, size, weight, fontFamily).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  const clipped = lines.join(' ') !== words.join(' ');
  return lines.map((entry, idx) => {
    const mark = makeText(entry, x, firstBaseline + idx * lineHeight, size, {
      ...options, maxWidth: idx === maxLines - 1 ? maxWidth : undefined,
    });
    return clipped && idx === lines.length - 1 && mark.kind === 'text' ? { ...mark, truncated: true } : mark;
  });
}

export function extractCategoriesAndSeries(slide: Slide, locale: LocaleTag) {
  const named = namedChartData(slide);
  if (named) return named;
  if (slide.rows.length) {
    return {
      categories: slide.rows.map((r) => r.label),
      series: [{ name: locale === 'vi-VN' ? 'Giá trị' : 'Value', values: slide.rows.map((r) => r.value) }],
    };
  }
  return { categories: [], series: [] };
}

export function panelBox(
  slot: Rect,
  fill: string = PALETTE.card,
  radius = 16,
  targetId?: string,
  stroke: string = PALETTE.cardBorder,
): Mark {
  return {
    kind: 'rect',
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    radius,
    fill,
    stroke,
    strokeWidth: 1.5,
    targetId,
  };
}

export function surfaceFill(theme: SlideThemeSpec): string {
  return theme.surfaceStyle === 'open' ? theme.background : theme.surface;
}

export function plotBox(
  slot: Rect,
  theme: SlideThemeSpec,
  slide: Pick<Slide, 'chartStyle'>,
  targetId = 'chart',
): { bg: string; marks: Mark[] } {
  const mode = slide.chartStyle?.container ?? theme.plotStyle;
  if (mode === 'open') return { bg: theme.background, marks: [] };
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  return {
    bg: theme.surface,
    marks: [panelBox(slot, theme.surface, radius, targetId, theme.border)],
  };
}

export function surfaceBox(slot: Rect, theme: SlideThemeSpec, targetId?: string): Mark {
  if (theme.surfaceStyle === 'open') {
    return {
      kind: 'rect',
      x: slot.x,
      y: slot.y,
      width: slot.width,
      height: 2,
      radius: 0,
      fill: theme.border,
      targetId,
    };
  }
  return {
    kind: 'rect',
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius,
    fill: theme.surface,
    stroke: theme.border,
    strokeWidth: theme.surfaceStyle === 'elevated' ? 1.5 : 1.25,
    targetId,
  };
}
