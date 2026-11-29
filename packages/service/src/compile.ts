import type { LocaleTag, Slide } from '@slideforge/contracts';
import { formatValue } from '@slideforge/i18n';
import { planSlide, positionText } from '@slideforge/layout';
import type { Mark, Scene } from '@slideforge/scene';
import { compileVisualTemplate } from '@slideforge/visuals';
import { compileGroups } from './groups.js';

const ink = '#192c48';
const muted = '#456078';
const accent = '#9a431b';

const groupOrLegacyChartTemplates = new Set([
  'standard', 'list', 'textlist', 'agenda', 'cards', 'textBoxGrid',
  'icon-grid', 'textgrid_vertical_icons', 'process', 'step_boxes', 'dashboard',
]);

function chart(slide: Slide, top: number, locale: LocaleTag): Mark[] {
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
      { kind: 'text', ...positionText(label, 112, textBaseline, 26, 600), fill: ink, backgroundFill: '#edf2f8', textRole: 'chart' },
      { kind: 'text', ...positionText(formatValue(locale, value), 1808, textBaseline, 26, 400, 'end'), fill: ink, backgroundFill: '#edf2f8', textRole: 'chart' },
    );
  });
  return marks.map((mark) => ({ ...mark, targetId: 'chart' }));
}

export function compileSlide(slide: Slide, plan: ReturnType<typeof planSlide> = planSlide(slide), locale: LocaleTag = 'en-US'): Scene {
  const { title, body, chartTop, tone, groups, contentSlot } = plan;
  const cover = tone === 'navy';
  const coverHeader = (title[0]?.y ?? 0) > 250;
  const background = cover ? '#192c48' : '#f8fafc';
  const marks: Mark[] = [];
  for (const { id, geometry, fill, shape } of slide.shapes ?? []) {
    const targetId = 'shape:' + id;
    marks.push(shape === 'ellipse'
      ? { kind: 'ellipse', ...geometry, fill, targetId }
      : { kind: 'rect', ...geometry, radius: shape === 'rounded' ? 18 : 0, fill, targetId });
  }
  if (title.length || body.length || slide.rows.length) {
    marks.push({ kind: 'rect', x: 80, y: coverHeader ? 260 : 80, width: coverHeader ? 148 : 104, height: 8, radius: 4, fill: cover ? '#e79b6b' : accent });
  }
  for (const line of title) marks.push({ ...line, kind: 'text', fill: cover ? '#ffffff' : ink, backgroundFill: background, textRole: coverHeader ? 'cover' : 'heading', targetId: 'title' });
  for (const line of body) marks.push({ ...line, kind: 'text', fill: cover ? '#d9e4f1' : muted, backgroundFill: background, textRole: 'body', targetId: 'body' });

  const templateId = slide.template?.id ?? 'standard';
  if (groupOrLegacyChartTemplates.has(templateId)) {
    marks.push(...compileGroups(groups));
    marks.push(...chart(slide, chartTop, locale));
  } else {
    marks.push(...compileVisualTemplate(slide, contentSlot, locale));
  }

  const images = slide.reference?.images?.slice(0, 4) ?? [];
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
