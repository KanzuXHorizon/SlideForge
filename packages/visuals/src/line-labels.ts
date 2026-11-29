import { measureText, wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { makeText, type SlideThemeSpec } from './shared.js';

const size = 22;
const lineHeight = 29;
type Endpoint = { text: string; y: number; current: boolean };

export function endpointGutter(labels: string[], available: number): number {
  if (!labels.length) return 0;
  return Math.min(available * 0.34, Math.ceil(Math.max(...labels.map((label) => measureText(label, size, 600).width))) + 42);
}

export function endpointMarks(endpoints: Endpoint[], plot: Rect, width: number, theme: SlideThemeSpec, background: string): Mark[] {
  if (!endpoints.length) return [];
  const blocks = endpoints.toSorted((a, b) => a.y - b.y).map((point) => ({
    ...point, lines: wrapMeasuredText(point.text, width - 34, size, 600),
  }));
  const height = blocks.reduce((total, { lines }) => total + lines.length * lineHeight + 8, 0);
  let next = plot.y + size;
  let remaining = height;
  const right = plot.x + plot.width;
  const floor = Math.max(plot.y + plot.height + 6, next + height);
  return blocks.flatMap(({ y, current, lines }): Mark[] => {
    const baseline = Math.max(next, Math.min(y + 6, floor - remaining));
    const reserved = lines.length * lineHeight + 8;
    next = baseline + reserved;
    remaining -= reserved;
    const marks: Mark[] = lines.map((text, index) => makeText(text, right + 25, baseline + index * lineHeight, size, {
      weight: 600, fill: theme.ink, backgroundFill: background, targetId: 'chart',
    }));
    if (current) marks.unshift({ kind: 'line', x1: right + 8, y1: y, x2: right + 20, y2: baseline - 7,
      stroke: theme.muted, strokeWidth: 1, targetId: 'chart' });
    return marks;
  });
}
