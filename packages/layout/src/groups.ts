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

export function planGroups(template: TemplateChoice, items: readonly SmartItem[], top: number, hasChart: boolean) {
  if (!usesGroupLayout(template.id)) {
    return { groups: [] as Group[], bottom: top, canFit: true };
  }
  const { maxItems } = describeTemplate(template.id);
  const { columns, decoration } = arrangement(template, items.length);
  const width = (gridWidth - (columns - 1) * columnGap) / columns;
  const groups: Group[] = [];
  let y = !hasChart && items.length <= columns ? Math.max(top, 424) : top;
  for (let start = 0; start < items.length; start += columns) {
    const row = items.slice(start, start + columns).map((item, column): Group => {
      const x = 80 + column * (width + columnGap);
      const hasMarker = ['bullet', 'number', 'check'].includes(decoration);
      const offset = hasMarker ? 64 : inset;
      const titleBaseline = y + (decoration === 'icon' || decoration === 'step' ? 116 : hasMarker ? 39 : 64);
      const available = width - offset - inset;
      const title = item.title.length ? layoutText(item.title, x + offset, titleBaseline, available, 36, 48, 700) : [];
      const bodyBaseline = title.length ? title.at(-1)!.y + 52 : titleBaseline;
      const body = item.body.length ? layoutText(item.body, x + offset, bodyBaseline, available, 30, 44, 400) : [];
      const bottom = body.at(-1)?.y ?? title.at(-1)?.y ?? titleBaseline;
      const height = Math.ceil((bottom - y + (hasMarker ? 20 : 40)) / 8) * 8;
      return { item, x, y, width, height, decoration, index: start + column, title, body };
    });
    const height = Math.max(...row.map((group) => group.height));
    groups.push(...row.map((group) => ({ ...group, height })));
    y += height + columnGap;
  }
  return { groups, bottom: groups.length ? y - columnGap : top, canFit: items.length <= maxItems };
}
