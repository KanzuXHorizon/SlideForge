import type { LocaleTag, Slide } from '@slideforge/contracts';
import { resolveSlideTheme, type SlideThemeSpec } from '@slideforge/design-tokens';
import { formatValue } from '@slideforge/i18n';
import { planSlide, positionText } from '@slideforge/layout';
import type { Mark, Scene } from '@slideforge/scene';
import { compileVisualTemplate } from '@slideforge/visuals';
import { compileGroups } from './groups.js';

const groupOrLegacyChartTemplates = new Set([
  'standard', 'list', 'textlist', 'agenda', 'cards', 'textBoxGrid',
  'icon-grid', 'textgrid_vertical_icons', 'process', 'step_boxes', 'dashboard',
]);

function headerChrome(
  coverHeader: boolean,
  cover: boolean,
  headerX: number,
  headerWidth: number,
  theme: SlideThemeSpec,
  titleTop?: number,
): Mark[] {
  if (cover && coverHeader) {
    const accent = theme.coverAccent;
    if (titleTop !== undefined) {
      switch (theme.headerStyle) {
        case 'editorial-rule':
          return [
            { kind: 'rect', x: 52, y: titleTop - 34, width: 4, height: 220, radius: 0, fill: accent },
            { kind: 'rect', x: headerX, y: titleTop - 34, width: 220, height: 3, radius: 0, fill: accent },
          ];
        case 'swiss-index':
          return [
            { kind: 'rect', x: headerX, y: titleTop - 42, width: 28, height: 28, radius: 0, fill: accent },
            { kind: 'rect', x: headerX + 40, y: titleTop - 30, width: 140, height: 6, radius: 0, fill: theme.coverInk },
          ];
        case 'scientific-rule':
          return [
            { kind: 'rect', x: headerX, y: titleTop - 34, width: headerWidth, height: 2, radius: 0, fill: theme.coverMuted, opacity: 0.45 },
            { kind: 'rect', x: headerX, y: titleTop - 36, width: 128, height: 6, radius: 0, fill: accent },
          ];
        case 'clean-pill':
          return [
            { kind: 'rect', x: headerX, y: titleTop - 36, width: 88, height: 10, radius: 5, fill: accent },
            { kind: 'rect', x: headerX + 98, y: titleTop - 36, width: 24, height: 10, radius: 5, fill: theme.coverMuted, opacity: 0.45 },
          ];
        case 'dark-accent':
          return [
            { kind: 'rect', x: headerX, y: titleTop - 36, width: 132, height: 6, radius: 3, fill: accent },
            { kind: 'rect', x: headerX + 144, y: titleTop - 36, width: 44, height: 6, radius: 3, fill: theme.accent },
          ];
        default:
          return [{ kind: 'rect', x: headerX, y: titleTop - 34, width: 116, height: 6, radius: 3, fill: accent }];
      }
    }
    switch (theme.headerStyle) {
      case 'editorial-rule':
        return [
          { kind: 'rect', x: 52, y: 240, width: 4, height: 320, radius: 0, fill: accent },
          { kind: 'rect', x: headerX, y: 260, width: 220, height: 4, radius: 0, fill: accent },
        ];
      case 'swiss-index':
        return [
          { kind: 'rect', x: headerX, y: 252, width: 28, height: 28, radius: 0, fill: accent },
          { kind: 'rect', x: headerX + 40, y: 262, width: 148, height: 8, radius: 0, fill: theme.coverInk },
        ];
      case 'dark-accent':
        return [
          { kind: 'rect', x: headerX, y: 258, width: 140, height: 6, radius: 3, fill: accent },
          { kind: 'rect', x: headerX + 152, y: 258, width: 48, height: 6, radius: 3, fill: theme.accent },
        ];
      default:
        return [{ kind: 'rect', x: headerX, y: 260, width: 148, height: 8, radius: 4, fill: accent }];
    }
  }
  switch (theme.headerStyle) {
    case 'editorial-rule':
      return [
        { kind: 'rect', x: headerX, y: 78, width: headerWidth, height: 2, radius: 0, fill: theme.border },
        { kind: 'rect', x: headerX, y: 76, width: 96, height: 4, radius: 0, fill: theme.accent },
      ];
    case 'swiss-index':
      return [
        { kind: 'rect', x: 52, y: 108, width: 8, height: 52, radius: 0, fill: theme.accent },
        { kind: 'rect', x: headerX, y: 76, width: headerWidth, height: 2, radius: 0, fill: theme.ink },
        { kind: 'rect', x: headerX, y: 76, width: 24, height: 10, radius: 0, fill: theme.accent },
      ];
    case 'scientific-rule':
      return [
        { kind: 'rect', x: headerX, y: 78, width: headerWidth, height: 2, radius: 0, fill: theme.border },
        { kind: 'rect', x: headerX, y: 75, width: 84, height: 6, radius: 0, fill: theme.accent },
        { kind: 'rect', x: headerX + 92, y: 75, width: 12, height: 6, radius: 0, fill: theme.info },
      ];
    case 'clean-pill':
      return [
        { kind: 'rect', x: headerX, y: 78, width: headerWidth, height: 4, radius: 2, fill: theme.accentSoft },
        { kind: 'rect', x: headerX, y: 75, width: 76, height: 10, radius: 5, fill: theme.accent },
      ];
    case 'dark-accent':
      return [
        { kind: 'rect', x: headerX, y: 79, width: headerWidth, height: 1, radius: 0, fill: theme.border },
        { kind: 'rect', x: headerX, y: 76, width: 96, height: 6, radius: 3, fill: theme.coverAccent },
        { kind: 'rect', x: headerX + 104, y: 76, width: 32, height: 6, radius: 3, fill: theme.accent },
      ];
    default:
      return [
        { kind: 'rect', x: headerX, y: 80, width: headerWidth, height: 1, radius: 0, fill: theme.border },
        { kind: 'rect', x: headerX, y: 76, width: 104, height: 7, radius: 3, fill: theme.accent },
      ];
  }
}

