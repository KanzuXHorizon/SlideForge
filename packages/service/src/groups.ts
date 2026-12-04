import { measureText, mixHex, resolveSlideTheme, softTint, wcagContrastRatio, type SlideThemeSpec } from '@slideforge/design-tokens';
import type { planSlide } from '@slideforge/layout';
import { positionText } from '@slideforge/layout';
import type { Mark } from '@slideforge/scene';
import { contrastTextFor, iconMarks } from '@slideforge/visuals';

type Group = ReturnType<typeof planSlide>['groups'][number];

function symbol(x: number, y: number, chosen: string | undefined, fill: string): Mark[] {
  if (chosen === 'diamond') return [{
    kind: 'polygon', points: [[x, y - 13], [x + 13, y], [x, y + 13], [x - 13, y]], fill,
  }];
  if (chosen === 'check') return [
    { kind: 'line', x1: x - 8, y1: y, x2: x - 2, y2: y + 6, stroke: fill },
    { kind: 'line', x1: x - 2, y1: y + 6, x2: x + 9, y2: y - 7, stroke: fill },
  ];
  return [{ kind: 'rect', x: x - 6, y: y - 6, width: 12, height: 12, radius: 6, fill }];
}

function centerLine(line: Group['title'][number], cx: number, fill: string): Extract<Mark, { kind: 'text' }> {
  const w = line.bounds.width;
  return {
    ...line,
    kind: 'text',
    x: cx,
    align: 'middle',
    fill,
    bounds: { ...line.bounds, x: cx - w / 2 },
  };
}

