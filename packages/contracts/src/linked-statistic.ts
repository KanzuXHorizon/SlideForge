import type { Slide } from './index.js';
import { namedChartData } from './chart-rows.js';

export const linkedStatisticModes = ['value', 'sum', 'avg', 'count', 'min', 'max', 'changePercent'] as const;
export const visibleLinkedStatisticLimit = 3;
export const linkedStatisticValueKey = (id: string) => `linked-stat:${id}:value`;
export type LinkedStatistic = NonNullable<Slide['linkedStats']>[number];

function uniqueIndex(labels: readonly string[], label?: string) {
  if (label === undefined) return -1;
  const index = labels.indexOf(label);
  return labels.lastIndexOf(label) === index ? index : -1;
}

/** The foreground metric must resolve to a unique, visible series and value. */
export function chartKpiComposition(slide: Slide) {
  if (slide.template?.id !== 'chart_line' || slide.linkedStats?.length !== 1) return undefined;
  const placement = slide.layout === 'chart-kpi-lead' ? 'lead'
    : slide.layout === 'chart-kpi-endpoint' ? 'endpoint' : undefined;
  if (!placement) return undefined;
  const stat = slide.linkedStats[0]!;
  const source = stat.source;
  if (source?.kind !== 'series') return undefined;
  const named = namedChartData(slide);
  if (!named) return undefined;
  const seriesIndex = uniqueIndex(named.series.map(({ name }) => name), source.name);
  const value = linkedStatisticValue(stat, slide);
  if (value === undefined || seriesIndex < 0) return undefined;
  if (placement === 'endpoint' && (stat.mode !== 'value'
    || uniqueIndex(named.categories, source.category) !== named.categories.length - 1)) return undefined;
  return { placement, stat, seriesIndex, value } as const;
}

export function linkedStatisticValue(stat: LinkedStatistic, data: Pick<Slide, 'rows' | 'visualData'>) {
  let values: ReadonlyArray<number | null | undefined>;
  let labels: string[];
  if (stat.source?.kind === 'series') {
    const named = namedChartData(data);
    const index = uniqueIndex(named?.series.map(({ name }) => name) ?? [], stat.source.name);
    const series = named?.series[index];
    if (!named || !series) return undefined;
    labels = named.categories;
    values = labels.map((_, row) => series.values[row]);
  } else {
    labels = data.rows.map(({ label }) => label);
    values = data.rows.map(({ value }) => value);
  }
  if (stat.mode === 'value') {
    const value = values[stat.source ? uniqueIndex(labels, stat.source.category) : stat.rowIndex];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
  const numeric = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (stat.mode === 'count') return numeric.length;
  if (!numeric.length) return undefined;
  if (stat.mode === 'changePercent') {
    const first = numeric[0]!;
    const last = numeric.at(-1)!;
    if (numeric.length < 2 || first === 0) return undefined;
    const change = 100 * ((last - first) / Math.abs(first));
    return Number.isFinite(change) ? change : undefined;
  }
  if (stat.mode === 'min') return Math.min(...numeric);
  if (stat.mode === 'max') return Math.max(...numeric);
  const total = numeric.reduce((sum, value) => sum + value, 0);
  return stat.mode === 'avg' ? total / numeric.length : total;
}
