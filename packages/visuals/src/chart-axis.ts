import type { LocaleTag } from '@slideforge/contracts';
import { scaleLinear } from 'd3-scale';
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
  const magnitude = Math.max(Math.abs(min), max);
  const targetSpacing = magnitude < 2 ? 75 : 100;
  const intervals = Math.max(2, Math.min(5, Math.floor(height / targetSpacing)));
  const divisor = magnitude < 1e-150 || magnitude > 1e150 ? magnitude : 1;
  const scale = scaleLinear([min / divisor, max / divisor], [top + height, top]);
  if (divisor === 1) scale.nice(intervals);
  const position = (value: number) => scale(value / divisor);
  const formatter = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 8, notation: magnitude < 1e-5 || magnitude >= 1e8 ? 'scientific' : 'standard',
  });
  const ticks = scale.ticks(intervals).map((tick) => {
    const value = tick * divisor;
    const label = tick === 0 ? '0' : formatter.format(value);
    const { top, height, width } = measureText(label, tickLabelSize, 400);
    return { tick, label, top, height, width };
  });
  const x = slot.x + Math.max(110, Math.ceil(Math.max(...ticks.map(({ width }) => width))) + 40);
  const right = slot.x + slot.width - 40;
  const marks = ticks.flatMap(({ tick, label, top: glyphTop, height: glyphHeight }): Mark[] => {
    const y = scale(tick);
    return [
      { kind: 'line', x1: x, y1: y, x2: right, y2: y, stroke: tick === 0 ? theme.muted : theme.grid, strokeWidth: tick === 0 ? 2 : 1, targetId: 'chart' },
      makeText(label, x - 16, y - glyphTop - glyphHeight / 2, tickLabelSize, {
        align: 'end', tabularNums: true, fill: theme.muted, backgroundFill: background, targetId: 'chart',
      }),
    ];
  });
  return { x, width: right - x, position, marks };
}
