import type { Slide } from '@slideforge/contracts';
import type { FontFamily } from '@slideforge/design-tokens';
import { describeTemplate } from '@slideforge/templates';
import { layoutText } from './text.js';
import { planGroups, usesGroupLayout } from './groups.js';
import { planTitleCover } from './cover.js';
export { positionText } from './text.js';

export function planSlide(slide: Slide, displayFont: FontFamily = 'sans') {
  const template = slide.template ?? { id: 'standard' };
  const meta = describeTemplate(template.id);
  const { tone, archetype } = meta;
  if (template.id === 'title' || template.id === 'cover') {
    const plan = planTitleCover(slide, displayFont);
    return {
      ...plan, tone, layoutMode: 'default' as const, groups: [], chartTop: plan.detailTop,
      contentSlot: { x: plan.headerX, y: plan.detailTop, width: plan.headerWidth, height: Math.max(0, 992 - plan.detailTop) },
    };
  }
  const cover = archetype === 'cover' || archetype === 'divider' || archetype === 'statement';
  const isGroup = usesGroupLayout(template.id);
  const splitMode = !cover && !isGroup && template.id !== 'standard'
    ? (slide.layout === 'split-left' ? 'split-left' : slide.layout === 'split-right' ? 'split-right' : 'default')
    : 'default';

  const titleSize = cover ? 72 : splitMode === 'default' ? 54 : 46;
  const titleLineHeight = cover ? 88 : splitMode === 'default' ? 66 : 56;
  const titleY = cover ? 360 : splitMode === 'default' ? 152 : 168;
  const textX = splitMode === 'split-right' ? 1260 : 80;
  const textMaxW = splitMode === 'default' ? 1760 : 580;

  const title = slide.title ? layoutText(slide.title, textX, titleY, textMaxW, titleSize, titleLineHeight, 700, displayFont) : [];
  const bodyTop = (title.at(-1)?.y ?? titleY - titleLineHeight) + (splitMode === 'default' ? 64 : 56);
  const body = slide.body
    ? layoutText(slide.body, textX, bodyTop, textMaxW, cover ? 34 : splitMode === 'default' ? 31 : 28, splitMode === 'default' ? 46 : 42, 400)
    : [];

  const last = body.at(-1) ?? title.at(-1);
  const contentBottom = last ? last.bounds.y + last.bounds.height : 0;
  const contentTop = Math.max(304, Math.ceil((contentBottom + 36) / 8) * 8);
  const contentSlot = splitMode === 'split-left'
    ? { x: 700, y: 120, width: 1140, height: 872 }
    : splitMode === 'split-right'
      ? { x: 80, y: 120, width: 1140, height: 872 }
      : { x: 80, y: contentTop, width: 1760, height: Math.max(120, 992 - contentTop) };

  const smart = planGroups(template, slide.items ?? [], contentTop, slide.rows.length > 0);
  const chartTop = smart.groups.length ? smart.bottom + 40 : contentTop;
  const chartHeight = 60 + Math.min(84 * slide.rows.length, 350);
  const usesLegacyRowChart = (isGroup || template.id === 'standard') && slide.rows.length > 0;
  const canFit = smart.canFit &&
    (!cover || template.id === 'user_testimonial' || !slide.rows.length) &&
    (usesLegacyRowChart ? chartTop + chartHeight <= 1000 : Math.max(contentBottom, smart.bottom) <= 1000) &&
    [...title, ...body].every(({ bounds }) => bounds.width <= textMaxW) &&
    smart.groups.every((item) => [...item.title, ...item.body].every(({ bounds }) => bounds.x + bounds.width <= item.x + item.width - 32));

  return {
    title,
    body,
    chartTop,
    tone,
    layoutMode: splitMode,
    headerX: textX,
    headerWidth: textMaxW,
    groups: smart.groups,
    contentSlot,
    canFit,
  };
}
