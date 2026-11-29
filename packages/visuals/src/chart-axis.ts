import type { LocaleTag } from '@slideforge/contracts';
import { measureText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { makeText, type SlideThemeSpec } from './shared.js';

const tickLabelSize = 22;

export function verticalValueAxis(
  slot: Rect,
  top: number,
  height: number,
  observedMin: number,
  observedMax: number,
  locale: LocaleTag,
  theme: SlideThemeSpec,
  background: string,
) {
  const min = Math.min(0, observedMin);
  const max = observedMin === 0 && observedMax === 0 ? 1 : Math.max(0, observedMax);
  const intervals = Math.max(2, Math.min(5, Math.floor(height / 75)));
  const desired = (max - min) / intervals || Number.MIN_VALUE;
  const magnitude = 10 ** Math.floor(Math.log10(desired)) || Number.MIN_VALUE;
  const factor = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= desired) ?? 10;
  const step = factor * magnitude;
  const lower = Math.floor(min / step);
  const upper = Math.ceil(max / step);
  const position = (value: number) => top + height * ((upper - value / step) / (upper - lower));
  const formatter = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 8, notation: step < 1e-6 ? 'scientific' : 'standard',
  });
  const ticks = Array.from({ length: upper - lower + 1 }, (_, index) => {
    const multiple = upper - index;
    const value = multiple * step;
    const label = multiple === 0 ? '0' : formatter.format(value);
    const { top, height, width } = measureText(label, tickLabelSize, 400);
    return { multiple, label, top, height, width };
  });
  const x = slot.x + Math.max(110, Math.ceil(Math.max(...ticks.map(({ width }) => width))) + 40);
  const right = slot.x + slot.width - 40;
  const marks = ticks.flatMap(({ multiple, label, top: glyphTop, height: glyphHeight }): Mark[] => {
    const y = top + height * ((upper - multiple) / (upper - lower));
    return [
      { kind: 'line', x1: x, y1: y, x2: right, y2: y, stroke: multiple === 0 ? theme.ink : theme.grid, strokeWidth: multiple === 0 ? 2 : 1, targetId: 'chart' },
      makeText(label, x - 16, y - glyphTop - glyphHeight / 2, tickLabelSize, {
        align: 'end', tabularNums: true, fill: theme.muted, backgroundFill: background, targetId: 'chart',
      }),
    ];
  });
  return { x, width: right - x, position, marks };
}
