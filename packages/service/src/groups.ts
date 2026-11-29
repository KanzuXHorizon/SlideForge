import type { planSlide } from '@slideforge/layout';
import { positionText } from '@slideforge/layout';
import type { Mark } from '@slideforge/scene';

type Group = ReturnType<typeof planSlide>['groups'][number];
const ink = '#192c48';
const muted = '#456078';
const accent = '#9a431b';
const pale = '#f5e3d7';

function symbol(x: number, y: number, chosen: Group['item']['icon']): Mark[] {
  if (chosen === 'diamond') return [{
    kind: 'polygon', points: [[x, y - 13], [x + 13, y], [x, y + 13], [x - 13, y]], fill: accent,
  }];
  if (chosen === 'check') return [
    { kind: 'line', x1: x - 8, y1: y, x2: x - 2, y2: y + 6, stroke: accent },
    { kind: 'line', x1: x - 2, y1: y + 6, x2: x + 9, y2: y - 7, stroke: accent },
  ];
  return [{ kind: 'rect', x: x - 6, y: y - 6, width: 12, height: 12, radius: 6, fill: accent }];
}

export function compileGroups(groups: readonly Group[]): Mark[] {
  return groups.flatMap((group) => {
    const { x, y, width, height, decoration, index, item } = group;
    const marks: Mark[] = [];
    if (decoration === 'panel' || decoration === 'icon' || decoration === 'step') {
      marks.push({ kind: 'rect', x, y, width, height, radius: 16, fill: '#edf2f8' });
    }
    switch (decoration) {
      case 'icon':
      case 'step':
        marks.push({ kind: 'rect', x: x + 32, y: y + 24, width: 42, height: 42, radius: 9, fill: pale });
        if (decoration === 'icon') marks.push(...symbol(x + 53, y + 45, item.icon));
        else {
          marks.push({ kind: 'text', ...positionText(String(index + 1), x + 44, y + 54, 24, 700), fill: accent });
          marks.push({ kind: 'polygon', points: [[x + width - 26, y + 28], [x + width - 14, y + 45], [x + width - 26, y + 62], [x + width - 36, y + 62], [x + width - 24, y + 45], [x + width - 36, y + 28]], fill: accent });
        }
        break;
      case 'number':
        marks.push({ kind: 'text', ...positionText(String(index + 1) + '.', x + 10, y + 39, 26, 700), fill: accent });
        break;
      case 'check':
      case 'bullet':
        marks.push(...symbol(x + 27, y + 26, decoration === 'check' ? 'check' : 'circle'));
        break;
    }
    for (const line of group.title) marks.push({ ...line, kind: 'text', fill: ink, backgroundFill: decoration === 'panel' || decoration === 'icon' || decoration === 'step' ? '#edf2f8' : '#f8fafc', textRole: 'body' });
    for (const line of group.body) marks.push({ ...line, kind: 'text', fill: muted, backgroundFill: decoration === 'panel' || decoration === 'icon' || decoration === 'step' ? '#edf2f8' : '#f8fafc', textRole: 'body' });
    return marks.map((mark) => ({ ...mark, targetId: 'item:' + item.id }));
  });
}
