import type { LocaleTag, Slide } from '@slideforge/contracts';
import { wrapMeasuredText, type FontWeight } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { makeText, type SlideThemeSpec } from './shared.js';

const targetId = 'diagram';

function circles(slot: Rect, width: number, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const radius = Math.min(190, width * 0.29, slot.height * 0.31);
  const x = slot.x + width / 2;
  const y = slot.y + slot.height / 2;
  const marks = [0, 1].flatMap((index): Mark[] => {
    const center = x + (index === 0 ? -1 : 1) * radius * 0.56;
    const color = theme.series[index]!;
    const geometry = { x: center - radius, y: y - radius, width: 2 * radius, height: 2 * radius };
    return [
      { kind: 'ellipse', ...geometry, fill: color, opacity: 0.15, targetId, allowOverlapGroup: 'venn' },
      { kind: 'ellipse', ...geometry, fill: 'none', stroke: color, strokeWidth: 3, targetId, allowOverlapGroup: 'venn' },
    ];
  });
  const vi = locale === 'vi-VN';
  marks.push(...['A', vi ? 'Chung' : 'Shared', 'B'].map((label, index) =>
    makeText(label, x + (index - 1) * radius, y + 8, 26, {
      align: 'middle', fill: theme.ink, backgroundFill: theme.background, weight: 700, targetId, allowOverlapGroup: 'venn',
    })));
  marks.push(makeText(vi ? 'Diện tích không biểu thị số lượng' : 'Area does not represent size', x, y + radius + 36, 22, {
    align: 'middle', fill: theme.muted, backgroundFill: theme.background, targetId,
  }));
  return marks;
}

export function compileVenn(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const items = slide.items ?? [];
  const intersections = slide.visualData?.venn?.intersections ?? [];
  if (!items.length && !intersections.length) return [];
  const aliases = new Map(items.map(({ id }, index) => [id, String.fromCharCode(65 + index)]));
  const first = intersections[0];
  const hasTwoSetOverlap = items.length === 2 && intersections.length === 1 && first?.setIds.length === 2 &&
    new Set(first.setIds).size === 2 && first.setIds.every((id) => aliases.has(id));
  const figureWidth = hasTwoSetOverlap ? slot.width * 0.45 : 0;
  const marks = hasTwoSetOverlap ? circles(slot, figureWidth, locale, theme) : [];
  const x = slot.x + figureWidth + 20;
  const width = slot.width - figureWidth - 40;
  const vi = locale === 'vi-VN';
  const top = slot.y + (hasTwoSetOverlap ? 84 : 52);
  const backgroundFill = theme.background;

  function write(text: string, left: number, y: number, available: number, size: number, weight: FontWeight, color: string) {
    if (!text.trim()) return y;
    const lines = wrapMeasuredText(text, available, size, weight);
    for (const [index, entry] of lines.entries()) {
      if (entry) marks.push(makeText(entry, left, y + index * (size + 8), size, { fill: color, backgroundFill, weight, targetId }));
    }
    return y + lines.length * (size + 8);
  }

  let y = write(vi ? 'Các tập hợp' : 'Sets', x, top, width, 22, 600, theme.muted) + 24;
  const columns = hasTwoSetOverlap ? 1 : Math.min(2, Math.max(1, items.length));
  const columnWidth = (width - (columns - 1) * 32) / columns;
  for (let index = 0; index < items.length; index += columns) {
    const bottom = items.slice(index, index + columns).map((item, col) => {
      const left = x + col * (columnWidth + 32);
      const title = write(`${aliases.get(item.id)}   ${item.title}`, left, y, columnWidth, 26, 700, theme.ink);
      return write(item.body, left, title + 3, columnWidth, 22, 400, theme.muted);
    });
    y = Math.max(...bottom) + 32;
  }

  if (!intersections.length) {
    write(vi ? 'Chưa khai báo phần giao.' : 'No intersections supplied.', x, y, width, 22, 600, theme.muted);
    return marks;
  }
  y = write(vi ? 'Phần giao' : 'Shared membership', x, y, width, 22, 600, theme.muted) + 20;
  for (const intersection of intersections) {
    const members = intersection.setIds.map((id) => aliases.get(id) ?? '?').sort().join(', ');
    y = write(`${members}   ${intersection.label}`, x, y, width, 24, 700, theme.ink) + 12;
  }
  return marks;
}
