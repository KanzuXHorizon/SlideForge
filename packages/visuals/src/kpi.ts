import type { LocaleTag, Slide } from '@slideforge/contracts';
import { measureText, wrapMeasuredText, type FontWeight } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { formatMeasure, makeText, surfaceBox, surfaceFill, type SlideThemeSpec } from './shared.js';

type Metric = NonNullable<NonNullable<Slide['visualData']>['metrics']>[number];
type MetricField = { text: string; size: number; weight: FontWeight; fill: string; gap: number };

function metricCopy(metric: Metric, width: number, locale: LocaleTag, hero: boolean, theme: SlideThemeSpec) {
  const value = formatMeasure(locale, metric.value, metric.unit);
  const sizes = hero ? [84, 64, 48, 40] : [62, 54, 46, 38];
  const valueSize = sizes.find((size) => measureText(value, size, 700).width <= width) ?? sizes.at(-1)!;
  const fields: MetricField[] = [
    { text: metric.label, size: 26, weight: 700, fill: theme.muted, gap: 6 },
    { text: value, size: valueSize, weight: 700, fill: theme.ink, gap: 8 },
    { text: metric.delta ?? '', size: 22, weight: 600, fill: theme.ink, gap: 1 },
    { text: metric.context ?? '', size: 22, weight: 400, fill: theme.muted, gap: 0 },
  ];
  return fields.map((field) => ({
    ...field, lines: field.text.trim() ? wrapMeasuredText(field.text, width, field.size, field.weight) : [],
  }));
}

export function compileKpiGrid(slide: Slide, slot: Rect, locale: LocaleTag, single: boolean, theme: SlideThemeSpec): Mark[] {
  const metrics = slide.visualData?.metrics ?? slide.rows;
  if (!metrics.length) return [];
  const hero = single && metrics.length === 1;
  const columnLimit = slot.width >= 1320 && metrics.length > 6 ? 4 : slot.width >= 900 ? 3 : 2;
  const columns = Math.min(metrics.length, columnLimit);
  const gap = 24;
  const width = Math.min(metrics.length === 1 ? 720 : Infinity, (slot.width - (columns - 1) * gap) / columns);
  const backgroundFill = surfaceFill(theme);
  const marks: Mark[] = [];
  let y = slot.y + 24;
  for (let start = 0; start < metrics.length; start += columns) {
    const row = metrics.slice(start, start + columns).map((metric) => metricCopy(metric, width - 48, locale, hero, theme));
    const text: Mark[] = [];
    let top = y + 20;
    for (const [index, reference] of row[0]!.entries()) {
      const fields = row.map((metric) => metric[index]!);
      const count = Math.max(...fields.map(({ lines }) => lines.length));
      if (!count) continue;
      const size = Math.max(...fields.map((field) => field.size));
      const lineHeight = Math.ceil(size * 1.22);
      for (const [column, field] of fields.entries()) {
        for (const [line, value] of field.lines.entries()) {
          text.push(makeText(value, slot.x + column * (width + gap) + 24, top + size + line * lineHeight,
            field.size, { weight: field.weight, tabularNums: index === 1 || index === 2, fill: field.fill, backgroundFill, targetId: 'kpi' }));
        }
      }
      top += count * lineHeight + reference.gap;
    }
    const height = top - y + 16;
    marks.push(...row.map((_, column) => surfaceBox({ x: slot.x + column * (width + gap), y, width, height }, theme, 'kpi')), ...text);
    y += height + gap;
  }
  return marks;
}
