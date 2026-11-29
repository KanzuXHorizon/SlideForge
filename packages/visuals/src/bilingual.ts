import type { Slide } from '@slideforge/contracts';
import { wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { makeText, type SlideThemeSpec } from './shared.js';

export function compileBilingual(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const pair = slide.visualData?.bilingual;
  if (!pair) return [];
  const columns = [
    { locale: pair.primaryLocale, title: pair.primaryTitle, body: pair.primaryBody },
    { locale: pair.secondaryLocale, title: pair.secondaryTitle, body: pair.secondaryBody },
  ].filter(({ title, body }) => title.trim() || body.trim());
  if (!columns.length) return [];
  const gap = 80;
  const width = Math.min(840, (slot.width - (columns.length - 1) * gap) / columns.length);
  const top = slot.y + 48;
  const titles = columns.map(({ title }) => title.trim() ? wrapMeasuredText(title, width, 38, 700) : []);
  const bodies = columns.map(({ body }) => body.trim() ? wrapMeasuredText(body, width, 30, 400) : []);
  const headingRows = Math.max(...titles.map(({ length }) => length));
  const bodyTop = top + 50 + headingRows * 46;
  const marks: Mark[] = [];
  const textStyle = { backgroundFill: theme.background, targetId: 'bilingual' };
  for (const [index, column] of columns.entries()) {
    const x = slot.x + index * (width + gap);
    marks.push(makeText(column.locale === 'vi-VN' ? 'Tiếng Việt' : 'English', x, top, 22,
      { ...textStyle, weight: 700, fill: theme.muted }));
    for (const [line, text] of titles[index]!.entries()) {
      marks.push(makeText(text, x, top + 48 + line * 46, 38, { ...textStyle, weight: 700, fill: theme.ink }));
    }
    for (const [line, text] of bodies[index]!.entries()) {
      marks.push(makeText(text, x, bodyTop + line * 42, 30, { ...textStyle, fill: theme.ink, textRole: 'body' }));
    }
  }
  if (columns.length === 2) {
    const x = slot.x + width + gap / 2;
    const bottom = Math.max(...marks.map((mark) => mark.kind === 'text' ? mark.bounds.y + mark.bounds.height : top));
    marks.unshift({ kind: 'line', x1: x, y1: top - 20, x2: x, y2: bottom,
      stroke: theme.border, strokeWidth: 2, targetId: 'bilingual' });
  }
  return marks;
}
