import { z } from 'zod';
import { chartRowLimits, displayTextPattern } from './chart-rows.js';

const column = z.string().min(1).max(120).regex(displayTextPattern);
const bindingBase = { slideId: z.uuid() };
const direction = z.enum(['increase', 'decrease', 'unchanged']);
const claim = z.strictObject({
  slideId: z.uuid(),
  metric: column.max(32),
  metricEn: column.max(32).optional(),
  unit: column.max(24),
  unitEn: column.max(24).optional(),
  previousPeriod: column.max(24),
  currentPeriod: column.max(24),
  previousColumn: column,
  direction,
  locked: z.boolean().optional(),
});
export const reportSourceSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u),
  csv: z.string().min(1).max(32 * 1024),
  keyColumn: column,
  valueColumn: column,
  bindings: z.array(z.discriminatedUnion('kind', [
    z.strictObject({ ...bindingBase, kind: z.literal('chart') }),
    z.strictObject({ ...bindingBase, kind: z.literal('kpi'), statId: z.string().min(1).max(64) }),
    z.strictObject({ ...bindingBase, kind: z.literal('table') }),
  ])).min(1).max(200),
  claim: claim.optional(),
});
export type ReportSource = z.infer<typeof reportSourceSchema>;
export type ReportDirection = z.infer<typeof direction>;
export type ReportClaim = NonNullable<ReportSource['claim']>;
export type ReportClaimReview = {
  slideId: string;
  sourceId: string;
  status: 'consistent' | 'contradicted' | 'missing';
  previous: number | null;
  current: number | null;
  direction?: ReportDirection;
  comparisonIssue?: 'missing-comparison-column' | 'blank-comparison-cell' | 'invalid-comparison-cell';
  acknowledged: boolean;
};
type ReportCell = string | number | null;
export type ReportRefresh = {
  sourceId: string;
  mapping: Pick<ReportSource, 'keyColumn' | 'valueColumn'>;
  headings: string[];
  issues: Array<{
    code: 'malformed' | 'empty' | 'duplicate-header' | 'missing-column' | 'duplicate-key' | 'invalid-key' |
      'invalid-number' | 'blank-number' | 'missing-target' | 'missing-value' | 'ambiguous-target' | 'incompatible-target' | 'layout' |
      'trashed-deck' | 'source-limit' | 'locked-target' | 'invalid-claim' | 'claim-review-required';
    row?: number;
    column?: string;
    slideId?: string;
    kind?: ReportSource['bindings'][number]['kind'];
  }>;
  impacts: Array<ReportSource['bindings'][number] & {
    slideTitle: string;
    label?: string;
    dependent?: true;
    before: ReportCell | ReportCell[][];
    after: ReportCell | ReportCell[][];
  }>;
  claim?: ReportClaimReview;
};

function records(text: string, separator: string) {
  const field = new RegExp(`(?:"((?:[^"]|"")*)"|([^"\r\n${separator}]*))(${separator}|\r\n|\r|\n|$)`, 'uy');
  const rows: string[][] = [];
  let row: string[] = [];
  while (field.lastIndex < text.length || row.length) {
    const match = field.exec(text);
    if (!match) return undefined;
    const [, quoted, plain = '', delimiter] = match;
    row.push((quoted ?? plain).replaceAll('""', '"').trim().normalize('NFC'));
    if (delimiter === separator) continue;
    if (row.length > 1 || row[0]) rows.push(row);
    row = [];
    if (!delimiter) break;
  }
  return rows;
}

export function parseReportRecords(csv: string) {
  const text = csv.replace(/^\uFEFF/u, '');
  const candidates = [',', '\t', ';'].flatMap((separator) => {
    const rows = records(text, separator);
    return rows?.length && rows.every((row) => row.length === rows[0]!.length) ? [{ separator, rows }] : [];
  });
  const delimited = candidates.filter(({ rows }) => rows[0]!.length > 1);
  if (delimited.length > 1) return;
  return delimited[0] ?? candidates[0];
}