export function compileGroups(
  groups: readonly Group[],
  theme: SlideThemeSpec = resolveSlideTheme(),
  layout?: string,
): Mark[] {
  const openSurface = theme.surfaceStyle === 'open';
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  const badgeRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 10;
  const openMetaphor = layout === 'open-metaphor';

  return groups.flatMap((group) => {
    const { x, y, width, height, decoration, index, item } = group;
    const isCard = !openMetaphor && (decoration === 'panel' || decoration === 'icon' || decoration === 'step');
    const state = item.state ?? 'default';
    const emphasized = state === 'active' || state === 'after';
    const muted = state === 'muted' || state === 'before';
    const accent = item.accentColor ?? theme.accent;
    const cardBg = isCard && !openSurface ? (emphasized ? theme.background : muted ? theme.surfaceAlt : theme.surface) : theme.background;
    const marks: Mark[] = [];

    if (openMetaphor) {
      const cx = x + width / 2;
      const haloSize = 136;
      const haloFill = emphasized
        ? accent
        : item.accentColor
          ? softTint(accent, theme.background, theme.isDark)
          : theme.accentSoft;
      const candidateInk = emphasized ? contrastTextFor(haloFill) : accent;
      const deepenedInk = mixHex(theme.ink, accent, 0.55);
      const iconInk = wcagContrastRatio(candidateInk, haloFill) >= 3.0
        ? candidateInk
        : wcagContrastRatio(deepenedInk, haloFill) >= 3.5
          ? deepenedInk
          : contrastTextFor(haloFill);
      const haloStroke = emphasized ? undefined : mixHex(accent, theme.background, theme.isDark ? 0.45 : 0.28);
      const iconId = item.icon ?? 'circle-dot';
      marks.push({
        kind: 'ellipse',
        x: cx - haloSize / 2,
        y: y + 16,
        width: haloSize,
        height: haloSize,
        fill: haloFill,
        ...(haloStroke ? { stroke: haloStroke, strokeWidth: 1.5 } : {}),
        allowOverlapGroup: 'icon',
      });
      marks.push(...iconMarks(iconId, cx - 36, y + 16 + (haloSize - 72) / 2, 72, {
        color: iconInk,
        strokeWidth: 2,
        allowOverlapGroup: 'icon',
      }));
      for (const line of group.title) {
        marks.push({ ...centerLine(line, cx, theme.ink), backgroundFill: theme.background, textRole: 'body' });
      }
      for (const line of group.body) {
        marks.push({ ...centerLine(line, cx, theme.muted), backgroundFill: theme.background, textRole: 'body' });
      }
      return marks.map((mark) => ({ ...mark, targetId: 'item:' + item.id }));
    }

    if (isCard) {
      if (openSurface) {
        marks.push({
          kind: 'rect', x, y, width, height: emphasized ? 5 : 3, radius: 0,
          fill: muted ? theme.muted : accent,
        });
      } else {
        marks.push({
          kind: 'rect',
          x,
          y,
          width,
          height,
          radius,
          fill: cardBg,
          stroke: emphasized ? accent : theme.border,
          strokeWidth: emphasized ? 2.5 : theme.surfaceStyle === 'elevated' ? 1.5 : 1.25,
        });
        if (emphasized) {
          const insetX = radius > 0 ? Math.min(12, Math.floor(radius * 0.6)) : 0;
          marks.push({ kind: 'rect', x: x + insetX, y, width: width - insetX * 2, height: 4, radius: 0, fill: accent });
        }
      }
    }

    const showLucide = decoration === 'icon' || (isCard && decoration !== 'step' && Boolean(item.icon));
    if (showLucide) {
      const iconId = item.icon ?? 'circle-dot';
      const boxSize = 48;
      const boxFill = emphasized
        ? accent
        : item.accentColor
          ? softTint(accent, cardBg, theme.isDark)
          : theme.accentSoft;
      const candidateColor = emphasized ? contrastTextFor(boxFill) : accent;
      const iconColor = wcagContrastRatio(candidateColor, boxFill) >= 3.0 ? candidateColor : contrastTextFor(boxFill);
      marks.push({
        kind: 'rect', x: x + 32, y: y + 24, width: boxSize, height: boxSize, radius: badgeRadius,
        fill: boxFill, allowOverlapGroup: 'icon',
      });
      marks.push(...iconMarks(iconId, x + 32 + 10, y + 24 + 10, 28, {
        color: iconColor,
        strokeWidth: 2,
        allowOverlapGroup: 'icon',
      }));
    } else if (decoration === 'step') {
      const badgeFill = muted ? theme.muted : accent;
      const onBadge = contrastTextFor(badgeFill);
      marks.push({ kind: 'rect', x: x + 32, y: y + 24, width: 42, height: 42, radius: badgeRadius, fill: badgeFill });
      marks.push({
        kind: 'text',
        ...positionText(String(index + 1), x + 44, y + 54, 24, 700),
        fill: onBadge,
        backgroundFill: badgeFill,
        textRole: 'chart',
      });
      if (item.icon) {
        marks.push(...iconMarks(item.icon, x + width - 62, y + 30, 26, {
          color: accent,
          strokeWidth: 2,
          allowOverlapGroup: 'icon',
        }));
      } else if (group.index < groups.length - 1) {
        marks.push({
          kind: 'polygon',
          points: [[x + width - 26, y + 28], [x + width - 14, y + 45], [x + width - 26, y + 62], [x + width - 36, y + 62], [x + width - 24, y + 45], [x + width - 36, y + 28]],
          fill: accent,
        });
      }
    } else if (decoration === 'number') {
      marks.push({
        kind: 'text',
        ...positionText(String(index + 1) + '.', x + 10, y + 39, 26, 700),
        fill: accent,
        backgroundFill: theme.background,
        textRole: 'chart',
      });
    } else if (decoration === 'check' || decoration === 'bullet') {
      marks.push(...symbol(x + 27, y + 26, decoration === 'check' ? 'check' : 'circle', accent));
    }

    if (item.badge?.trim() && isCard) {
      const label = item.badge.trim();
      const pillFill = emphasized ? accent : theme.surfaceAlt;
      const pillInk = contrastTextFor(pillFill);
      const measured = measureText(label, 20, 700, 'sans');
      const pillW = Math.min(width - 64, Math.max(46, Math.ceil(measured.width) + 28));
      const pillX = showLucide ? x + width - 32 - pillW : x + 32;
      const pillY = y + 28;
      marks.push({
        kind: 'rect', x: pillX, y: pillY, width: pillW, height: 36,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 18,
        fill: pillFill, stroke: emphasized ? undefined : theme.border, strokeWidth: 1,
      });
      marks.push({
        kind: 'text',
        ...positionText(label, pillX + 14, pillY + 25, 20, 700),
        fill: pillInk,
        backgroundFill: pillFill,
        textRole: 'chart',
      });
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
