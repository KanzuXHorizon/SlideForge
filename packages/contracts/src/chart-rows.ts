import type { Slide } from './index.js';

export const chartRowLimits = { count: 6, labelLength: 24, absoluteValue: 1e9 } as const;
export const chartSeriesLimits = { categories: 64, count: 12, labelLength: 120, absoluteValue: 1e12 } as const;
const legacyRowsChartTemplates = new Set([
  'standard', 'list', 'textlist', 'agenda', 'cards', 'textBoxGrid',
  'icon-grid', 'textgrid_vertical_icons', 'process', 'step_boxes', 'dashboard',
]);

export function usesLegacyRowsChart(templateId: string) {
  return legacyRowsChartTemplates.has(templateId);
}

// eslint-disable-next-line no-control-regex -- XML 1.0 permits tab, LF and CR in text.
export const displayTextPattern = /^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u;
export const chartCategoryPattern = /^[^\t\r\n]+$/u;

export function isChartCategory(label: string) {
  return label.length <= chartRowLimits.labelLength && chartCategoryPattern.test(label) && displayTextPattern.test(label);
}

export function supportsNamedChartSeries(templateId?: string) {
  return templateId === 'chart_column' || templateId === 'chart_line' || templateId === 'chart_area';
}

export function namedChartData(slide: Pick<Slide, 'visualData'>) {
  const series = slide.visualData?.series;
  if (!series?.length) return undefined;
  const categories = slide.visualData?.categories;
  return {
    categories: categories?.length ? categories : (series[0]?.values ?? []).map((_, index) => `C${index + 1}`),
    series,
  };
}

export type NamedChartData = NonNullable<ReturnType<typeof namedChartData>>;
