import { useEffect, useState } from 'react';
import type { Deck, Slide, SlideCommand } from '@slideforge/contracts';
import { listThemes, type ThemeListing } from './client';
import { useLocale } from './locale';

export function ThemePanel({ deck, slide, disabled, submit }: {
  deck: Deck;
  slide: Slide;
  disabled: boolean;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [themes, setThemes] = useState<ThemeListing[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || themes.length > 0) return;
    let cancelled = false;
    listThemes().then((items) => {
      if (!cancelled) setThemes(items);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [open, themes.length]);

  const currentThemeId = deck.theme?.id ?? 'academic-professional';
  const currentLayout = slide.layout ?? 'default';

  return <details className="motion-details" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{t('Design theme')} &amp; {t('Layout variant')}</summary>
    <div className="motion-fields">
      <div className="theme-grid" role="group" aria-label={t('Design theme')}>
        {themes.map((theme) => {
          const active = currentThemeId === theme.id;
          return <button
            key={theme.id}
            type="button"
            className={`theme-chip${active ? ' active' : ''}`}
            disabled={disabled}
            aria-pressed={active}
            title={theme.description}
            onClick={() => void submit([{
              operation: 'applyTheme',
              theme: { id: theme.id, name: theme.name, accent: theme.accent, background: theme.background },
            }])}
          >
            <span className="theme-swatches" aria-hidden="true">
              <span style={{ background: theme.background }} />
              <span style={{ background: theme.accent }} />
              <span style={{ background: theme.series[1] ?? theme.ink }} />
            </span>
            <span className="theme-name">{theme.name}</span>
          </button>;
        })}
      </div>
      <div className="layout-variants" role="group" aria-label={t('Layout variant')}>
        {([
          { id: 'default', label: 'Default' },
          { id: 'split-left', label: 'Split left' },
          { id: 'split-right', label: 'Split right' },
        ] as const).map((variant) => {
          const active = currentLayout === variant.id;
          return <button
            key={variant.id}
            type="button"
            className="nav-mode"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => void submit([{ operation: 'setSlideLayout', slideId: slide.id, layout: variant.id }])}
          >
            {t(variant.label)}
          </button>;
        })}
      </div>
    </div>
  </details>;
}