function linkedStatMarks(
  slide: Slide,
  locale: LocaleTag,
  theme: SlideThemeSpec,
  occupiedTextMaxX: number,
  bodyBottomY: number,
): Mark[] {
  const stats = slide.linkedStats?.slice(0, 3) ?? [];
  if (!stats.length) return [];
  const marks: Mark[] = [];
  const pillW = 240;
  const gap = 14;
  const totalW = stats.length * pillW + (stats.length - 1) * gap;
  const startX = 1840 - totalW;
  const py = startX > occupiedTextMaxX + 24 ? 102 : Math.max(102, Math.min(248, bodyBottomY + 14));
  stats.forEach((stat, idx) => {
    const px = startX + idx * (pillW + gap);
    let raw = 0;
    if (stat.mode === 'sum') {
      raw = slide.rows.reduce((s, r) => s + r.value, 0);
    } else if (stat.mode === 'avg') {
      raw = slide.rows.length ? slide.rows.reduce((s, r) => s + r.value, 0) / slide.rows.length : 0;
    } else {
      raw = slide.rows[stat.rowIndex]?.value ?? 0;
    }
    const formatted = formatValue(locale, Number.isInteger(raw) ? raw : Math.round(raw * 10) / 10);
    const pillFill = theme.surface;
    marks.push({
      kind: 'rect',
      x: px,
      y: py,
      width: pillW,
      height: 46,
      radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10,
      fill: pillFill,
      stroke: theme.border,
      strokeWidth: 1,
      targetId: 'linked-stat:' + stat.id,
    });
    marks.push({
      kind: 'text',
      ...positionText(`${stat.label}: ${formatted}`, px + 14, py + 31, 20, 600),
      fill: theme.accent,
      backgroundFill: pillFill,
      textRole: 'chart',
      targetId: 'linked-stat:' + stat.id,
    });
  });
  return marks;
}

function chart(slide: Slide, top: number, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  if (!slide.rows.length) return [];
  const values = slide.rows.map(({ value }) => value);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const scale = (value: number) => 800 + 752 * (value - min) / (max - min || 1);
  const baseline = scale(0);
  const height = Math.min(84, 350 / slide.rows.length);
  const bottom = top + 40 + height * slide.rows.length;
  const open = (slide.chartStyle?.container ?? theme.plotStyle) === 'open';
  const cardBg = open ? theme.background : theme.surface;
  const marks: Mark[] = [
    open
      ? { kind: 'rect', x: 80, y: top, width: 1760, height: 2, radius: 0, fill: theme.border }
      : {
          kind: 'rect',
          x: 80,
          y: top,
          width: 1760,
          height: bottom - top + 20,
          radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius,
          fill: theme.surface,
          stroke: theme.border,
          strokeWidth: 1.25,
        },
    { kind: 'line', x1: baseline, y1: top + 32, x2: baseline, y2: bottom, stroke: theme.muted },
  ];
  slide.rows.forEach(({ label, value }, index) => {
    const y = top + 40 + index * height;
    const end = scale(value);
    const center = y + height / 2;
    const textBaseline = center + 9;
    if (value !== 0) {
      marks.push({
        kind: 'rect',
        x: Math.min(end, baseline),
        y: y + 8,
        width: Math.abs(end - baseline),
        height: height - 16,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 6,
        fill: value > 0 ? theme.accent : theme.muted,
        barBase: baseline,
      });
    }
    marks.push(
      { kind: 'text', ...positionText(label, 112, textBaseline, 26, 600), fill: theme.ink, backgroundFill: cardBg, textRole: 'chart' },
      { kind: 'text', ...positionText(formatValue(locale, value), 1808, textBaseline, 26, 400, 'end'), tabularNums: true, fill: theme.ink, backgroundFill: cardBg, textRole: 'chart' },
    );
  });
  return marks.map((mark) => ({ ...mark, targetId: 'chart' }));
}

