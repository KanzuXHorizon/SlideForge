import type { Slide } from '@slideforge/contracts';
import { describeTemplate } from '@slideforge/templates';
import { layoutText } from './text.js';
import { planGroups } from './groups.js';
export { positionText } from './text.js';

export function planSlide(slide: Slide) {
  const template = slide.template ?? { id: 'standard' };
  const { tone } = describeTemplate(template.id);
  const cover = template.id === 'cover';
  const titleSize = cover ? 76 : 56;
  const titleY = cover ? 408 : 156;
  const title = slide.title ? layoutText(slide.title, 80, titleY, 1760, titleSize, cover ? 92 : 68, 700) : [];
  const bodyTop = (title.at(-1)?.y ?? titleY - 68) + 68;
  const body = slide.body ? layoutText(slide.body, 80, bodyTop, 1760, cover ? 36 : 33, 48, 400) : [];
  const last = body.at(-1) ?? title.at(-1);
  const contentBottom = last ? last.bounds.y + last.bounds.height : 0;
  const contentTop = Math.max(320, Math.ceil((contentBottom + 48) / 8) * 8);
  const smart = planGroups(template, slide.items ?? [], contentTop, slide.rows.length > 0);
  const chartTop = smart.groups.length ? smart.bottom + 40 : contentTop;
  const chartHeight = 60 + Math.min(84 * slide.rows.length, 350);
  const canFit = smart.canFit && (!cover || !slide.rows.length) &&
    (slide.rows.length === 0 ? Math.max(contentBottom, smart.bottom) <= 1000 : chartTop + chartHeight <= 1000) &&
    [...title, ...body].every(({ bounds }) => bounds.width <= 1760) &&
    smart.groups.every((item) => [...item.title, ...item.body].every(({ bounds }) => bounds.x + bounds.width <= item.x + item.width - 32));
  return { title, body, chartTop, tone, groups: smart.groups, canFit };
}
