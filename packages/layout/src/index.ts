import type { Slide } from '@slideforge/contracts';

export type Line = { text: string; y: number; size: number };

function wrap(value: string, maxCharacters: number): string[] {
  const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return value.split(/\r?\n/u).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    let remaining = maxCharacters;
    for (const word of paragraph.trim().split(/\s+/u)) {
      const letters = [...segments.segment(word)].map(({ segment }) => segment);
      if (line && letters.length + 1 > remaining) {
        lines.push(line);
        line = '';
        remaining = maxCharacters;
      }
      while (letters.length > maxCharacters) {
        lines.push(letters.splice(0, maxCharacters).join(''));
      }
      if (line) {
        line += ' ';
        remaining -= 1;
      }
      line += letters.join('');
      remaining -= letters.length;
    }
    lines.push(line);
    return lines;
  });
}

export function planSlide(slide: Slide) {
  const title = slide.title ? wrap(slide.title, 30).map((text, index) => ({ text, size: 56, y: 156 + index * 68 })) : [];
  const bodyTop = title.length ? title[title.length - 1]!.y + 68 : 156;
  const body = slide.body ? wrap(slide.body, 51).map((text, index) => ({ text, size: 33, y: bodyTop + index * 48 })) : [];
  const chartTop = Math.max(320, body.length ? body[body.length - 1]!.y + 64 : bodyTop + 32);
  const contentBottom = body[body.length - 1]?.y ?? title[title.length - 1]?.y ?? 0;
  return { title, body, chartTop, canFit: slide.rows.length > 0 ? chartTop <= 560 : contentBottom <= 960 };
}
