import type { Slide } from '@slideforge/contracts';
import { chartKpiComposition, stackItemRange } from '@slideforge/contracts';
import type { FontFamily } from '@slideforge/design-tokens';
import { typographyRoles } from '@slideforge/design-tokens';
import { describeTemplate } from '@slideforge/templates';
import { layoutText } from './text.js';
import { planGroups, usesGroupLayout } from './groups.js';
import { planTitleCover } from './cover.js';
export { layoutText, positionText } from './text.js';

export function planSlide(slide: Slide, displayFont: FontFamily = 'sans') {
  const template = slide.template ?? { id: 'standard' };
  const meta = describeTemplate(template.id);
  const { tone, archetype } = meta;
  if (template.id === 'title' || template.id === 'cover') {
    const plan = planTitleCover(slide, displayFont);
    return {
      ...plan, subtitle: [] as ReturnType<typeof layoutText>, tone, layoutMode: 'default' as const, groups: [], chartTop: plan.detailTop,
      contentSlot: { x: plan.headerX, y: plan.detailTop, width: plan.headerWidth, height: Math.max(0, 992 - plan.detailTop) },
    };
  }
  const cover = archetype === 'cover' || archetype === 'divider' || (template.id === 'headline2' && slide.layout !== 'light' && slide.layout !== 'manifesto') || (archetype === 'statement' && template.id !== 'headline2');
  const isStatement = template.id === 'headline2';
  const isManifesto = isStatement && slide.layout === 'manifesto';
  const isFullBleedPhoto = template.id === 'image' && slide.layout === 'photo-full-bleed';
  const isPhotoSplit = template.id === 'image' && (slide.layout === 'photo-split-left' || slide.layout === 'photo-split-right');
  const isGroup = usesGroupLayout(template.id);
  const sideVisual = template.id === 'standard' && !(slide.items?.length) && !slide.rows.length
    ? slide.shapes?.find((s) => s.shape === 'image' && s.geometry.width >= 480 && s.geometry.height >= 300 &&
      (s.geometry.x >= 900 || s.geometry.x + s.geometry.width <= 980))
    : undefined;
  const sideVisualOnRight = Boolean(sideVisual && sideVisual.geometry.x >= 900);
  const sideVisualOnLeft = Boolean(sideVisual && sideVisual.geometry.x + sideVisual.geometry.width <= 980);
  const splitMode = !cover && !isStatement && !isGroup && !isFullBleedPhoto && !isPhotoSplit && template.id !== 'standard'
    ? (slide.layout === 'split-left' ? 'split-left' : slide.layout === 'split-right' ? 'split-right' : 'default')
    : 'default';

  const titleSize = isManifesto
    ? (slide.title.length <= 34 ? 92 : 76)
    : cover || isStatement || isFullBleedPhoto ? 72 : (splitMode === 'default' && !isPhotoSplit ? 54 : 46);
  const titleLineHeight = isManifesto
    ? titleSize + 16
    : cover || isStatement || isFullBleedPhoto ? 88 : (splitMode === 'default' && !isPhotoSplit ? 66 : 56);
  const rawSubtitle = slide.visualData?.subtitle?.trim() ?? '';
  const titleOnlyStatement = isManifesto && Boolean(slide.title.trim()) && !slide.body.trim() && !rawSubtitle
    && !slide.visualData?.sourceLabel?.trim() && !slide.visualData?.mediaMeta?.assetSha256
    && !slide.items?.length && !slide.shapes?.length && !slide.reference?.images?.length && !slide.rows.length;
  const defaultTitleY = isManifesto
    ? 390
    : isFullBleedPhoto
      ? 520
      : isStatement
        ? 280
        : cover
          ? 360
          : sideVisual
            ? Math.max(220, Math.round(sideVisual.geometry.y + sideVisual.geometry.height * 0.24))
            : (splitMode === 'default' && !isPhotoSplit ? 152 : 168);
  const splitTextW = splitMode !== 'default' && (slide.body.length > 90 || slide.title.length > 52) ? 660 : 580;
  const textX = slide.layout === 'photo-split-right'
    ? 1020
    : sideVisualOnLeft && sideVisual
      ? sideVisual.geometry.x + sideVisual.geometry.width + 60
      : splitMode === 'split-right'
        ? 1840 - splitTextW
        : 80;
  const textMaxW = isPhotoSplit
    ? 820
    : isFullBleedPhoto
      ? 960
      : sideVisualOnRight && sideVisual
        ? Math.max(480, sideVisual.geometry.x - 140)
        : sideVisualOnLeft
          ? Math.max(480, 1840 - textX)
          : splitMode === 'default'
            ? 1760
            : splitTextW;

  const eyebrowStyle = typographyRoles.eyebrow;
  const hasEyebrow = Boolean(rawSubtitle && template.id !== 'section');
  const isShortTag = !isStatement && !/[.!?]$/u.test(rawSubtitle) && rawSubtitle.length <= 42;
  const eyebrowText = isStatement || isShortTag ? rawSubtitle.toUpperCase() : rawSubtitle;
  const eyebrowY = isStatement ? (isManifesto ? 304 : 224) : Math.max(122, defaultTitleY - 18);
  const eyebrow = hasEyebrow
    ? layoutText(
        eyebrowText,
        textX,
        eyebrowY,
        isStatement ? Math.min(1120, textMaxW) : textMaxW,
        isStatement || isShortTag ? eyebrowStyle.size : 22,
        isStatement || isShortTag ? eyebrowStyle.lineHeight : 30,
        isStatement || isShortTag ? eyebrowStyle.weight : 600,
      )
    : [];
  const eyebrowBaseline = eyebrow.at(-1)?.y;
  const titleY = eyebrowBaseline === undefined
    ? defaultTitleY
    : eyebrowBaseline + (isManifesto ? 116 : isStatement ? 96 : 56);
  const titleLines = slide.title ? layoutText(slide.title, textX, titleY, textMaxW, titleSize, titleLineHeight, 700, displayFont) : [];
  const titleShift = titleOnlyStatement && titleLines.length
    ? 540 - (Math.min(...titleLines.map(({ bounds }) => bounds.y))
      + Math.max(...titleLines.map(({ bounds }) => bounds.y + bounds.height))) / 2
    : 0;
  const title = titleShift ? titleLines.map((line) => ({
    ...line, y: line.y + titleShift, bounds: { ...line.bounds, y: line.bounds.y + titleShift },
  })) : titleLines;
  const bodyTop = (title.at(-1)?.y ?? titleY - titleLineHeight) + (isManifesto ? 74 : splitMode === 'default' ? 64 : 56);
  const rendersBodyInWidget = template.id === 'user_testimonial';
  const body = slide.body && !rendersBodyInWidget
    ? layoutText(slide.body, textX, bodyTop, textMaxW, isManifesto ? 36 : (cover || isStatement || isFullBleedPhoto ? 34 : splitMode === 'default' ? 31 : 28), splitMode === 'default' ? 48 : 42, 400)
    : [];

  const subtitle = eyebrow;

  const last = body.at(-1) ?? title.at(-1);
  const contentBottom = last ? last.bounds.y + last.bounds.height : 0;
  const contentTop = isStatement
    ? ((slide.items?.length ?? 0) > 0 ? Math.max(contentBottom + 48, 640) : Math.max(contentBottom + 44, isManifesto ? 460 : 420))
    : Math.max(304, Math.ceil((contentBottom + 36) / 8) * 8);
  const kpiLead = chartKpiComposition(slide)?.placement === 'lead';
  const kpiSlot = kpiLead ? { x: 80, y: contentTop, width: 420, height: Math.max(0, 944 - contentTop) } : undefined;
  const contentSlot = kpiSlot
    ? { x: 552, y: contentTop, width: 1288, height: Math.max(120, 944 - contentTop) }
    : isPhotoSplit
    ? (slide.layout === 'photo-split-right'
      ? { x: 80, y: 120, width: 880, height: 820 }
      : { x: 960, y: 120, width: 880, height: 820 })
    : splitMode === 'split-left'
      ? { x: 80 + splitTextW + 40, y: 120, width: 1760 - splitTextW - 40, height: 820 }
      : splitMode === 'split-right'
        ? { x: 80, y: 120, width: 1760 - splitTextW - 40, height: 820 }
        : { x: 80, y: contentTop, width: 1760, height: Math.max(120, 944 - contentTop) };

  const smart = planGroups(template, slide.items ?? [], contentTop, slide.rows.length > 0, slide.layout);
  const chartTop = smart.groups.length ? smart.bottom + 40 : contentTop;
  const chartHeight = 60 + Math.min(84 * slide.rows.length, 350);
  const usesLegacyRowChart = (isGroup || template.id === 'standard') && slide.rows.length > 0;
  const withinVariantCapacity = template.id !== 'stackDiagram' || (slide.items?.length ?? 0) <= stackItemRange(slide.layout).max;
  const canFit = smart.canFit &&
    withinVariantCapacity &&
    ((!cover && !isStatement) || template.id === 'user_testimonial' || !slide.rows.length) &&
    (usesLegacyRowChart ? chartTop + chartHeight <= 1000 : Math.max(contentBottom, smart.bottom) <= 1000) &&
    [...title, ...body, ...subtitle].every(({ bounds }) => bounds.width <= textMaxW) &&
    smart.groups.every((item) => [...item.title, ...item.body].every(({ bounds }) => bounds.x + bounds.width <= item.x + item.width - 32));

  return {
    title,
    titleOnlyStatement,
    body,
    subtitle,
    chartTop,
    tone: isStatement && slide.layout === 'light' ? ('paper' as const) : tone,
    layoutMode: splitMode,
    headerX: textX,
    headerWidth: textMaxW,
    groups: smart.groups,
    contentSlot,
    kpiSlot,
    canFit: canFit && (!kpiSlot || kpiSlot.height >= 390),
  };
}
