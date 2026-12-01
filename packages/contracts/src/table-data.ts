import type { LocaleTag, Slide } from './index.js';
import { namedChartData } from './chart-rows.js';

export type TableData = NonNullable<NonNullable<Slide['visualData']>['table']>;
export const tableLimits = { columns: 12, rows: 24, displayedRows: 8, labelLength: 120 } as const;

export function resolveTableData(slide: Pick<Slide, 'rows' | 'visualData'>, locale: LocaleTag): TableData {
  const table = slide.visualData?.table;
  const category = locale === 'vi-VN' ? 'Danh mục' : 'Category';
  const value = locale === 'vi-VN' ? 'Giá trị' : 'Value';
  if (table?.source !== 'chart') return table ?? { headers: [category], rows: [] };
  const named = namedChartData(slide);
  if (named) return {
    headers: [category, ...named.series.map(({ name }) => name)],
    rows: named.categories.map((label, index) => [label, ...named.series.map(({ values }) => values[index] ?? null)]),
    align: ['left', ...named.series.map(() => 'right' as const)],
    source: 'chart',
  };
  return {
    headers: [category, value],
    rows: slide.rows.map(({ label, value }) => [label, value]),
    align: ['left', 'right'],
    source: 'chart',
  };
}
