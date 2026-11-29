import type { VisualData } from '@slideforge/contracts';
import { useLocale } from './locale';

type Pair = NonNullable<VisualData['bilingual']>;

export const emptyBilingual: Pair = {
  primaryLocale: 'en-US', secondaryLocale: 'vi-VN',
  primaryTitle: '', primaryBody: '', secondaryTitle: '', secondaryBody: '',
};

export function BilingualFields({ pair, change }: { pair: Pair; change: (next: Pair) => void }) {
  const { t } = useLocale();
  return <details className="motion-details">
    <summary>{t('Bilingual content')}</summary>
    <div className="motion-fields">
      {(['primary', 'secondary'] as const).map((side) => {
        const locale = `${side}Locale` as const;
        const title = `${side}Title` as const;
        const body = `${side}Body` as const;
        return <fieldset key={side} className="flowchart-record">
          <legend>{t(side === 'primary' ? 'First column' : 'Second column')}</legend>
          <label>{t('Column language')}<select value={pair[locale]} onChange={(event) => {
            const next = event.target.value === 'vi-VN' ? 'vi-VN' : 'en-US';
            change({ ...pair, [locale]: next });
          }}>
            <option value="en-US">English</option>
            <option value="vi-VN">Tiếng Việt</option>
          </select></label>
          <label>{t('Column heading')}<input lang={pair[locale]} value={pair[title]} maxLength={120}
            onChange={(event) => change({ ...pair, [title]: event.target.value })} /></label>
          <label>{t('Column text')}<textarea lang={pair[locale]} value={pair[body]} maxLength={400} rows={3}
            onChange={(event) => change({ ...pair, [body]: event.target.value })} /></label>
        </fieldset>;
      })}
    </div>
  </details>;
}
