import type { Deck, LocaleTag, Slide } from '@slideforge/contracts';
import { chartKpiComposition, linkedStatisticValue, linkedStatisticValueKey, usesLegacyRowsChart, visibleLinkedStatisticLimit } from '@slideforge/contracts';
import { measureText, resolveSlideTheme, type SlideThemeSpec } from '@slideforge/design-tokens';
import { formatStatisticValue, formatValue } from '@slideforge/i18n';
import { layoutText, planSlide, positionText } from '@slideforge/layout';
import { editorialPhotoKey, type Mark, type Scene } from '@slideforge/scene';
import { compileVisualTemplate, formatMeasure } from '@slideforge/visuals';
import { compileGroups } from './groups.js';

export type CompileContext = {
  index?: number;
  total?: number;
  brand?: NonNullable<Deck['theme']>['brand'];
  master?: NonNullable<Deck['theme']>['master'];
  reportKpi?: string;
  assetDimensions?: ReadonlyMap<string, { width: number; height: number }>;
};

function headerChrome(
  coverHeader: boolean,
  cover: boolean,
  headerX: number,
  headerWidth: number,
  theme: SlideThemeSpec,
  titleTop?: number,
  isStatement = false,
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
        ...(isStatement ? [] : [{ kind: 'rect' as const, x: 52, y: 108, width: 8, height: 52, radius: 0, fill: theme.accent }]),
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
  heroId?: string,
): Mark[] {
  const stats = slide.linkedStats?.filter(({ id }) => id !== heroId).slice(0, visibleLinkedStatisticLimit) ?? [];
  if (!stats.length) return [];
  const marks: Mark[] = [];
  const pillW = 240;
  const gap = 14;
  const totalW = stats.length * pillW + (stats.length - 1) * gap;
  const startX = 1840 - totalW;
  const py = startX > occupiedTextMaxX + 24 ? 102 : Math.max(102, Math.min(248, bodyBottomY + 14));
  stats.forEach((stat, idx) => {
    const px = startX + idx * (pillW + gap);
    const raw = linkedStatisticValue(stat, slide);
    const formatted = raw === undefined ? '—' : formatStatisticValue(locale, raw, stat.mode === 'changePercent');
    const fullLabel = stat.label.trim() || 'KPI';
    const label = Array.from(fullLabel);
    let text = `${fullLabel}: ${formatted}`;
    while (label.length && measureText(text, 20, 600).width > pillW - 28) {
      label.pop();
      text = `${label.join('')}…: ${formatted}`;
    }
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
      ...positionText(text, px + 14, py + 31, 20, 600),
      fill: theme.ink,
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
  deckTheme?: { id?: string; accent?: string; background?: string; brand?: NonNullable<Deck['theme']>['brand']; master?: NonNullable<Deck['theme']>['master'] },
  context: CompileContext = {},
): Scene {
  const theme = resolveSlideTheme(deckTheme);
  const resolvedPlan = plan ?? planSlide(slide, theme.displayFont);
  const { title, body, subtitle = [], chartTop, tone, groups, contentSlot, headerX = 80, headerWidth = 1760 } = resolvedPlan;
  const templateId = slide.template?.id ?? 'standard';
  const singleLink = !slide.rows.length && slide.linkedStats?.length === 1 ? slide.linkedStats[0] : undefined;
  const heroStat = templateId === 'action-number' && !slide.visualData?.metrics?.length
    ? (context.reportKpi ? slide.linkedStats?.find(({ id }) => id === context.reportKpi) : singleLink)
    : undefined;
  const heroValue = heroStat && linkedStatisticValue(heroStat, slide);
  const heroSlide = heroStat && heroValue !== undefined ? {
    ...slide, visualData: { ...slide.visualData, metrics: [{
      label: heroStat.label, value: heroValue, unit: heroStat.mode === 'changePercent' ? '%'
        : heroStat.mode === 'count' ? undefined : slide.visualData?.valueUnit,
    }] },
  } : slide;
  const chartKpi = chartKpiComposition(slide);
  const kpiSlot = 'kpiSlot' in resolvedPlan ? resolvedPlan.kpiSlot : undefined;
  const chartSlide = chartKpi
    ? { ...heroSlide, chartStyle: { ...heroSlide.chartStyle, focusSeriesIndex: chartKpi.seriesIndex } }
    : heroSlide;
  const fullBleedPhoto = templateId === 'image' && slide.layout === 'photo-full-bleed';
  const cover = tone === 'navy' && !((templateId === 'headline2' || templateId === 'title') && (slide.layout === 'light' || slide.layout === 'manifesto'));
  const coverHeader = 'coverArtwork' in resolvedPlan || ((title[0]?.y ?? 0) > 250 && templateId !== 'headline2' && !fullBleedPhoto);
  const background = cover || fullBleedPhoto ? theme.coverBg : theme.background;
  const brand = context.brand ?? deckTheme?.brand;
  const master = context.master ?? deckTheme?.master;
  const slideKind = (templateId === 'title' || templateId === 'cover')
    ? 'cover'
    : templateId === 'section'
      ? 'divider'
      : (templateId === 'headline2' || templateId === 'user_testimonial')
        ? 'statement'
        : (fullBleedPhoto || slide.layout === 'photo-split-left' || slide.layout === 'photo-split-right')
          ? 'photo'
          : 'content';
  const suppressed = Boolean(slideKind !== 'content' && master?.suppressOn?.includes(slideKind));
  const override = slide.visualData?.masterOverride;
  const headerStyle = override?.headerStyle ?? (
    override?.hideHeader || suppressed || master?.header?.show === false || slide.layout === 'manifesto' || fullBleedPhoto || chartKpi
      ? 'none'
      : (master?.header?.style ?? 'theme')
  );
  const hideFooter = Boolean(override?.hideFooter || suppressed);
  const hideLogo = Boolean(override?.hideLogo || suppressed || brand?.logoPlacement === 'none');
  const marks: Mark[] = [];

  if (templateId === 'title' && slide.layout === 'light' && slide.visualData?.mediaMeta?.assetSha256) {
    marks.push({
      kind: 'image', x: 0, y: 0, width: 1920, height: 1080, fit: 'cover',
      assetSha256: slide.visualData.mediaMeta.assetSha256, targetId: 'artwork',
    });
  }
  if (fullBleedPhoto) {
    const bgAsset = slide.visualData?.mediaMeta?.assetSha256 ?? slide.reference?.images?.[0];
    if (bgAsset) {
      marks.push({ kind: 'image', x: 0, y: 0, width: 1920, height: 1080, fit: 'cover', assetSha256: bgAsset,
        alt: slide.visualData?.mediaMeta?.alt, targetId: 'artwork', sharedKey: editorialPhotoKey });
    } else {
      marks.push({ kind: 'rect', x: 0, y: 0, width: 1920, height: 1080, fill: '#0B1220', targetId: 'artwork' });
    }
    const overlayMode = slide.visualData?.mediaMeta?.overlay ?? 'gradient-left';
    if (overlayMode !== 'none') {
      marks.push({
        kind: 'rect', x: 0, y: 0, width: 1920, height: 1080, fill: '#0B1220',
        gradient: overlayMode === 'gradient-bottom'
          ? { from: '#0B1220', to: '#0B1220', direction: 'vertical', fromOpacity: 0.18, toOpacity: 0.84 }
          : overlayMode === 'dark-scrim'
            ? { from: '#0B1220', to: '#0B1220', direction: 'horizontal', fromOpacity: 0.62, toOpacity: 0.62 }
            : { from: '#0B1220', to: '#0B1220', direction: 'horizontal', fromOpacity: 0.82, toOpacity: 0.22 },
        targetId: 'artwork',
      });
    }
  }

  for (const { id, geometry, fill, shape, text, alt, assetSha256, crop } of slide.shapes ?? []) {
    const targetId = 'shape:' + id;
    if (shape === 'image' && assetSha256) {
      marks.push({
        kind: 'image',
        ...geometry,
        assetSha256,
        ...(alt ? { alt } : {}),
        ...(crop ? {
          crop: {
            x: geometry.x + crop.x * geometry.width,
            y: geometry.y + crop.y * geometry.height,
            width: crop.width * geometry.width,
            height: crop.height * geometry.height,
          },
        } : {}),
        targetId,
      });
    } else if (shape === 'text' && text?.trim()) {
      const fontSize = Math.min(72, Math.max(22, Math.round(geometry.height * 0.58)));
      marks.push({
        kind: 'text',
        ...positionText(text.trim(), geometry.x, geometry.y + fontSize, fontSize, 700),
        fill,
        backgroundFill: background,
        textRole: 'chart',
        targetId,
      });
    } else {
      marks.push(shape === 'ellipse'
        ? { kind: 'ellipse', ...geometry, fill, targetId }
        : { kind: 'rect', ...geometry, radius: shape === 'rounded' ? 18 : 0, fill, targetId });
    }
  }
  if (!suppressed && master?.header?.showProgress && context.total && context.total > 1) {
    const pct = Math.max(0.05, Math.min(1, ((context.index ?? 0) + 1) / context.total));
    marks.push({ kind: 'rect', x: 0, y: 0, width: Math.round(1920 * pct), height: 4, radius: 0, fill: theme.accent, targetId: 'master-progress' });
  }
  if (title.length || body.length || slide.rows.length) {
    if (headerStyle === 'minimal') {
      marks.push({ kind: 'rect', x: headerX, y: 74, width: 72, height: 3, radius: 0, fill: cover ? theme.coverAccent : theme.accent, targetId: 'master-header' });
    } else if (headerStyle === 'theme') {
      marks.push(...headerChrome(coverHeader, cover, headerX, headerWidth, theme,
        'coverTop' in resolvedPlan ? resolvedPlan.coverTop : undefined, templateId === 'headline2'));
    }
  }
  const hasExplicitCapsEyebrow = subtitle.length > 0 && subtitle.every((line) => line.text === line.text.toUpperCase());
  if (!suppressed && master?.header?.label?.trim() && !cover && !fullBleedPhoto && slide.layout !== 'manifesto' && headerStyle !== 'none' && !hasExplicitCapsEyebrow) {
    marks.push({
      kind: 'text',
      ...positionText(master.header.label.trim(), headerX, 104, 20, 600),
      fill: theme.muted,
      backgroundFill: background,
      textRole: 'reference',
      targetId: 'master-header',
    });
  }
  if (!cover && !fullBleedPhoto) {
    const occupiedMaxX = Math.max(0, ...[...title, ...body].map((m) => m.bounds.x + m.bounds.width));
    const lastText = body.at(-1) ?? title.at(-1);
    const bodyBottomY = lastText ? lastText.bounds.y + lastText.bounds.height : 160;
    marks.push(...linkedStatMarks(slide, locale, theme, occupiedMaxX, bodyBottomY, chartKpi?.stat.id ?? (heroSlide !== slide ? heroStat?.id : undefined)));
  }
  if (chartKpi && kpiSlot) {
    const { x, y, width, height } = kpiSlot;
    const base = y + Math.round(height * 0.34);
    const unit = chartKpi.stat.mode === 'changePercent' ? '%'
      : chartKpi.stat.mode === 'count' ? '' : slide.visualData?.valueUnit?.trim() ?? '';
    const value = formatMeasure(locale, chartKpi.value, unit);
    const valueSize = [104, 80, 64, 48, 36].find((size) => measureText(value, size, 700).width <= width) ?? 36;
    const valueLines = layoutText(value, x, base + 76, width, valueSize, valueSize + 8, 700);
    const detailBaseline = (valueLines.at(-1)?.y ?? base + 76) + 50;
    const lines = [
      ...valueLines.map((line) => ({ ...line, fill: theme.accentAccessible, tabularNums: true,
        ...(valueLines.length === 1 && { sharedKey: linkedStatisticValueKey(chartKpi.stat.id) }),
      })),
      ...layoutText(chartKpi.stat.label, x, detailBaseline, width, 28, 36, 600).map((line) => ({ ...line, fill: theme.ink })),
    ];
    marks.push(...lines.map((line): Mark => ({ kind: 'text', ...line, backgroundFill: background,
      textRole: 'body', targetId: 'linked-stat:' + chartKpi.stat.id })));
  }
  const textInk = fullBleedPhoto ? '#FFFFFF' : (cover ? theme.coverInk : theme.ink);
  const textMuted = fullBleedPhoto ? '#E2E8F0' : (cover ? theme.coverMuted : theme.muted);
  const textBg = fullBleedPhoto ? '#0B1220' : background;
  for (const line of title) {
    marks.push({
      ...line,
      kind: 'text',
      fill: textInk,
      backgroundFill: textBg,
      textRole: coverHeader || fullBleedPhoto ? 'cover' : 'heading',
      targetId: 'title',
    });
  }
  for (const line of body) {
    marks.push({
      ...line,
      kind: 'text',
      fill: textMuted,
      backgroundFill: textBg,
      textRole: 'body',
      targetId: 'body',
    });
  }
  for (const line of subtitle) {
    marks.push({
      ...line,
      kind: 'text',
      fill: fullBleedPhoto ? '#93C5FD' : (cover ? theme.coverAccent : theme.accentAccessible),
      backgroundFill: textBg,
      textRole: 'chart',
      targetId: 'title',
    });
  }

  if ('coverDetails' in resolvedPlan && resolvedPlan.coverDetails && resolvedPlan.coverArtwork) {
    const detailInk = cover ? theme.coverInk : theme.ink;
    const detailMuted = cover ? theme.coverMuted : theme.muted;
    const detailAccent = cover ? theme.coverAccent : theme.accent;
    for (const item of resolvedPlan.coverDetails) {
      marks.push(...item.title.map((line): Mark => ({ ...line, kind: 'text', fill: detailInk,
        backgroundFill: background, textRole: 'chart', targetId: 'cover-accent' })));
      marks.push(...item.body.map((line): Mark => ({ ...line, kind: 'text', fill: detailMuted,
        backgroundFill: background, textRole: 'chart', targetId: 'cover-accent' })));
    }
    if (resolvedPlan.coverDetails.length) {
      const right = Math.max(...resolvedPlan.coverDetails.flatMap(({ title, body }) =>
        [...title, ...body].map(({ bounds }) => bounds.x + bounds.width)));
      if (Number.isFinite(right) && right > headerX) {
        marks.push({ kind: 'line', x1: headerX, y1: resolvedPlan.detailTop, x2: right, y2: resolvedPlan.detailTop,
          stroke: detailAccent, strokeWidth: 2, targetId: 'cover-accent' });
      }
    }
    marks.push(...resolvedPlan.coverArtwork.map((image): Mark => ({ ...image, kind: 'image', targetId: 'artwork' })));
  } else if (fullBleedPhoto) {
    // Full-bleed image and overlay scrim already emitted above.
  } else if (usesLegacyRowsChart(templateId)) {
    marks.push(...compileGroups(groups, theme, slide.layout));
    marks.push(...chart(slide, chartTop, locale, theme));
  } else if (!('titleOnlyStatement' in resolvedPlan && resolvedPlan.titleOnlyStatement)) {
    marks.push(...compileVisualTemplate(chartSlide, contentSlot, locale, theme,
      heroStat && heroSlide !== slide ? linkedStatisticValueKey(heroStat.id) : undefined));
  }

  const mediaHandlesImages = new Set(['image', 'textgrid_photos', 'collage', 'team', 'long_bio', 'textgrid_carousel', 'logogrid', 'contactus', 'video']).has(templateId);
  const images = ('coverArtwork' in resolvedPlan || mediaHandlesImages) ? [] : slide.reference?.images?.slice(0, 4) ?? [];
  const artworkTop = slide.rows.length && usesLegacyRowsChart(templateId)
    ? chartTop + 92 + Math.min(84 * slide.rows.length, 350)
    : Math.max(320, chartTop);
  const artworkHeight = Math.min(320, 976 - artworkTop);
  if (images.length > 0 && artworkHeight >= 100) {
    const width = Math.min(560, (1760 - (images.length - 1) * 24) / images.length);
    images.forEach((assetSha256, index) => marks.push({
      kind: 'image', targetId: 'artwork', assetSha256, x: 80 + index * (width + 24), y: artworkTop, width, height: artworkHeight,
    }));
  }

  const darkSurface = cover || theme.isDark || fullBleedPhoto;
  const logoSha = darkSurface ? (brand?.darkLogoSha256 ?? brand?.primaryLogoSha256) : brand?.primaryLogoSha256;
  const logoPlacement = brand?.logoPlacement ?? 'top-right';
  const logoH = brand?.logoMaxHeight ?? 44;
  const logoW = Math.round(logoH * 3);
  if (logoSha && !hideLogo && logoPlacement !== 'none') {
    const lx = logoPlacement === 'bottom-left' ? 80 : 1840 - logoW;
    const ly = logoPlacement === 'top-right' ? 88 : 996 - logoH;
    marks.push({ kind: 'image', assetSha256: logoSha, x: lx, y: ly, width: logoW, height: logoH, fit: 'contain', targetId: 'brand-logo' });
  }

  if (!hideFooter) {
    const explicitFooter = slide.visualData?.footer?.trim();
    const leftText = explicitFooter || master?.footer?.left?.trim() || '';
    const centerText = master?.footer?.center?.trim() || '';
    const slideNum = master?.footer?.showSlideNumber && context.index !== undefined
      ? (master.footer.showTotalSlides && context.total ? `${context.index + 1} / ${context.total}` : `${context.index + 1}`)
      : '';
    const rightText = [master?.footer?.right?.trim(), slideNum].filter(Boolean).join(' · ');
    const footerSize = explicitFooter && !centerText && !rightText ? 28 : 22;
    const footerBg = fullBleedPhoto ? '#0B1220' : background;
    const footerInk = fullBleedPhoto ? '#E2E8F0' : (cover ? theme.coverMuted : theme.muted);
    const leftOffset = logoSha && !hideLogo && logoPlacement === 'bottom-left' ? logoW + 24 : 0;
    const rightOffset = logoSha && !hideLogo && logoPlacement === 'bottom-right' ? logoW + 24 : 0;
    if (leftText) {
      marks.push({
        kind: 'text',
        ...positionText(leftText, 80 + leftOffset, 986, footerSize, 600),
        fill: footerInk,
        backgroundFill: footerBg,
        textRole: 'reference',
        targetId: 'footer',
      });
    }
    if (centerText) {
      marks.push({
        kind: 'text',
        ...positionText(centerText, 960, 986, footerSize, 400, 'middle' as 'start' | 'end'),
        fill: footerInk,
        backgroundFill: footerBg,
        textRole: 'reference',
        targetId: 'footer',
      });
    }
    if (rightText) {
      marks.push({
        kind: 'text',
        ...positionText(rightText, 1840 - rightOffset, 986, footerSize, 600, 'end'),
        tabularNums: true,
        fill: footerInk,
        backgroundFill: footerBg,
        textRole: 'reference',
        targetId: 'footer',
      });
    }
  }
  if (context.assetDimensions?.size) {
    for (let i = 0; i < marks.length; i++) {
      const mark = marks[i]!;
      if (mark.kind === 'image' && (mark.intrinsicWidth === undefined || mark.intrinsicHeight === undefined)) {
        const dims = context.assetDimensions.get(mark.assetSha256);
        if (dims) {
          marks[i] = { ...mark, intrinsicWidth: dims.width, intrinsicHeight: dims.height };
        }
      }
    }
  }
  return { width: 1920, height: 1080, title: slide.title || 'Blank slide', background, marks };
}
