import { useState } from 'react';
import { evaluateReportClaim } from '@slideforge/contracts';
import type { Deck, ExportFidelity, ExportRequest, LocaleTag } from '@slideforge/contracts';
import { requestExport } from './client';
import { useLocale } from './locale';

const formats: ExportRequest['format'][] = ['pptx', 'pdf', 'png', 'svg', 'html'];
const fidelityLabels = {
  PPTX_VIEWER_UNVERIFIED: 'Viewer playback has not been verified.',
  PPTX_FONTS_NOT_EMBEDDED: 'PowerPoint uses the viewer’s installed fonts.',
  PPTX_NATIVE_CHART_STYLE_MAY_DIFFER: 'Editable chart styling may differ in PowerPoint.',
  PPTX_WATERFALL_EDITABLE_SHAPES: 'Waterfall bars and labels stay editable as shapes and text in PowerPoint.',
  PPTX_TABLE_VISIBLE_ROWS_ONLY: 'PowerPoint includes the visible table rows.',
  PPTX_ANIMATED_TABLE_AS_SHAPES: 'Animated tables use slide shapes in PowerPoint.',
  PPTX_TRACKS_STATIC: 'Some slide effects use a static frame in PowerPoint.',
  PPTX_NATIVE_FADE: 'Supported fade builds export as native PowerPoint animations.',
  PPTX_FADE_EASING_APPROXIMATED: 'PowerPoint fades use standard easing.',
  PPTX_ICONS_EMBEDDED_SVG: 'Icons embed SVG vectors with PNG fallback.',
  PPTX_TREND_CHART_AS_SHAPES: 'Some trend charts use slide objects to preserve annotations or area chart gaps.',
  PPTX_TRANSITION_SPEED_APPROXIMATED: 'PowerPoint transitions use the closest standard speed.',
  PPTX_ADVANCED_TRANSITION_OMITTED: 'This PowerPoint export omits advanced transitions.',
  PPTX_NATIVE_MORPH: 'Morph transitions export as native PowerPoint Morph.',
  HTML_CLICK_STAGE_SNAPSHOTS: 'Click builds play through their stable frames.',
  HTML_SAMPLED_STAGE_PLAYBACK: 'Complex effects play as sampled SVG frames in offline HTML.',
  HTML_SAMPLED_TRANSITIONS: 'Slide transitions play via Web Animations API.',
  HTML_MORPH_CROSSFADE_FALLBACK: 'Morph transitions fall back to crossfade in offline HTML.',
  HTML_TRANSITIONS_OMITTED: 'This HTML export omits slide transitions.',
  STATIC_SCENE: 'This format exports static slide visuals.',
  NOTES_OMITTED: 'This format does not include speaker notes.',
} as const;

function saveFile(bytes: Uint8Array<ArrayBuffer>, mime: string, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 250);
}

export function ExportPanel({ deck, current, language, disabled, onReportReview }: {
  deck: Deck; current: string; language: LocaleTag | undefined; disabled: boolean; onReportReview: () => void;
}) {
  const { t } = useLocale();
  const [format, setFormat] = useState<ExportRequest['format']>('pptx');
  const [onlyCurrent, setOnlyCurrent] = useState(false);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [includeHidden, setIncludeHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fidelity, setFidelity] = useState<ExportFidelity>();
  const [error, setError] = useState('');
  const warnings = (deck.reportSources ?? []).flatMap((source) => {
    const result = evaluateReportClaim(source, deck.acknowledgedReportClaims?.includes(source.id));
    const slide = deck.slides.find(({ id, trashed, hidden }) => id === result?.slideId && !trashed && (includeHidden || !hidden));
    return result && slide && (!onlyCurrent || current === slide.id) && result.status !== 'consistent' ? [{ result, slide }] : [];
  });
  const unresolved = warnings.some(({ result }) => !result.acknowledged);
  async function run() {
    if (busy || disabled || unresolved) return;
    setBusy(true);
    setError('');
    setFidelity(undefined);
    try {
      const output = await requestExport({
        deckId: deck.id, expectedRevision: deck.revision, format, locale: language,
        includeHidden, includeNotes: format === 'pptx' && includeNotes, slideIds: onlyCurrent ? [current] : undefined,
      });
      const data = Uint8Array.from(atob(output.base64), (char) => char.charCodeAt(0));
      saveFile(data, output.mimeType, 'slideforge.' + output.extension);
      setFidelity(output.fidelity);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Could not export the presentation.'));
    } finally {
      setBusy(false);
    }
  }
  return <details className="motion-details">
    <summary>{t('Export')}</summary>
    {!!warnings.length && <div className="report-review">
      <ul>{warnings.map(({ result, slide }) => <li key={result.sourceId}>
        {slide.title} · {t(result.status === 'contradicted' ? 'Conclusion conflicts with the data' : 'Comparison data is missing')}
        {result.acknowledged && ` · ${t('Reviewed and kept')}`}
      </li>)}</ul>
      <button type="button" className="secondary" disabled={disabled} onClick={onReportReview}>{t('Review conclusions')}</button>
    </div>}
    <fieldset className="motion-fields" disabled={disabled || busy}>
      <label>{t('Export format')}<select value={format} onChange={(event) => {
        const match = formats.find((item) => item === event.target.value);
        if (match) setFormat(match);
      }}>
        {formats.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
      </select></label>
      <label className="checkbox"><input type="checkbox" checked={onlyCurrent} onChange={(event) => setOnlyCurrent(event.target.checked)} />{t('Current slide only')}</label>
      <label className="checkbox"><input type="checkbox" checked={includeHidden} onChange={(event) => setIncludeHidden(event.target.checked)} />{t('Include hidden slides')}</label>
      {format === 'pptx' && <label className="checkbox"><input type="checkbox" checked={includeNotes} onChange={(event) => setIncludeNotes(event.target.checked)} />{t('Include speaker notes')}</label>}
      <button type="button" className="primary" disabled={unresolved} onClick={() => { void run(); }}>{t(busy ? 'Exporting…' : 'Download export')}</button>
    </fieldset>
    {error && <p role="alert" className="problem">{error}</p>}
    {fidelity && <>
      <p role="status">{t('Export ready.')}</p>
      <ul className="fidelity-list">{fidelity.diagnostics.map((code) => <li key={code}>{code === 'PPTX_TREND_CHART_AS_SHAPES'
        ? t('Some trend charts use slide objects to preserve annotations or area chart gaps and series.')
        : code === 'PPTX_NATIVE_MORPH'
          ? t('Morph transitions export as native PowerPoint Morph.')
          : fidelityLabels[code as keyof typeof fidelityLabels] ?? code}</li>)}</ul>
      {Boolean(fidelity.tracks?.length) && <details className="track-fidelity">
        <summary>{t('Track fidelity ({count})', { count: fidelity.tracks!.length })}</summary>
        <ul className="fidelity-list">{fidelity.tracks!.map((track) => {
          const idx = deck.slides.findIndex((s) => s.id === track.slideId);
          return <li key={`${track.slideId}:${track.trackId}`}>
            <strong>{idx >= 0 ? `#${idx + 1}` : track.slideId.slice(0, 6)} · {track.stageId} · {track.targetId} ({track.property})</strong>: {track.status}{track.reason ? ` — ${track.reason}` : ''}
          </li>;
        })}</ul>
      </details>}
      <button className="secondary" type="button" onClick={() =>
        saveFile(new TextEncoder().encode(JSON.stringify(fidelity, null, 2)), 'application/json', 'slideforge-fidelity.json')}>
        {t('Download fidelity report')}
      </button>
    </>}
  </details>;
}
