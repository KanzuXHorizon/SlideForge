import type { Slide } from '@slideforge/contracts';
import { planSlide } from '@slideforge/layout';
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
        height: height - 16, radius: 6, fill: value > 0 ? accent : muted,
      });
    }
    marks.push(
      { kind: 'text', x: 112, y: textBaseline, text: label, fill: ink, size: 26, weight: 600 },
      { kind: 'text', x: 1808, y: textBaseline, text: (Math.abs(value) < 0.001 && value !== 0 ? scientific : number).format(value), fill: ink, size: 26, align: 'end' },
    );
  });
  return marks;
}

export function compileSlide(slide: Slide): Scene {
  const { title, body, chartTop } = planSlide(slide);
  const marks: Mark[] = [];
  if (title.length || body.length || slide.rows.length) {
    marks.push({ kind: 'rect', x: 80, y: 80, width: 104, height: 8, radius: 4, fill: accent });
  }
  for (const line of title) marks.push({ ...line, kind: 'text', x: 80, fill: ink, weight: 700 });
  for (const line of body) marks.push({ ...line, kind: 'text', x: 80, fill: muted });
  marks.push(...chart(slide, chartTop));
  return { width: 1920, height: 1080, title: slide.title || 'Blank slide', background: '#f8fafc', marks };
}
