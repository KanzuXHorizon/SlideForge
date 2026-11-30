import { chartRowLimits, isChartCategory } from '@slideforge/contracts';
import type { Slide } from '@slideforge/contracts';

export const chartImportLimit = 16 * 1024;
type ImportError =
  | { code: 'size' | 'empty' | 'count' }
  | { code: 'columns' | 'category' | 'value'; row: number };
type ChartImport = { rows: Slide['rows']; error?: never } | { rows?: never; error: ImportError };

function cells(line: string, separator: string): [string, string] | null {
  const cell = `(?: *"((?:[^"]|"")*)" *|([^"${separator}]*))`;
  const match = new RegExp(`^${cell}${separator}${cell}$`, 'u').exec(line);
  if (!match) return null;
  const [, quotedLabel, label = '', quotedValue, value = ''] = match;
  return [(quotedLabel ?? label).replaceAll('""', '"').trim(), (quotedValue ?? value).replaceAll('""', '"').trim()];
}

export function parseChartImport(text: string, header: boolean): ChartImport {
  if (text.length > chartImportLimit) return { error: { code: 'size' } };
  const records = text.replace(/^\uFEFF/u, '').split(/\r\n|\r|\n/u)
    .map((line, index) => ({ line, row: index + 1 })).filter(({ line }) => line.trim());
  const first = records[0];
  const data = header ? records.slice(1) : records;
  if (!first || !data.length) return { error: { code: 'empty' } };
  if (data.length > chartRowLimits.count) return { error: { code: 'count' } };
  const separator = ['\t', ';', ','].find((candidate) => cells(first.line, candidate));
  if (!separator) return { error: { code: 'columns', row: first.row } };
  const rows: Slide['rows'] = [];
  for (const { line, row } of data) {
    const columns = cells(line, separator);
    if (!columns) return { error: { code: 'columns', row } };
    const [label, rawValue] = columns;
    if (!isChartCategory(label)) return { error: { code: 'category', row } };
    const decimal = separator === ',' ? rawValue : rawValue.replace(',', '.');
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/u.test(decimal)) return { error: { code: 'value', row } };
    const value = Number(decimal);
    if (Math.abs(value) > chartRowLimits.absoluteValue) return { error: { code: 'value', row } };
    rows.push({ label, value });
  }
  return { rows };
}
