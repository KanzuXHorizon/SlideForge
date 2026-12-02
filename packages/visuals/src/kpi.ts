import type { LocaleTag, Slide } from '@slideforge/contracts';
import { measureText, wcagContrastRatio, wrapMeasuredText, type FontWeight } from '@slideforge/design-tokens';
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

function metricCopy(metric: Metric, width: number, locale: LocaleTag, hero: boolean, compact: boolean, theme: SlideThemeSpec) {
  const value = formatMetricValue(locale, metric);
  const isHero = hero || metric.emphasis === 'hero';
  const sizes = isHero
    ? (compact ? [64, 56, 48, 40] : [84, 68, 56, 44])
    : (compact ? [52, 46, 40, 34] : [62, 54, 46, 38]);
  const valueSize = sizes.find((size) => measureText(value, size, 700).width <= width) ?? sizes.at(-1)!;
  const baselineText = metric.baselineValue !== undefined
    ? `${metric.baselineLabel ? `${metric.baselineLabel}: ` : ''}${formatMeasure(locale, metric.baselineValue, metric.unit)} →`
    : '';
  const targetPrefix = metric.targetLabel ? `${metric.targetLabel} · ` : '';
  const subText = [targetPrefix + (metric.delta ?? ''), metric.context ?? ''].filter((s) => s.trim()).join(' · ');
  const labelReserve = metric.kind ? 148 : 0;
  const labelMaxW = Math.max(140, width - labelReserve);
  const valueFill = isHero && wcagContrastRatio(theme.accent, surfaceFill(theme)) >= 3.0 ? theme.accent : theme.ink;
  const fields: Array<MetricField & { maxW: number }> = [
    { text: metric.label, size: compact ? 24 : 26, weight: 700, fill: theme.muted, gap: compact ? 4 : 6, maxW: labelMaxW },
    { text: baselineText, size: 20, weight: 600, fill: theme.muted, gap: 2, maxW: width },
    { text: value, size: valueSize, weight: 700, fill: valueFill, gap: compact ? 4 : 8, maxW: width },
    { text: compact ? subText : (metric.delta ?? ''), size: compact ? 20 : 22, weight: 600, fill: theme.ink, gap: compact ? 0 : 1, maxW: width },
    { text: compact ? '' : (metric.context ?? ''), size: 22, weight: 400, fill: theme.muted, gap: 0, maxW: width },
  ];
  return fields.map((field) => ({
    ...field,
    lines: field.text.trim() ? wrapMeasuredText(field.text, field.maxW, field.size, field.weight) : [],
  }));
}

export function compileKpiGrid(slide: Slide, slot: Rect, locale: LocaleTag, single: boolean, theme: SlideThemeSpec): Mark[] {
  const metrics = slide.visualData?.metrics ?? slide.rows;
  if (!metrics.length) return [];
  const hasTable = Boolean(slide.visualData?.table && slide.visualData.table.headers.length && slide.visualData.table.rows.length);
  const hero = single && metrics.length === 1;
  const columnLimit = slot.width >= 1320 && metrics.length > 6 ? 4 : slot.width >= 900 ? 3 : 2;
  const columns = Math.min(metrics.length, columnLimit);
  const gap = 24;
  const width = Math.min(metrics.length === 1 ? 720 : Infinity, (slot.width - (columns - 1) * gap) / columns);
  const backgroundFill = surfaceFill(theme);
  const marks: Mark[] = [];
  let y = slot.y + (hasTable ? 12 : 24);
  for (let start = 0; start < metrics.length; start += columns) {
    const slice = metrics.slice(start, start + columns);
    const row = slice.map((metric) => metricCopy(metric as Metric, width - 48, locale, hero, hasTable, theme));
    const text: Mark[] = [];
    let top = y + (hasTable ? 14 : 20);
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
    const height = top - y + (hasTable ? 12 : 16);
    slice.forEach((metric, column) => {
      const cx = slot.x + column * (width + gap);
      const m = metric as Metric;
      marks.push(surfaceBox({ x: cx, y, width, height }, theme, 'kpi'));
      if (m.emphasis === 'hero') {
        const insetX = theme.surfaceStyle === 'swiss-sharp' ? 0 : Math.min(12, Math.floor(theme.radius * 0.6));
        marks.push({ kind: 'rect', x: cx + insetX, y, width: width - insetX * 2, height: 5, radius: 0, fill: theme.accent, targetId: 'kpi' });
      }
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
