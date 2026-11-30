import { useEffect, useRef } from 'react';
import { linkedStatisticModes, linkedStatisticValue, namedChartData, visibleLinkedStatisticLimit } from '@slideforge/contracts';
import type { LinkedStatistic, LocaleTag, Slide } from '@slideforge/contracts';
import { formatStatisticValue } from '@slideforge/i18n';
import { useLocale } from './locale';

const names = {
  value: 'Cell value', sum: 'Sum', avg: 'Average', count: 'Count observations',
  min: 'Minimum', max: 'Maximum', changePercent: 'Change from first to last (%)',
} as const;

export function LinkedStatFields({ stats, data, locale, change }: {
  stats: LinkedStatistic[];
  data: Pick<Slide, 'rows' | 'visualData'>;
  locale: LocaleTag;
  change: (stats: LinkedStatistic[]) => void;
}) {
  const { t } = useLocale();
  const named = namedChartData(data);
  const available = [...new Set(named?.series.map(({ name }) => name).filter(Boolean))];
  const lastLabel = useRef<HTMLInputElement>(null);
  const focusNew = useRef(false);
  useEffect(() => {
    if (focusNew.current) lastLabel.current?.focus();
    focusNew.current = false;
  }, [stats.length]);
  if (!available.length && !data.rows.length && !stats.length) return null;

  function add() {
    const source = available[0] ? { kind: 'series' as const, name: available[0] } : { kind: 'rows' as const };
    focusNew.current = true;
    change([...stats, { id: crypto.randomUUID(), label: t('KPI {number}', { number: stats.length + 1 }), mode: 'sum', rowIndex: 0, source }]);
  }

  return <details className="linked-stats">
    <summary>{t('Linked KPIs')}</summary>
    <div className="motion-fields">
      {stats.map((stat, index) => {
        const { source } = stat;
        const seriesName = source?.kind === 'series' ? source.name : undefined;
        const seriesOptions = seriesName && !available.includes(seriesName) ? [...available, seriesName] : available;
        const categories = [...new Set((seriesName !== undefined ? named?.categories ?? [] : data.rows.map(({ label }) => label)).filter(Boolean))];
        const category = source?.category ?? (source ? '' : data.rows[stat.rowIndex]?.label ?? '');
        const options = category && !categories.includes(category) ? [...categories, category] : categories;
        const value = linkedStatisticValue(stat, data);
        const update = (patch: Partial<LinkedStatistic>) => change(stats.map((item) => item.id === stat.id ? { ...item, ...patch } : item));
        return <fieldset key={stat.id} className="linked-stat motion-fields">
          <legend>{t('KPI {number}', { number: index + 1 })}</legend>
          <label>{t('KPI label')}<input ref={index === stats.length - 1 ? lastLabel : undefined} maxLength={80} value={stat.label}
            onChange={(event) => update({ label: event.target.value })} /></label>
          <label>{t('KPI data source')}
            <select value={seriesName === undefined ? 'rows' : `series:${seriesName}`} onChange={(event) => {
              const key = event.target.value;
              update({ source: key === 'rows' ? { kind: 'rows' } : { kind: 'series', name: key.slice(7) } });
            }}>
              {(data.rows.length > 0 || seriesName === undefined) && <option value="rows">{t('Single-series rows')}</option>}
              {seriesOptions.map((name) => <option key={name} value={`series:${name}`}>{name}</option>)}
            </select>
          </label>
          <label>{t('KPI calculation')}
            <select value={stat.mode} onChange={(event) => {
              const mode = linkedStatisticModes.find((item) => item === event.target.value);
              if (mode) update({ mode });
            }}>
              {linkedStatisticModes.map((mode) => <option key={mode} value={mode}>{t(names[mode])}</option>)}
            </select>
          </label>
          {stat.mode === 'value' && <label>{t('KPI category')}
            <select value={category} onChange={(event) => update({
              source: { ...(source ?? { kind: 'rows' }), category: event.target.value || undefined },
            })}>
              <option value="">{t('Select a category')}</option>
              {options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>}
          <p role="status" className="muted">{t('KPI preview')}{' · '}{value === undefined
            ? t('No observation')
            : formatStatisticValue(locale, value, stat.mode === 'changePercent')}</p>
          <button type="button" className="secondary" onClick={() => change(stats.filter(({ id }) => id !== stat.id))}>{t('Remove linked KPI')}</button>
        </fieldset>;
      })}
      {stats.length >= visibleLinkedStatisticLimit && <p className="muted">{t('The slide displays up to three linked KPIs.')}</p>}
      <button type="button" className="secondary"
        disabled={stats.length >= visibleLinkedStatisticLimit || (!available.length && !data.rows.length)} onClick={add}>
        {t('Add linked KPI')}
      </button>
    </div>
  </details>;
}
