import { resolveSlideTheme, type SlideThemeSpec } from '@slideforge/design-tokens';
import type { planSlide } from '@slideforge/layout';
import { positionText } from '@slideforge/layout';
import type { Mark } from '@slideforge/scene';

type Group = ReturnType<typeof planSlide>['groups'][number];

function symbol(x: number, y: number, chosen: Group['item']['icon'], fill: string): Mark[] {
  if (chosen === 'diamond') return [{
    kind: 'polygon', points: [[x, y - 13], [x + 13, y], [x, y + 13], [x - 13, y]], fill,
  }];
  if (chosen === 'check') return [
    { kind: 'line', x1: x - 8, y1: y, x2: x - 2, y2: y + 6, stroke: fill },
    { kind: 'line', x1: x - 2, y1: y + 6, x2: x + 9, y2: y - 7, stroke: fill },
  ];
  return [{ kind: 'rect', x: x - 6, y: y - 6, width: 12, height: 12, radius: 6, fill }];
}

export function compileGroups(
  groups: readonly Group[],
  theme: SlideThemeSpec = resolveSlideTheme(),
): Mark[] {
  const openSurface = theme.surfaceStyle === 'open';
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  const badgeRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 9;

  return groups.flatMap((group) => {
    const { x, y, width, height, decoration, index, item } = group;
    const isCard = decoration === 'panel' || decoration === 'icon' || decoration === 'step';
    const cardBg = isCard && !openSurface ? theme.surface : theme.background;
    const marks: Mark[] = [];
    if (isCard) {
      if (openSurface) {
        marks.push({ kind: 'rect', x, y, width, height: 3, radius: 0, fill: theme.accent });
      } else {
        marks.push({
          kind: 'rect',
          x,
          y,
          width,
          height,
          radius,
          fill: theme.surface,
          stroke: theme.border,
          strokeWidth: theme.surfaceStyle === 'elevated' ? 1.5 : 1.25,
        });
      }
    }
    switch (decoration) {
      case 'icon':
      case 'step': {
        const badgeFill = theme.accent;
        marks.push({ kind: 'rect', x: x + 32, y: y + 24, width: 42, height: 42, radius: badgeRadius, fill: badgeFill });
        if (decoration === 'icon') {
          marks.push(...symbol(x + 53, y + 45, item.icon, theme.onAccent));
        } else {
          marks.push({
            kind: 'text',
            ...positionText(String(index + 1), x + 44, y + 54, 24, 700),
            fill: theme.onAccent,
            backgroundFill: badgeFill,
          });
          marks.push({
            kind: 'polygon',
            points: [[x + width - 26, y + 28], [x + width - 14, y + 45], [x + width - 26, y + 62], [x + width - 36, y + 62], [x + width - 24, y + 45], [x + width - 36, y + 28]],
            fill: theme.accent,
          });
        }
        break;
      }
      case 'number':
        marks.push({
          kind: 'text',
          ...positionText(String(index + 1) + '.', x + 10, y + 39, 26, 700),
          fill: theme.accent,
          backgroundFill: theme.background,
        });
        break;
      case 'check':
      case 'bullet':
        marks.push(...symbol(x + 27, y + 26, decoration === 'check' ? 'check' : 'circle', theme.accent));
        break;
    }
    for (const line of group.title) {
      marks.push({ ...line, kind: 'text', fill: theme.ink, backgroundFill: cardBg, textRole: 'body' });
    }
    for (const line of group.body) {
      marks.push({ ...line, kind: 'text', fill: theme.muted, backgroundFill: cardBg, textRole: 'body' });
    }
    return marks.map((mark) => ({ ...mark, targetId: 'item:' + item.id }));
  });
}
