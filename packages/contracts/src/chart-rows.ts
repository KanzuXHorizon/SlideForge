export const chartRowLimits = { count: 6, labelLength: 24, absoluteValue: 1e9 } as const;

// eslint-disable-next-line no-control-regex -- XML 1.0 permits tab, LF and CR in text.
export const displayTextPattern = /^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u;
export const chartCategoryPattern = /^[^\t\r\n]+$/u;

export function isChartCategory(label: string) {
  return label.length <= chartRowLimits.labelLength && chartCategoryPattern.test(label) && displayTextPattern.test(label);
}
