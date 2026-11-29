import { measureText, wrapMeasuredText } from '@slideforge/design-tokens';
import type { FontWeight } from '@slideforge/design-tokens';

export type Line = {
  text: string;
  x: number;
  y: number;
  size: number;
  weight: FontWeight;
  bounds: { x: number; y: number; width: number; height: number };
};

export function layoutText(value: string, x: number, firstBaseline: number, width: number, size: number, lineHeight: number, weight: FontWeight) {
  return wrapMeasuredText(value, width, size, weight)
    .map((text, index) => positionText(text, x, firstBaseline + index * lineHeight, size, weight));
}

export function positionText(text: string, x: number, y: number, size: number, weight: FontWeight, align: 'start' | 'end' = 'start'): Line & { align: 'start' | 'end' } {
  const normalized = text.normalize('NFC');
  const measured = measureText(normalized, size, weight);
  const drawX = align === 'end' ? x : x - measured.left;
  const left = align === 'end' ? x - measured.advance + measured.left : x;
  return { text: normalized, x: drawX, y, size, weight, align, bounds: { x: left, y: y + measured.top, width: measured.width, height: measured.height } };
}
