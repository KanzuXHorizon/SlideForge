import type { Slide } from '@slideforge/contracts';
import { describeTemplate } from '@slideforge/templates';
import { layoutText } from './text.js';
import { planGroups, usesGroupLayout } from './groups.js';
export { positionText } from './text.js';

export function planSlide(slide: Slide) {
  const template = slide.template ?? { id: 'standard' };
  const meta = describeTemplate(template.id);
  const { tone, archetype } = meta;
  const cover = archetype === 'cover' || archetype === 'divider' || archetype === 'statement';
  const titleSize = cover ? 72 : 54;
  const titleY = cover ? 380 : 152;
  const title = slide.title ? layoutText(slide.title, 80, titleY, 1760, titleSize, cover ? 88 : 66, 700) : [];
  const bodyTop = (title.at(-1)?.y ?? titleY - 66) + 64;
  const body = slide.body ? layoutText(slide.body, 80, bodyTop, 1760, cover ? 34 : 31, 46, 400) : [];
  const last = body.at(-1) ?? title.at(-1);
  const contentBottom = last ? last.bounds.y + last.bounds.height : 0;
  const contentTop = Math.max(304, Math.ceil((contentBottom + 36) / 8) * 8);
  const smart = planGroups(template, slide.items ?? [], contentTop, slide.rows.length > 0);
  const chartTop = smart.groups.length ? smart.bottom + 40 : contentTop;
  const chartHeight = 60 + Math.min(84 * slide.rows.length, 350);
  const isGroup = usesGroupLayout(template.id);
  const usesLegacyRowChart = (isGroup || template.id === 'standard') && slide.rows.length > 0;
  const canFit = smart.canFit &&
    (!cover || template.id === 'user_testimonial' || !slide.rows.length) &&
    (usesLegacyRowChart ? chartTop + chartHeight <= 1000 : Math.max(contentBottom, smart.bottom) <= 1000) &&
    [...title, ...body].every(({ bounds }) => bounds.width <= 1760) &&
    smart.groups.every((item) => [...item.title, ...item.body].every(({ bounds }) => bounds.x + bounds.width <= item.x + item.width - 32));
  return {
    title,
    body,
    chartTop,
    tone,
    groups: smart.groups,
    contentSlot: { x: 80, y: contentTop, width: 1760, height: Math.max(120, 992 - contentTop) },
    canFit,
  };
}
