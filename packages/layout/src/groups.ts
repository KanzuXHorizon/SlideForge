import { describeTemplate } from '@slideforge/templates';
import type { SmartItem, TemplateChoice } from '@slideforge/contracts';
import { layoutText } from './text.js';

type Decoration = 'panel' | 'bullet' | 'number' | 'check' | 'icon' | 'step';
const inset = 32;
const gridWidth = 1760;
const columnGap = 24;

export type Group = {
  item: SmartItem;
  x: number; y: number; width: number; height: number;
  decoration: Decoration; index: number;
  title: ReturnType<typeof layoutText>; body: ReturnType<typeof layoutText>;
};

const groupTemplates = new Set<TemplateChoice['id']>([
  'list', 'textlist', 'agenda', 'cards', 'textBoxGrid',
  'icon-grid', 'textgrid_vertical_icons', 'process', 'step_boxes', 'dashboard',
]);

export function usesGroupLayout(id: TemplateChoice['id']) {
  return groupTemplates.has(id);
}

function arrangement(template: TemplateChoice, count: number): { columns: number; decoration: Decoration } {
  switch (template.id) {
    case 'list':
    case 'textlist':
      return { columns: Math.min(template.columns, count || 1), decoration: template.marker };
    case 'agenda':
      return { columns: 1, decoration: 'number' };
    case 'process':
    case 'step_boxes':
      return { columns: Math.min(count || 1, 4), decoration: 'step' };
    case 'icon-grid':
    case 'textgrid_vertical_icons':
      return { columns: Math.min(count || 1, 3), decoration: 'icon' };
    default:
      return { columns: count < 3 ? Math.max(1, count) : count === 4 ? 2 : 3, decoration: 'panel' };
  }
}

