import { chartRowLimits, chartSeriesLimits, isChartCategory } from '@slideforge/contracts';
import type { NamedChartData, Slide } from '@slideforge/contracts';

export const chartImportLimit = 16 * 1024;
type ImportError =
  | { code: 'size' | 'empty' | 'count' | 'seriesHeader' | 'seriesCount' | 'seriesNames' | 'missingSeriesValues' }
  | { code: 'columns' | 'category' | 'value'; row: number };
export type ChartImportData = { rows: Slide['rows']; named?: never } | { named: NamedChartData; rows?: never };
type ChartImport = { data: ChartImportData; error?: never } | { data?: never; error: ImportError };

function cells(line: string, separator: string) {
  const cell = `(?: *"((?:[^"]|"")*)" *|([^"${separator}]*))`;
  const scanner = new RegExp(`${cell}(${separator}|$)`, 'uy');
  const result: string[] = [];
  while (result.length <= chartSeriesLimits.count + 1) {
    const field = scanner.exec(line);
    if (!field) return undefined;
    const [, quoted, plain = '', delimiter] = field;
    result.push((quoted ?? plain).replaceAll('""', '"').trim());
    if (!delimiter) return result;
  }
  return undefined;
}

export function parseChartImport(text: string, header: boolean, acceptsSeries: boolean): ChartImport {
  if (text.length > chartImportLimit) return { error: { code: 'size' } };
  const records = text.replace(/^\uFEFF/u, '').split(/\r\n|\r|\n/u)
    .map((line, index) => ({ line, row: index + 1 })).filter(({ line }) => line.trim());
  const first = records[0];
  const data = header ? records.slice(1) : records;
  if (!first || !data.length) return { error: { code: 'empty' } };
  const separator = ['\t', ';', ','].find((candidate) => (cells(first.line, candidate)?.length ?? 0) > 1);
  if (!separator) return { error: { code: 'columns', row: first.row } };
  const headings = cells(first.line, separator) ?? [];
  const named = acceptsSeries && headings.length > 2;
  if (!named && headings.length !== 2) return { error: { code: 'columns', row: first.row } };
  if (named && !header) return { error: { code: 'seriesHeader' } };
  if (named && (headings.length > 6 || data.length > 12)) return { error: { code: 'seriesCount' } };
  if (!named && data.length > chartRowLimits.count) return { error: { code: 'count' } };
  const names = headings.slice(1);
  if (named && (names.some((name) => !isChartCategory(name)) || new Set(names).size !== names.length)) {
    return { error: { code: 'seriesNames' } };
  }
  const chart: NamedChartData = { categories: [], series: names.map((name) => ({ name, values: [] })) };
  const rows: Slide['rows'] = [];
  for (const { line, row } of data) {
    const columns = cells(line, separator);
    if (columns?.length !== headings.length) return { error: { code: 'columns', row } };
    const [label = '', ...values] = columns;
    if (!isChartCategory(label)) return { error: { code: 'category', row } };
    chart.categories.push(label);
    for (const [index, rawValue] of values.entries()) {
      if (!rawValue && named) {
        chart.series[index]?.values.push(null);
        continue;
      }
      const decimal = separator === ',' ? rawValue : rawValue.replace(',', '.');
      if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/u.test(decimal)) return { error: { code: 'value', row } };
      const value = Number(decimal);
      if (Math.abs(value) > chartRowLimits.absoluteValue) return { error: { code: 'value', row } };
      if (named) chart.series[index]?.values.push(value);
      else rows.push({ label, value });
    }
  }
  if (named && !chart.series.some(({ values }) => values.some((value) => value !== null))) {
    return { error: { code: 'missingSeriesValues' } };
  }
  return { data: named ? { named: chart } : { rows } };
}