export function reportNumber(raw: string, separator: string) {
  if (!raw) return null;
  const decimal = separator === ',' ? raw : raw.replace(',', '.');
  const parsed = /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/u.test(decimal) ? Number(decimal) : NaN;
  if (parsed === 0 && /[1-9]/u.test(decimal)) return NaN;
  return Math.abs(parsed) <= chartRowLimits.absoluteValue ? parsed || 0 : NaN;
}

function columnTotal(values: string[][], column: number, separator: string) {
  if (column < 0 || !values.length) return { issue: 'missing-comparison-column' } as const;
  let units = 0n;
  let fraction = 0;
  let blank = false;
  for (const row of values) {
    const raw = row[column]!;
    const value = reportNumber(raw, separator);
    if (value === null) {
      blank = true;
      continue;
    }
    if (!Number.isFinite(value)) return { issue: 'invalid-comparison-cell' } as const;
    const decimal = separator === ',' ? raw : raw.replace(',', '.');
    const [integer = '', tail = ''] = decimal.split('.');
    const digits = tail.replace(/0+$/u, '');
    const scale = Math.max(fraction, digits.length);
    const whole = !integer || integer === '-' || integer === '+' ? `${integer}0` : integer;
    units = units * 10n ** BigInt(scale - fraction) +
      BigInt(whole + digits) * 10n ** BigInt(scale - digits.length);
    fraction = scale;
  }
  if (blank) return { issue: 'blank-comparison-cell' } as const;
  return { units, fraction, value: Number(`${units}e-${fraction}`) };
}

export function evaluateReportClaim(source: ReportSource, acknowledged = false): ReportClaimReview | undefined {
  if (!source.claim) return;
  const { rows, separator } = parseReportRecords(source.csv) ?? { rows: [], separator: ',' };
  const [header = [], ...values] = rows;
  function total(column: string) {
    const index = header.indexOf(column.normalize('NFC'));
    const unique = index >= 0 && header.lastIndexOf(header[index]!) === index;
    return columnTotal(values, unique ? index : -1, separator);
  }
  const previous = total(source.claim.previousColumn);
  const current = total(source.valueColumn);
  let observed: ReportDirection | undefined;
  if (!previous.issue && !current.issue) {
    const scale = Math.max(previous.fraction, current.fraction);
    const delta = current.units * 10n ** BigInt(scale - current.fraction) -
      previous.units * 10n ** BigInt(scale - previous.fraction);
    observed = delta > 0n ? 'increase' : delta < 0n ? 'decrease' : 'unchanged';
  }
  return {
    slideId: source.claim.slideId, sourceId: source.id, previous: previous.value ?? null, current: current.value ?? null, direction: observed, acknowledged,
    comparisonIssue: previous.issue ?? current.issue,
    status: observed === undefined ? 'missing' : observed === source.claim.direction ? 'consistent' : 'contradicted',
  };
}

export function reportClaimSuggestion(claim: ReportClaim, evaluated: ReportClaimReview, locale: 'vi-VN' | 'en-US') {
  if (!evaluated.direction || evaluated.previous === null || evaluated.current === null) return;
  const format = new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 });
  const previous = format.format(evaluated.previous);
  const current = format.format(evaluated.current);
  const change = locale === 'vi-VN'
    ? { increase: 'tăng', decrease: 'giảm', unchanged: 'không đổi' }[evaluated.direction]
    : { increase: 'increased', decrease: 'decreased', unchanged: 'was unchanged' }[evaluated.direction];
  const title = `${locale === 'en-US' ? claim.metricEn ?? claim.metric : claim.metric} ${change}`;
  const unit = locale === 'en-US' ? claim.unitEn ?? claim.unit : claim.unit;
  const detailed = `${title}: ${previous} → ${current} ${unit}`;
  return detailed.length <= 100 && (evaluated.direction === 'unchanged' || previous !== current) ? detailed : title;
}
