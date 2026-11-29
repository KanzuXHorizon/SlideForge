import type { Slide } from '@slideforge/contracts';
import { layoutText } from './text.js';
export { positionText } from './text.js';

export function planSlide(slide: Slide) {
  const title = slide.title ? layoutText(slide.title, 80, 156, 1760, 56, 68, 700) : [];
  const bodyTop = (title.at(-1)?.y ?? 88) + 68;
  const body = slide.body ? layoutText(slide.body, 80, bodyTop, 1760, 33, 48, 400) : [];
  const last = body.at(-1) ?? title.at(-1);
  const contentBottom = last ? last.bounds.y + last.bounds.height : 0;
  const chartTop = Math.max(320, Math.ceil((contentBottom + 48) / 8) * 8);
  const chartHeight = 60 + Math.min(84 * slide.rows.length, 350);
  const canFit = (slide.rows.length === 0 ? contentBottom <= 1000 : chartTop + chartHeight <= 1000) &&
    [...title, ...body].every(({ bounds }) => bounds.width <= 1760);
  return { title, body, chartTop, canFit };
}