export function compileSlide(
  slide: Slide,
  plan?: ReturnType<typeof planSlide>,
  locale: LocaleTag = 'en-US',
  deckTheme?: { id?: string; accent?: string; background?: string },
): Scene {
  const theme = resolveSlideTheme(deckTheme);
  const resolvedPlan = plan ?? planSlide(slide, theme.displayFont);
  const { title, body, chartTop, tone, groups, contentSlot, headerX = 80, headerWidth = 1760 } = resolvedPlan;
  const cover = tone === 'navy';
  const coverHeader = 'coverArtwork' in resolvedPlan || (title[0]?.y ?? 0) > 250;
  const background = cover ? theme.coverBg : theme.background;
  const marks: Mark[] = [];
  for (const { id, geometry, fill, shape } of slide.shapes ?? []) {
    const targetId = 'shape:' + id;
    marks.push(shape === 'ellipse'
      ? { kind: 'ellipse', ...geometry, fill, targetId }
      : { kind: 'rect', ...geometry, radius: shape === 'rounded' ? 18 : 0, fill, targetId });
  }
  if (title.length || body.length || slide.rows.length) {
    marks.push(...headerChrome(coverHeader, cover, headerX, headerWidth, theme,
      'coverTop' in resolvedPlan ? resolvedPlan.coverTop : undefined));
  }
  if (!cover) {
    const occupiedMaxX = Math.max(0, ...[...title, ...body].map((m) => m.bounds.x + m.bounds.width));
    const lastText = body.at(-1) ?? title.at(-1);
    const bodyBottomY = lastText ? lastText.bounds.y + lastText.bounds.height : 160;
    marks.push(...linkedStatMarks(slide, locale, theme, occupiedMaxX, bodyBottomY));
  }
  for (const line of title) {
    marks.push({
      ...line,
      kind: 'text',
      fill: cover ? theme.coverInk : theme.ink,
      backgroundFill: background,
      textRole: coverHeader ? 'cover' : 'heading',
      targetId: 'title',
    });
  }
  for (const line of body) {
    marks.push({
      ...line,
      kind: 'text',
      fill: cover ? theme.coverMuted : theme.muted,
      backgroundFill: background,
      textRole: 'body',
      targetId: 'body',
    });
  }

  const templateId = slide.template?.id ?? 'standard';
  if ('coverDetails' in resolvedPlan && resolvedPlan.coverDetails && resolvedPlan.coverArtwork) {
    for (const item of resolvedPlan.coverDetails) {
      marks.push(...item.title.map((line): Mark => ({ ...line, kind: 'text', fill: theme.coverInk,
        backgroundFill: background, textRole: 'chart', targetId: 'cover-accent' })));
      marks.push(...item.body.map((line): Mark => ({ ...line, kind: 'text', fill: theme.coverMuted,
        backgroundFill: background, textRole: 'chart', targetId: 'cover-accent' })));
    }
    if (resolvedPlan.coverDetails.length) {
      const right = Math.max(...resolvedPlan.coverDetails.flatMap(({ title, body }) =>
        [...title, ...body].map(({ bounds }) => bounds.x + bounds.width)));
      if (Number.isFinite(right) && right > headerX) {
        marks.push({ kind: 'line', x1: headerX, y1: resolvedPlan.detailTop, x2: right, y2: resolvedPlan.detailTop,
          stroke: theme.coverAccent, strokeWidth: 2, targetId: 'cover-accent' });
      }
    }
    marks.push(...resolvedPlan.coverArtwork.map((image): Mark => ({ ...image, kind: 'image', targetId: 'artwork' })));
  } else if (groupOrLegacyChartTemplates.has(templateId)) {
    marks.push(...compileGroups(groups, theme));
    marks.push(...chart(slide, chartTop, locale, theme));
  } else {
    marks.push(...compileVisualTemplate(slide, contentSlot, locale, theme));
  }

  const images = 'coverArtwork' in resolvedPlan ? [] : slide.reference?.images?.slice(0, 4) ?? [];
  const artworkTop = slide.rows.length && groupOrLegacyChartTemplates.has(templateId)
    ? chartTop + 92 + Math.min(84 * slide.rows.length, 350)
    : Math.max(320, chartTop);
  const artworkHeight = Math.min(320, 976 - artworkTop);
  if (images.length > 0 && artworkHeight >= 100) {
    const width = Math.min(560, (1760 - (images.length - 1) * 24) / images.length);
    images.forEach((assetSha256, index) => marks.push({
      kind: 'image', targetId: 'artwork', assetSha256, x: 80 + index * (width + 24), y: artworkTop, width, height: artworkHeight,
    }));
  }
  return { width: 1920, height: 1080, title: slide.title || 'Blank slide', background, marks };
}
