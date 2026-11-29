import type { Slide } from '@slideforge/contracts';
import type { FontFamily } from '@slideforge/design-tokens';
import { layoutText, type Line } from './text.js';

function translate(lines: Line[], offset: number): Line[] {
  return lines.map((line) => ({ ...line, y: line.y + offset, bounds: { ...line.bounds, y: line.bounds.y + offset } }));
}

function bottom(lines: Line[]): number {
  return Math.max(0, ...lines.map(({ bounds }) => bounds.y + bounds.height));
}

function titleLines(value: string, x: number, width: number, size: number, lineHeight: number, family: FontFamily = 'sans'): Line[] {
  const original = layoutText(value, x, 0, width, size, lineHeight, 700, family);
  if (original.length !== 2 || /[\r\n]/u.test(value)) return original;
  const shortLineRatio = ([left, right]: Line[]) =>
    Math.min(left!.bounds.width, right!.bounds.width) / Math.max(left!.bounds.width, right!.bounds.width);
  if (shortLineRatio(original) >= 0.55) return original;
  const candidates = [0.85, 0.75, 0.65].map((fraction) => layoutText(value, x, 0, width * fraction, size, lineHeight, 700, family));
  return candidates.reduce((best, candidate) =>
    candidate.length === 2 && shortLineRatio(candidate) > shortLineRatio(best) ? candidate : best, original);
}

export function planTitleCover(slide: Slide, displayFont: FontFamily = 'sans') {
  const images = slide.reference?.images?.slice(0, 4) ?? [];
  const items = slide.items ?? [];
  const x = 120;
  const textWidth = images.length ? 900 : 1440;
  const detailWidth = images.length ? textWidth : 1680;
  const titleSize = images.length ? 68 : 76;
  const titleLineHeight = images.length ? 82 : 90;
  const first = slide.title ? titleLines(slide.title, x, textWidth, titleSize, titleLineHeight, displayFont) : [];
  const second = slide.body
    ? layoutText(slide.body, x, first.length ? (first.at(-1)?.y ?? 0) + 58 : 0, textWidth, 34, 46, 400)
    : [];
  const block = [...first, ...second];
  const firstInk = Math.min(0, ...block.map(({ bounds }) => bounds.y));
  const blockHeight = bottom(block) - firstInk;
  const anchor = items.length ? 363 : 505;
  const shift = Math.max(128, anchor - blockHeight * 0.42) - firstInk;
  const title = translate(first, shift);
  const body = translate(second, shift);
  const bodyBottom = bottom([...title, ...body]);
  const columns = Math.max(1, Math.min(images.length ? 2 : 4, items.length));
  const gap = 32;
  const itemWidth = (detailWidth - (columns - 1) * gap) / columns;
  const details: Array<{ x: number; title: Line[]; body: Line[] }> = [];
  let rowTop = 0;
  for (let start = 0; start < items.length; start += columns) {
    const row = items.slice(start, start + columns).map((item, column) => {
      const left = x + column * (itemWidth + gap);
      const title = item.title ? layoutText(item.title, left, rowTop + 38, itemWidth, 26, 34, 700) : [];
      const body = item.body
        ? layoutText(item.body, left, (title.at(-1)?.y ?? rowTop) + 33, itemWidth, 22, 29, 400) : [];
      return { x: left, title, body };
    });
    details.push(...row);
    rowTop = Math.max(rowTop, ...row.map(({ title, body }) => bottom([...title, ...body]))) + 24;
  }
  const detailTop = Math.max(bodyBottom + 68, 940 - rowTop);
  const coverDetails = details.map(({ x, title, body }) => ({ x, title: translate(title, detailTop), body: translate(body, detailTop) }));

  const artColumns = images.length === 4 ? 2 : 1;
  const artRows = Math.ceil(images.length / artColumns);
  const artWidth = (696 - (artColumns - 1) * 24) / artColumns;
  const artHeight = artRows ? (812 - (artRows - 1) * 24) / artRows : 0;
  const coverArtwork = images.map((assetSha256, index) => ({
    assetSha256, x: 1144 + (index % artColumns) * (artWidth + 24),
    y: 136 + Math.floor(index / artColumns) * (artHeight + 24), width: artWidth, height: artHeight,
  }));
  const foreground = [...title, ...body, ...coverDetails.flatMap(({ title, body }) => [...title, ...body])];
  return {
    title, body, coverDetails, coverArtwork, headerX: x, headerWidth: textWidth,
    coverTop: (title[0] ?? body[0])?.bounds.y,
    detailTop,
    canFit: !slide.rows.length && bottom(foreground) <= 1000 &&
      foreground.every(({ bounds }) => bounds.x + bounds.width <= (images.length ? 1040 : 1840)),
  };
}
