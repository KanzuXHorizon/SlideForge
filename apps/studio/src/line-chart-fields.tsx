import type { Slide } from '@slideforge/contracts';
import { useLocale } from './locale';

export function lineChartDraft(slide: Slide) {
  return {
    showEndLabels: slide.chartStyle?.showEndLabels ?? false,
    showLegend: slide.chartStyle?.showLegend ?? true,
    focusSeriesIndex: slide.chartStyle?.focusSeriesIndex ?? null,
    reference: slide.chartStyle?.referenceLine != null
      ? { label: slide.chartStyle.referenceLine.label, value: String(slide.chartStyle.referenceLine.value) }
      : null,
  };
}

type Draft = ReturnType<typeof lineChartDraft>;

export function LineChartFields({ draft, change, series }: {
  draft: Draft;
  change: (draft: Draft) => void;
  series: string[];
}) {
  const { t } = useLocale();
  const reference = draft.reference;
  return <details className="motion-details">
    <summary>{t('Line chart labels and reference')}</summary>
    <div className="motion-fields">
      <label className="set-member"><input type="checkbox" checked={draft.showEndLabels}
        onChange={(event) => change({ ...draft, showEndLabels: event.target.checked })} />{t('Show endpoint labels')}</label>
      <label className="set-member"><input type="checkbox" checked={draft.showLegend}
        onChange={(event) => change({ ...draft, showLegend: event.target.checked })} />{t('Show legend')}</label>
      {series.length > 1 && <label>{t('Focus series')}<select value={draft.focusSeriesIndex ?? ''}
        onChange={(event) => change({ ...draft, focusSeriesIndex: event.target.value === '' ? null : Number(event.target.value) })}>
        <option value="">{t('All series')}</option>
        {series.map((name, index) => <option value={index} key={index}>{name}</option>)}
      </select></label>}
      <label className="set-member"><input type="checkbox" checked={reference !== null}
        onChange={(event) => change({ ...draft, reference: event.target.checked ? { label: '', value: '' } : null })} />
        {t('Show reference line')}</label>
      {reference && <>
        <label>{t('Reference label')}<input required maxLength={80} pattern=".*\S.*" value={reference.label}
          onChange={(event) => change({ ...draft, reference: { ...reference, label: event.target.value } })} /></label>
        <label>{t('Reference value')}<input required type="number" min={-1e12} max={1e12} step="any" value={reference.value}
          onChange={(event) => change({ ...draft, reference: { ...reference, value: event.target.value } })} /></label>
      </>}
    </div>
  </details>;
}
