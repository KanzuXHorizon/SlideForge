import type { LocaleTag, Slide } from '@slideforge/contracts';
import { measureText, wrapMeasuredText, type FontWeight } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { contrastTextFor, formatMeasure, makeText, surfaceBox, surfaceFill, type SlideThemeSpec } from './shared.js';
import { compileTable } from './tables.js';

type Metric = NonNullable<NonNullable<Slide['visualData']>['metrics']>[number];
type MetricField = { text: string; size: number; weight: FontWeight; fill: string; gap: number };

const COMPARATOR_GLYPH: Record<NonNullable<Metric['comparator']>, string> = {
  '<=': '≤ ',
  '>=': '≥ ',
  '=': '= ',
  '<': '< ',
  '>': '> ',
  '≈': '≈ ',
};

function kindBadgeLabel(kind: NonNullable<Metric['kind']>, locale: LocaleTag): string {
  const vi = locale === 'vi-VN';
  switch (kind) {
    case 'target': return vi ? 'MỤC TIÊU' : 'TARGET';
    case 'actual': return vi ? 'THỰC ĐO' : 'ACTUAL';
    case 'baseline': return vi ? 'NỀN TẢNG' : 'BASELINE';
    case 'estimate': return vi ? 'ƯỚC TÍNH' : 'ESTIMATE';
  }
}

function formatMetricValue(locale: LocaleTag, metric: Metric): string {
  const base = formatMeasure(locale, metric.value, metric.unit);
  const prefix = metric.comparator ? COMPARATOR_GLYPH[metric.comparator] : '';
  return `${prefix}${base}`;
}

function metricTargetDetail(metric: Metric): string {
  return [metric.targetLabel, metric.delta].map((text) => text?.trim()).filter(Boolean).join(' · ');
}

function hasMetricDetail(metric: Metric): boolean {
  return Boolean(metric.targetLabel?.trim() || metric.context?.trim() || metric.delta?.trim() || metric.baselineValue !== undefined);
}

function metricCopy(metric: Metric, width: number, locale: LocaleTag, hero: boolean, compact: boolean, theme: SlideThemeSpec) {
  const value = formatMetricValue(locale, metric);
  const isHero = hero || metric.emphasis === 'hero';
  const sizes = isHero
    ? (compact ? [64, 56, 48, 40] : [84, 68, 56, 44])
    : (compact ? [52, 46, 40, 34] : [72, 62, 52, 42]);
  const valueSize = sizes.find((size) => measureText(value, size, 700).width <= width) ?? sizes.at(-1)!;
  const baselineText = metric.baselineValue !== undefined
    ? `${metric.baselineLabel ? `${metric.baselineLabel}: ` : ''}${formatMeasure(locale, metric.baselineValue, metric.unit)} →`
    : '';
  const targetDetail = metricTargetDetail(metric);
  const subText = [targetDetail, metric.context?.trim()].filter(Boolean).join(' · ');
  const labelReserve = metric.kind ? 148 : 0;
  const labelMaxW = Math.max(140, width - labelReserve);
  const valueFill = isHero ? theme.accentAccessible : theme.ink;
  const fields: Array<MetricField & { maxW: number }> = [
    { text: metric.label, size: compact ? 24 : 26, weight: 700, fill: theme.muted, gap: compact ? 4 : 6, maxW: labelMaxW },
    { text: baselineText, size: 20, weight: 600, fill: theme.muted, gap: 2, maxW: width },
    { text: value, size: valueSize, weight: 700, fill: valueFill, gap: compact ? 4 : 8, maxW: width },
    { text: compact ? subText : targetDetail, size: compact ? 20 : 22, weight: 600, fill: theme.ink, gap: compact ? 0 : 1, maxW: width },
    { text: compact ? '' : (metric.context ?? ''), size: 22, weight: 400, fill: theme.muted, gap: 0, maxW: width },
  ];
  return fields.map((field) => ({
    ...field,
    lines: field.text.trim() ? wrapMeasuredText(field.text, field.maxW, field.size, field.weight) : [],
  }));
}

