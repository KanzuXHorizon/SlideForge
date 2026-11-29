import type { Slide } from '@slideforge/contracts';
import { planSlide, positionText } from '@slideforge/layout';
import type { Mark, Scene } from '@slideforge/scene';

const ink = '#192c48';
const muted = '#456078';
const accent = '#9a431b';

function chart(slide: Slide, top: number): Mark[] {
  if (!slide.rows.length) return [];
  const values = slide.rows.map(({ value }) => value);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const scale = (value: number) => 800 + 752 * (value - min) / (max - min || 1);
  const baseline = scale(0);
  const height = Math.min(84, 350 / slide.rows.length);
  const bottom = top + 40 + height * slide.rows.length;
  const marks: Mark[] = [
    { kind: 'rect', x: 80, y: top, width: 1760, height: bottom - top + 20, radius: 18, fill: '#edf2f8' },
    { kind: 'line', x1: baseline, y1: top + 32, x2: baseline, y2: bottom, stroke: '#637489' },
  ];
  const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 5 });
  const scientific = new Intl.NumberFormat('en', { notation: 'scientific', maximumSignificantDigits: 5 });
  slide.rows.forEach(({ label, value }, index) => {
    const y = top + 40 + index * height;
    const end = scale(value);
    const center = y + height / 2;
    const textBaseline = center + 9;
    if (value !== 0) {
      marks.push({
        kind: 'rect', x: Math.min(end, baseline), y: y + 8, width: Math.abs(end - baseline),
        height: height - 16, radius: 6, fill: value > 0 ? accent : muted, barBase: baseline,
      });
    }
    marks.push(
      { kind: 'text', ...positionText(label, 112, textBaseline, 26, 600), fill: ink },
      { kind: 'text', ...positionText((Math.abs(value) < 0.001 && value !== 0 ? scientific : number).format(value), 1808, textBaseline, 26, 400, 'end'), fill: ink },
    );
  });
  return marks.map((mark) => ({ ...mark, targetId: 'chart' }));
}

export function compileSlide(slide: Slide, plan: ReturnType<typeof planSlide> = planSlide(slide)): Scene {
  const { title, body, chartTop } = plan;
  const marks: Mark[] = [];
  if (title.length || body.length || slide.rows.length) {
    marks.push({ kind: 'rect', x: 80, y: 80, width: 104, height: 8, radius: 4, fill: accent });
  }
  for (const line of title) marks.push({ ...line, kind: 'text', fill: ink, targetId: 'title' });
  for (const line of body) marks.push({ ...line, kind: 'text', fill: muted, targetId: 'body' });
  marks.push(...chart(slide, chartTop));
  const images = slide.reference?.images?.slice(0, 4) ?? [];
  const artworkTop = slide.rows.length
    ? chartTop + 92 + Math.min(84 * slide.rows.length, 350)
    : Math.max(320, chartTop);
  const artworkHeight = Math.min(320, 976 - artworkTop);
  if (images.length > 0 && artworkHeight >= 100) {
    const width = Math.min(560, (1760 - (images.length - 1) * 24) / images.length);
    images.forEach((assetSha256, index) => marks.push({
      kind: 'image', targetId: 'artwork', assetSha256, x: 80 + index * (width + 24), y: artworkTop, width, height: artworkHeight,
    }));
  }
  return { width: 1920, height: 1080, title: slide.title || 'Blank slide', background: '#f8fafc', marks };
}
