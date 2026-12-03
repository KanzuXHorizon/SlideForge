import type { AssetBlob, Deck, ExportFidelity, ExportRequest, LocalExport } from '@slideforge/contracts';
import type { ExportSlide } from './export-types.js';
import { encodePptx, trendChartUsesShapes, waterfallUsesShapes } from './pptx.js';
import { bundleSlides, htmlSlides, printSlides } from './rendered.js';

const mime = {
  svg: 'image/svg+xml', png: 'image/png', pdf: 'application/pdf', html: 'text/html; charset=utf-8',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export async function exportScenes(deck: Deck, views: ExportSlide[], options: ExportRequest, resolve: (hash: string) => AssetBlob | undefined): Promise<LocalExport> {
  const { format } = options;
  const notesIncluded = format === 'pptx' && options.includeNotes;
  const diagnostics: string[] = [];
  const animated = views.some(({ slide }) => slide.motion?.tracks.length);
  const transitions = views.some(({ slide }) => slide.transition?.type !== undefined && slide.transition.type !== 'cut');
  if (format === 'pptx') {
    diagnostics.push('PPTX_VIEWER_UNVERIFIED', 'PPTX_NATIVE_CHART_STYLE_MAY_DIFFER');
    if (views.some(({ scene }) => scene.marks.some((m) => m.kind === 'path' || m.allowOverlapGroup === 'icon'))) {
      diagnostics.push('PPTX_ICONS_EMBEDDED_SVG');
    }
    if (views.some(({ slide }) => waterfallUsesShapes(slide))) diagnostics.push('PPTX_WATERFALL_EDITABLE_SHAPES');
    if (views.some(({ scene }) => scene.marks.some(({ tableGrid }) => Boolean(tableGrid?.omittedRows)))) {
      diagnostics.push('PPTX_TABLE_VISIBLE_ROWS_ONLY');
    }
    if (views.some(({ slide, scene }) => scene.marks.some(({ tableGrid }) => tableGrid) &&
      slide.motion?.tracks.some(({ targetId }) => targetId === 'table'))) {
      diagnostics.push('PPTX_ANIMATED_TABLE_AS_SHAPES');
    }
    if (views.some(({ slide, scene }) => trendChartUsesShapes(slide) && scene.marks.some(({ targetId }) => targetId === 'chart'))) {
      diagnostics.push('PPTX_TREND_CHART_AS_SHAPES');
    }
    if (transitions) diagnostics.push('PPTX_TRANSITION_SPEED_APPROXIMATED');
    if (views.some(({ slide }) => slide.transition?.type === 'zoom' || slide.transition?.type === 'morph')) diagnostics.push('PPTX_ADVANCED_TRANSITION_OMITTED');
  } else if (format === 'html') {
    if (animated) diagnostics.push('HTML_SAMPLED_STAGE_PLAYBACK');
    if (views.some(({ transitionPlayback }) => transitionPlayback)) diagnostics.push('HTML_SAMPLED_TRANSITIONS');
    if (views.some(({ slide }) => slide.transition?.type === 'morph')) diagnostics.push('HTML_MORPH_CROSSFADE_FALLBACK');
  } else if (animated || transitions) diagnostics.push('STATIC_SCENE');
  if (options.includeNotes && !notesIncluded) diagnostics.push('NOTES_OMITTED');
  const fidelity: ExportFidelity = {
    format, revision: deck.revision, locale: options.locale ?? deck.sourceLocale ?? 'en-US',
    slides: views.map(({ slide, frames }) => ({ id: slide.id, frames: Math.max(frames.length, 1) })),
    notesIncluded, diagnostics,
  };
  const single = (bytes: Uint8Array): LocalExport => ({ bytes, extension: format, mimeType: mime[format], fidelity });
  if (format === 'pptx') {
    const { bytes, nativeTracks } = await encodePptx(deck, views, notesIncluded, resolve, fidelity.locale);
    if (nativeTracks > 0) diagnostics.push('PPTX_NATIVE_FADE', 'PPTX_FADE_EASING_APPROXIMATED');
    if (nativeTracks < views.reduce((total, { slide }) => total + (slide.motion?.tracks.length ?? 0), 0)) diagnostics.push('PPTX_TRACKS_STATIC');
    return single(bytes);
  }
  if (format === 'html') return single(htmlSlides(deck, views, fidelity));
  const files = format === 'svg' ? views.map(({ svg }) => Buffer.from(svg)) : await printSlides(views, format);
  if (files.length === 1) return single(files[0]!);
  return { bytes: await bundleSlides(files, format, fidelity), extension: 'zip', mimeType: 'application/zip', fidelity };
}
