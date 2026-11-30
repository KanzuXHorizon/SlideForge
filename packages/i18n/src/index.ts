import type { LocaleTag } from '@slideforge/contracts';
export { hasSameProtectedTokens } from './translation.js';
export { translateUi } from './dictionary.js';
export type { UiKey } from './dictionary.js';

export function formatValue(locale: LocaleTag, value: number) {
  const notation = value !== 0 && Math.abs(value) < 0.001 ? 'scientific' : 'standard';
  return new Intl.NumberFormat(locale, { notation, maximumSignificantDigits: 5 }).format(value);
}

export function formatStatisticValue(locale: LocaleTag, value: number, percent: boolean) {
  const number = Math.abs(value) >= 1e15
    ? new Intl.NumberFormat(locale, { notation: 'scientific', maximumSignificantDigits: 5 }).format(value)
    : formatValue(locale, value);
  return percent ? number + '%' : number;
}