function compileHeroSingleKpi(
  metric: Metric,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec,
  sharedValueKey?: string,
): Mark[] {
  const value = formatMetricValue(locale, metric);
  const bg = surfaceFill(theme);
  const hasDetail = hasMetricDetail(metric);
  const marks: Mark[] = [];

  if (slot.width >= 960 && hasDetail) {
    const heroH = Math.min(390, Math.max(260, Math.round(slot.height * 0.58)));
    const y = slot.y + Math.min(34, Math.max(20, Math.round((slot.height - heroH) * 0.25)));
    const leftW = Math.round(slot.width * 0.44);
    const rightX = slot.x + leftW + 56;
    const rightW = Math.max(240, slot.width - leftW - 96);
    const numSizes = [116, 100, 84, 70, 56, 44];
    const numSize = numSizes.find((s) => measureText(value, s, 700).width <= leftW - 72) ?? 44;

    marks.push(surfaceBox({ x: slot.x, y, width: slot.width, height: heroH }, theme, 'kpi'));
    const insetX = theme.surfaceStyle === 'swiss-sharp' ? 0 : Math.min(12, Math.floor(theme.radius * 0.6));
    marks.push({ kind: 'rect', x: slot.x + insetX, y, width: slot.width - insetX * 2, height: 6, radius: 0, fill: theme.accent, targetId: 'kpi' });
    marks.push({ kind: 'line', x1: slot.x + leftW + 16, y1: y + 36, x2: slot.x + leftW + 16, y2: y + heroH - 36, stroke: theme.border, strokeWidth: 1.5, targetId: 'kpi' });

    const labelLines = wrapMeasuredText(metric.label, leftW - 72 - (metric.kind ? 148 : 0), 26, 700).slice(0, 2);
    const leftBlockH = labelLines.length * 32 + 18 + Math.round(numSize * 1.1);
    let ly = y + Math.max(44, Math.round((heroH - leftBlockH) / 2)) + 26;
    for (const line of labelLines) {
      marks.push(makeText(line, slot.x + 36, ly, 26, { weight: 700, fill: theme.muted, backgroundFill: bg, targetId: 'kpi' }));
      ly += 32;
    }
    marks.push({ ...makeText(value, slot.x + 36, ly + numSize + 4, numSize, {
      weight: 700, tabularNums: true, fill: theme.accentAccessible, backgroundFill: bg, targetId: 'kpi',
    }), ...(sharedValueKey && { sharedKey: sharedValueKey }) });

    if (metric.kind) {
      const badge = kindBadgeLabel(metric.kind, locale);
      const pillFill = metric.kind === 'target' ? theme.accent : theme.surfaceAlt;
      const pillInk = contrastTextFor(pillFill);
      const bw = Math.min(144, Math.max(88, Math.ceil(measureText(badge, 20, 700).width) + 24));
      const bx = slot.x + leftW - 24 - bw;
      const by = y + 28;
      marks.push({
        kind: 'rect', x: bx, y: by, width: bw, height: 32,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 16,
        fill: pillFill, stroke: metric.kind === 'target' ? undefined : theme.border, strokeWidth: 1, targetId: 'kpi',
      });
      marks.push(makeText(badge, bx + bw / 2, by + 23, 20, {
        align: 'middle', weight: 700, maxWidth: bw - 12, fill: pillInk, backgroundFill: pillFill, targetId: 'kpi',
      }));
    }

    const baselineText = metric.baselineValue !== undefined
      ? `${metric.baselineLabel ? `${metric.baselineLabel}: ` : ''}${formatMeasure(locale, metric.baselineValue, metric.unit)} →`
      : '';
    const detailLines: Array<{ text: string; size: number; weight: FontWeight; fill: string; gap: number }> = [];
    if (baselineText) detailLines.push({ text: baselineText, size: 24, weight: 600, fill: theme.muted, gap: 10 });
    const targetDetail = metricTargetDetail(metric);
    if (targetDetail) {
      for (const line of wrapMeasuredText(targetDetail, rightW, 32, 700)) {
        detailLines.push({ text: line, size: 32, weight: 700, fill: theme.ink, gap: 8 });
      }
    }
    if (metric.context?.trim()) {
      const hasPrimaryLine = Boolean(targetDetail);
      const ctxSize = hasPrimaryLine ? 26 : 30;
      const ctxFill = hasPrimaryLine ? theme.muted : theme.ink;
      const ctxWeight: FontWeight = hasPrimaryLine ? 400 : 600;
      for (const line of wrapMeasuredText(metric.context.trim(), rightW, ctxSize, ctxWeight).slice(0, 4)) {
        detailLines.push({ text: line, size: ctxSize, weight: ctxWeight, fill: ctxFill, gap: 8 });
      }
    }
    const rightTotalH = detailLines.reduce((sum, item) => sum + Math.round(item.size * 1.25) + item.gap, 0);
    let ry = y + Math.max(48, Math.round((heroH - rightTotalH) / 2)) + 24;
    for (const item of detailLines) {
      marks.push(makeText(item.text, rightX, ry, item.size, {
        weight: item.weight, fill: item.fill, maxWidth: rightW, backgroundFill: bg, targetId: 'kpi',
      }));
      ry += Math.round(item.size * 1.25) + item.gap;
    }
    return marks;
  }

  const cardW = Math.min(960, slot.width);
  const cx = slot.x + Math.round((slot.width - cardW) / 2);
  const heroH = Math.min(380, Math.max(260, Math.round(slot.height * 0.64)));
  const y = slot.y + Math.min(34, Math.max(20, Math.round((slot.height - heroH) * 0.25)));
  const numSizes = [112, 96, 82, 68, 54, 44];
  const numSize = numSizes.find((s) => measureText(value, s, 700).width <= cardW - 96) ?? 44;
  marks.push(surfaceBox({ x: cx, y, width: cardW, height: heroH }, theme, 'kpi'));
  marks.push(makeText(metric.label, cx + cardW / 2, y + 72, 26, {
    align: 'middle', weight: 700, maxWidth: cardW - 72, fill: theme.muted, backgroundFill: bg, targetId: 'kpi',
  }));
  marks.push({ ...makeText(value, cx + cardW / 2, y + 72 + numSize + 24, numSize, {
    align: 'middle', weight: 700, tabularNums: true, fill: theme.accentAccessible, backgroundFill: bg, targetId: 'kpi',
  }), ...(sharedValueKey && { sharedKey: sharedValueKey }) });
  if (metric.kind) {
    marks.push(makeText(kindBadgeLabel(metric.kind, locale), cx + cardW / 2, y + 72 + numSize + 64, 22, {
      align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'kpi',
    }));
  }
  return marks;
}

