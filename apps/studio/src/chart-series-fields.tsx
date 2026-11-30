import { useState } from 'react';
import { chartSeriesLimits, type NamedChartData } from '@slideforge/contracts';
import { useLocale } from './locale';

type Series = NamedChartData['series'][number];
export type SeriesDraft = { categories: string[]; series: Array<Omit<Series, 'values'> & { values: string[] }> };

export function chartSeriesDraft(data: NamedChartData): SeriesDraft {
  return {
    categories: data.categories,
    series: data.series.map(({ values, ...series }) => ({
      ...series, values: Array.from({ length: Math.max(data.categories.length, values.length) },
        (_, index) => values[index] == null ? '' : String(values[index])),
    })),
  };
}

export function ChartSeriesFields({ draft, change, clear }: {
  draft: SeriesDraft;
  change: (next: SeriesDraft) => void;
  clear: () => void;
}) {
  const { t } = useLocale();
  const [selected, setSelected] = useState(0);
  const index = draft.series[selected] ? selected : 0;
  const series = draft.series[index];
  if (!series) return null;
  function edit(update: Partial<SeriesDraft['series'][number]>) {
    change({ ...draft, series: draft.series.map((current, i) => i === index ? { ...current, ...update } : current) });
  }
  return <div className="motion-fields">
    <label>{t('Series to edit')}
      <select value={index} onChange={(event) => setSelected(Number(event.target.value))}>
        {draft.series.map(({ name }, i) => <option key={i} value={i}>{name || t('Series {number}', { number: i + 1 })}</option>)}
      </select>
    </label>
    <label>{t('Series name')}<input maxLength={chartSeriesLimits.labelLength} value={series.name}
      onChange={(event) => edit({ name: event.target.value })} /></label>
    <table className="chart-series-grid">
      <thead><tr><th scope="col">{t('Category')}</th><th scope="col">{t('Value')}</th></tr></thead>
      <tbody>{draft.categories.map((category, row) => <tr key={row}>
        <td><input required maxLength={chartSeriesLimits.labelLength} aria-label={t('Category {row}', { row: row + 1 })}
          value={category} onChange={(event) => change({ ...draft, categories: draft.categories.map((value, i) => i === row ? event.target.value : value) })} /></td>
        <td><input type="number" min={-chartSeriesLimits.absoluteValue} max={chartSeriesLimits.absoluteValue} step="any"
          aria-label={t('Value {row}', { row: row + 1 })} value={series.values[row] ?? ''}
          onChange={(event) => edit({ values: series.values.map((value, i) => i === row ? event.target.value : value) })} /></td>
      </tr>)}</tbody>
    </table>
    <p className="muted chart-series-hint">{t('Blank values are saved as gaps.')}</p>
    <button type="button" className="secondary" onClick={clear}>{t('Use single-series rows')}</button>
  </div>;
}
