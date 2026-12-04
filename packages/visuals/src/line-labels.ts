import { measureText, wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { makeText, type SlideThemeSpec } from './shared.js';

const size = 22;
const lineHeight = 29;
const metricSize = 32;
type Endpoint = { text: string; y: number; current: boolean; color?: string; metric?: { text: string; sharedKey: string } };

export function endpointGutter(labels: string[], available: number, metric?: string): number {
  if (!labels.length) return 0;
  const metricWidth = metric ? measureText(metric, metricSize, 700).width : 0;
  return Math.min(available * 0.34, Math.ceil(Math.max(metricWidth, ...labels.map((label) => measureText(label, size, 600).width))) + 42);
}

export function endpointMarks(endpoints: Endpoint[], plot: Rect, width: number, theme: SlideThemeSpec, background: string): Mark[] {
  if (!endpoints.length) return [];
  const blocks = endpoints.toSorted((a, b) => a.y - b.y).map((point) => {
    const valueSize = point.metric && measureText(point.metric.text, metricSize, 700).width <= width - 34 ? metricSize : size;
    const values = point.metric ? wrapMeasuredText(point.metric.text, width - 34, valueSize, 700) : [];
    const lines = wrapMeasuredText(point.text, width - 34, size, 600);
    const valueHeight = values.length * (valueSize + 8);
    return { ...point, lines, values, valueSize, valueHeight, reserved: valueHeight + lines.length * lineHeight + 8 };
  });
  const height = blocks.reduce((total, { reserved }) => total + reserved, 0);
  let next = plot.y + (endpoints.some(({ metric }) => metric) ? metricSize : size);
  let remaining = height;
  const right = plot.x + plot.width;
  const floor = Math.max(plot.y + plot.height + 6, next + height);
  return blocks.flatMap(({ y, current, lines, color, metric, values, valueSize, valueHeight, reserved }): Mark[] => {
    const baseline = Math.max(next, Math.min(y + 6, floor - remaining));
    next = baseline + reserved;
    remaining -= reserved;
    const targetId = 'chart';
    const marks: Mark[] = values.map((text, index) => ({
      ...makeText(text, right + 25, baseline + index * (valueSize + 8), valueSize, {
        weight: 700, tabularNums: true, fill: color ?? theme.ink, backgroundFill: background, targetId,
      }),
      ...(values.length === 1 && metric && { sharedKey: metric.sharedKey }),
    }));
    marks.push(...lines.map((text, index) => makeText(text, right + 25, baseline + valueHeight + index * lineHeight, size, {
      weight: 600, fill: metric ? theme.ink : color ?? theme.ink, backgroundFill: background, targetId,
    })));
    if (current) marks.unshift({ kind: 'line', x1: right + 8, y1: y, x2: right + 20, y2: baseline - 7,
      stroke: color ?? theme.muted, strokeWidth: 1, targetId: 'chart' });
    return marks;
  });
}