const COMPARATOR_INFER_RE = /(?:^|\s)(<=|>=|≤|≥|≈|<|>)\s*(?=\d)/u;
const COMPARATOR_CHAR_MAP: Record<string, NonNullable<Metric['comparator']>> = { '≤': '<=', '≥': '>=' };

function enrichMetricComparator(slide: Slide, idx: number, metric: Metric): Metric {
  if (metric.comparator) return metric;
  const src = slide.items?.[idx];
  const matched = `${src?.badge ?? ''} ${src?.title ?? ''} ${src?.body ?? ''}`.match(COMPARATOR_INFER_RE);
  if (!matched) return metric;
  const raw = matched[1]!;
  return { ...metric, comparator: COMPARATOR_CHAR_MAP[raw] ?? (raw as NonNullable<Metric['comparator']>) };
}

export function compileKpiGrid(
  slide: Slide, slot: Rect, locale: LocaleTag, single: boolean, theme: SlideThemeSpec, sharedValueKey?: string,
): Mark[] {
  const rawMetrics = slide.visualData?.metrics ?? slide.rows;
  if (!rawMetrics.length) return [];
  const metrics = rawMetrics.map((m, idx) => enrichMetricComparator(slide, idx, m as Metric));
  const hasTable = Boolean(slide.visualData?.table && slide.visualData.table.headers.length && slide.visualData.table.rows.length);
  const hero = single && metrics.length === 1;
  if (hero && !hasTable && (slot.width >= 960 || !hasMetricDetail(metrics[0]!))) {
    return compileHeroSingleKpi(metrics[0]!, slot, locale, theme, sharedValueKey);
  }
  const columnLimit = slot.width >= 1320 && metrics.length > 6 ? 4 : slot.width >= 900 ? 3 : 2;
  const columns = Math.min(metrics.length, columnLimit);
  const gap = 24;
  const width = Math.min(metrics.length === 1 ? 720 : Infinity, (slot.width - (columns - 1) * gap) / columns);
  const backgroundFill = surfaceFill(theme);
  const rowsData: Array<{
    slice: ReadonlyArray<typeof metrics[number]>;
    parsed: ReturnType<typeof metricCopy>[];
    height: number;
  }> = [];
  const spacious = !hasTable && metrics.length <= columns;
  for (let start = 0; start < metrics.length; start += columns) {
    const slice = metrics.slice(start, start + columns);
    const parsed = slice.map((metric) => metricCopy(metric as Metric, width - 48, locale, hero, hasTable, theme));
    let top = hasTable ? 14 : spacious ? 38 : 26;
    for (const [index, reference] of parsed[0]!.entries()) {
      const fields = parsed.map((metric) => metric[index]!);
      const count = Math.max(...fields.map(({ lines }) => lines.length));
      if (!count) continue;
      const size = Math.max(...fields.map((field) => field.size));
      const lineHeight = Math.ceil(size * 1.22);
      top += count * lineHeight + reference.gap;
    }
    rowsData.push({ slice, parsed, height: top + (hasTable ? 12 : spacious ? 34 : 20) });
  }

  const marks: Mark[] = [];
  let y = slot.y + (hasTable ? 12 : 24);

  for (const { slice, parsed: row, height } of rowsData) {
    const text: Mark[] = [];
    let top = y + (hasTable ? 14 : spacious ? 38 : 26);
    for (const [index, reference] of row[0]!.entries()) {
      const fields = row.map((metric) => metric[index]!);
      const count = Math.max(...fields.map(({ lines }) => lines.length));
      if (!count) continue;
      const size = Math.max(...fields.map((field) => field.size));
      const lineHeight = Math.ceil(size * 1.22);
      for (const [column, field] of fields.entries()) {
        for (const [line, value] of field.lines.entries()) {
          text.push(makeText(value, slot.x + column * (width + gap) + 24, top + size + line * lineHeight,
            field.size, {
              weight: field.weight,
              tabularNums: index === 1 || index === 2 || index === 3,
              fill: field.fill,
              backgroundFill,
              targetId: 'kpi',
            }));
        }
      }
      top += count * lineHeight + reference.gap;
    }
    slice.forEach((metric, column) => {
      const cx = slot.x + column * (width + gap);
      const m = metric as Metric;
      marks.push(surfaceBox({ x: cx, y, width, height }, theme, 'kpi'));
      const insetX = theme.surfaceStyle === 'swiss-sharp' ? 0 : Math.min(12, Math.floor(theme.radius * 0.6));
      marks.push({
        kind: 'rect', x: cx + insetX, y, width: width - insetX * 2,
        height: m.emphasis === 'hero' ? 5 : 3, radius: 0,
        fill: m.emphasis === 'hero' ? theme.accent : theme.border, targetId: 'kpi',
      });
      if (m.kind) {
        const badge = kindBadgeLabel(m.kind, locale);
        const pillFill = m.kind === 'target' ? (m.emphasis === 'hero' ? theme.accent : theme.accentSoft) : theme.surfaceAlt;
        const pillInk = contrastTextFor(pillFill);
        const bw = Math.min(136, Math.max(84, Math.ceil(measureText(badge, 20, 700).width) + 24));
        const bx = cx + width - 20 - bw;
        const by = y + (hasTable ? 14 : 18);
        marks.push({
          kind: 'rect', x: bx, y: by, width: bw, height: 32,
          radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 16,
          fill: pillFill, stroke: m.kind === 'target' ? undefined : theme.border, strokeWidth: 1,
          targetId: 'kpi',
        });
        marks.push(makeText(badge, bx + bw / 2, by + 23, 20, {
          align: 'middle', weight: 700, maxWidth: bw - 12, fill: pillInk, backgroundFill: pillFill, targetId: 'kpi',
        }));
      }
    });
    marks.push(...text);
    y += height + gap;
  }

  if (hasTable) {
    const remainingH = slot.y + slot.height - y;
    if (remainingH >= 160) {
      marks.push(...compileTable(slide, { x: slot.x, y, width: slot.width, height: remainingH }, locale, theme));
    }
  }
  return marks;
}