export function planGroups(template: TemplateChoice, items: readonly SmartItem[], top: number, hasChart: boolean, layout?: string) {
  if (!usesGroupLayout(template.id)) {
    return { groups: [] as Group[], bottom: top, canFit: true };
  }
  const { maxItems } = describeTemplate(template.id);
  const { columns: rawColumns, decoration } = arrangement(template, items.length);
  const isBento = layout === 'bento' && !hasChart && items.length >= 2 && items.length <= 5;
  const isOpenMetaphor = layout === 'open-metaphor' && !hasChart && items.length <= 4;
  const columns = isOpenMetaphor ? Math.max(1, items.length) : rawColumns;
  const width = (gridWidth - (columns - 1) * columnGap) / columns;
  const groups: Group[] = [];
  const hasMarker = ['bullet', 'number', 'check'].includes(decoration);

  if (isBento) {
    const startY = Math.max(top + 16, 296);
    const totalH = Math.min(580, 920 - startY);
    const boxes: Array<{ x: number; y: number; width: number; height: number; hero?: boolean }> = [];
    if (items.length === 2) {
      const leftW = Math.round(gridWidth * 0.58);
      const rightW = gridWidth - leftW - columnGap;
      boxes.push(
        { x: 80, y: startY, width: leftW, height: totalH, hero: true },
        { x: 80 + leftW + columnGap, y: startY, width: rightW, height: totalH },
      );
    } else if (items.length === 3) {
      const leftW = Math.round(gridWidth * 0.52);
      const rightW = gridWidth - leftW - columnGap;
      const rightH = Math.round((totalH - columnGap) / 2);
      boxes.push(
        { x: 80, y: startY, width: leftW, height: totalH, hero: true },
        { x: 80 + leftW + columnGap, y: startY, width: rightW, height: rightH },
        { x: 80 + leftW + columnGap, y: startY + rightH + columnGap, width: rightW, height: rightH },
      );
    } else if (items.length === 4) {
      const topH = Math.round(totalH * 0.44);
      const botH = totalH - topH - columnGap;
      const botW = (gridWidth - 2 * columnGap) / 3;
      boxes.push(
        { x: 80, y: startY, width: gridWidth, height: topH, hero: true },
        { x: 80, y: startY + topH + columnGap, width: botW, height: botH },
        { x: 80 + botW + columnGap, y: startY + topH + columnGap, width: botW, height: botH },
        { x: 80 + 2 * (botW + columnGap), y: startY + topH + columnGap, width: botW, height: botH },
      );
    } else {
      const topH = Math.round(totalH * 0.44);
      const botH = totalH - topH - columnGap;
      const topLeftW = Math.round(gridWidth * 0.56);
      const topRightW = gridWidth - topLeftW - columnGap;
      const botW = (gridWidth - 2 * columnGap) / 3;
      boxes.push(
        { x: 80, y: startY, width: topLeftW, height: topH, hero: true },
        { x: 80 + topLeftW + columnGap, y: startY, width: topRightW, height: topH },
        { x: 80, y: startY + topH + columnGap, width: botW, height: botH },
        { x: 80 + botW + columnGap, y: startY + topH + columnGap, width: botW, height: botH },
        { x: 80 + 2 * (botW + columnGap), y: startY + topH + columnGap, width: botW, height: botH },
      );
    }
    items.forEach((item, idx) => {
      const box = boxes[idx]!;
      const hasTop = Boolean(item.icon || item.badge);
      const hero = Boolean(box.hero);
      const titleSize = hero ? 38 : 32;
      const bodySize = hero && items.length <= 3 ? 30 : 28;
      const titleBaseline = box.y + (hasTop ? (items.length <= 3 ? 124 : 112) : (items.length <= 3 ? 68 : 60));
      const avail = box.width - inset * 2;
      const title = item.title.length ? layoutText(item.title, box.x + inset, titleBaseline, avail, titleSize, titleSize + 10, 700) : [];
      const bodyBaseline = title.length ? title.at(-1)!.y + (hero ? 52 : 46) : titleBaseline;
      const body = item.body.length ? layoutText(item.body, box.x + inset, bodyBaseline, avail, bodySize, bodySize + 10, 400) : [];
      groups.push({ item, x: box.x, y: box.y, width: box.width, height: box.height, decoration: 'panel', index: idx, title, body });
    });
    return { groups, bottom: startY + totalH, canFit: items.length <= maxItems };
  }

  const measureRow = (rowItems: readonly SmartItem[], startIdx: number, rowY: number): Group[] => {
    const measured = rowItems.map((item, column): Group => {
      const colW = isOpenMetaphor ? (gridWidth - (rowItems.length - 1) * 48) / rowItems.length : width;
      const x = 80 + column * (colW + (isOpenMetaphor ? 48 : columnGap));
      const hasTopHeader = !hasMarker && (decoration === 'icon' || decoration === 'step' || Boolean(item.icon) || Boolean(item.badge));
      const offset = hasMarker ? 64 : inset;
      const titleBaseline = rowY + (isOpenMetaphor ? 216 : hasTopHeader ? 120 : hasMarker ? 39 : 64);
      const available = colW - offset - inset;
      const title = item.title.length ? layoutText(item.title, x + offset, titleBaseline, available, isOpenMetaphor ? 34 : 36, 48, 700) : [];
      const bodyBaseline = title.length ? title.at(-1)!.y + 50 : titleBaseline;
      const body = item.body.length ? layoutText(item.body, x + offset, bodyBaseline, available, isOpenMetaphor ? 28 : 30, 42, 400) : [];
      const bottom = body.at(-1)?.y ?? title.at(-1)?.y ?? titleBaseline;
      const height = Math.ceil((bottom - rowY + (hasMarker ? 20 : 40)) / 8) * 8;
      return { item, x, y: rowY, width: colW, height, decoration, index: startIdx + column, title, body };
    });
    const height = Math.max(...measured.map((group) => group.height));
    return measured.map((group) => ({ ...group, height }));
  };

  let y = top;
  if (!hasChart && items.length > 0 && items.length <= columns) {
    const probe = measureRow(items, 0, top);
    const rowHeight = probe[0]?.height ?? 0;
    const availH = Math.max(0, 920 - (top + 16));
    const targetHeight = !hasMarker && !isOpenMetaphor
      ? Math.min(availH, Math.min(340, Math.max(rowHeight, Math.round((availH * 0.56) / 8) * 8)))
      : rowHeight;
    const room = Math.max(0, availH - targetHeight);
    y = Math.max(top + 16, Math.round((top + 16 + room * 0.34) / 8) * 8);
    groups.push(...measureRow(items, 0, y).map((group) => ({ ...group, height: targetHeight })));
    y += targetHeight + columnGap;
  } else {
    for (let start = 0; start < items.length; start += columns) {
      const row = measureRow(items.slice(start, start + columns), start, y);
      const height = row[0]?.height ?? 0;
      groups.push(...row);
      y += height + columnGap;
    }
  }
  return { groups, bottom: groups.length ? y - columnGap : top, canFit: items.length <= maxItems };
}
