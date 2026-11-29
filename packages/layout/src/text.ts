import { measureText } from '@slideforge/design-tokens';
import type { FontWeight } from '@slideforge/design-tokens';

export type Line = {
  text: string;
  x: number;
  y: number;
  size: number;
  weight: FontWeight;
  bounds: { x: number; y: number; width: number; height: number };
};

const graphemes = new Intl.Segmenter('vi', { granularity: 'grapheme' });

function wrapParagraph(paragraph: string, width: number, size: number, weight: FontWeight) {
  const lines: string[] = [];
  const fits = (text: string) => measureText(text, size, weight).width <= width;
  let line = '';
  for (const word of paragraph.trim().split(/\s+/u)) {
    if (line && fits(line + ' ' + word)) {
      line += ' ' + word;
      continue;
    }
    if (line) lines.push(line);
    if (fits(word)) {
      line = word;
      continue;
    }
    line = '';
    for (const { segment } of graphemes.segment(word)) {
      if (line && !fits(line + segment)) {
        lines.push(line);
        line = '';
      }
      line += segment;
    }
  }
  lines.push(line);
  return lines;
}

export function layoutText(value: string, x: number, firstBaseline: number, width: number, size: number, lineHeight: number, weight: FontWeight) {
  const paragraphs = value.normalize('NFC').split(/\r\n?|\n/u);
  return paragraphs.flatMap((value) => wrapParagraph(value, width, size, weight))
    .map((text, index) => positionText(text, x, firstBaseline + index * lineHeight, size, weight));
}

export function positionText(text: string, x: number, y: number, size: number, weight: FontWeight, align: 'start' | 'end' = 'start'): Line & { align: 'start' | 'end' } {
  const normalized = text.normalize('NFC');
  const measured = measureText(normalized, size, weight);
  const drawX = align === 'end' ? x : x - measured.left;
  const left = align === 'end' ? x - measured.advance + measured.left : x;
  return { text: normalized, x: drawX, y, size, weight, align, bounds: { x: left, y: y + measured.top, width: measured.width, height: measured.height } };
}
