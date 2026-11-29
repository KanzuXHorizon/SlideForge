import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { translateUi } from '@slideforge/i18n';
import type { UiKey } from '@slideforge/i18n';
import type { LocaleTag } from '@slideforge/contracts';

type Translator = (key: UiKey, values?: Readonly<Record<string, string | number>>) => string;
const translations = createContext<{ locale: LocaleTag; t: Translator; setLocale: (value: LocaleTag) => void }>({
  locale: 'en-US', t: (key, values) => translateUi('en-US', key, values), setLocale: () => undefined,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<LocaleTag>(() => localStorage.getItem('slideforge:interface-locale') === 'vi-VN' ? 'vi-VN' : 'en-US');
  useEffect(() => {
    document.documentElement.lang = locale;
    localStorage.setItem('slideforge:interface-locale', locale);
  }, [locale]);
  return <translations.Provider value={{ locale, t: (key, values) => translateUi(locale, key, values), setLocale }}>{children}</translations.Provider>;
}

export function useLocale() { return useContext(translations); }

export function LocaleSwitcher() {
  const { locale, setLocale, t } = useLocale();
  return <label className="locale-picker">
    <span className="sr-only">{t('Interface language')}</span>
    <select value={locale} onChange={(event) => setLocale(event.target.value === 'vi-VN' ? 'vi-VN' : 'en-US')}>
      <option value="en-US">English</option>
      <option value="vi-VN">Tiếng Việt</option>
    </select>
  </label>;
}
