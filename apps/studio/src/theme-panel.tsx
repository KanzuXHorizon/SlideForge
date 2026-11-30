import { useEffect, useState } from 'react';
import type { Deck, Slide, SlideCommand, TemplateListing } from '@slideforge/contracts';
import { listTemplates, listThemes, type ThemeListing } from './client';
import { useLocale } from './locale';

const layoutLabels = {
  default: 'Default',
  light: 'Light',
  'split-left': 'Split left',
  'split-right': 'Split right',
  'compare-neutral': 'Neutral comparison',
  'compare-clean': 'Accented comparison',
  'before-after': 'Before and after',
  'visual-before-after': 'Illustrated before and after',
  'priority-focus': 'Priority focus',
  'open-metaphor': 'Open icon layout',
  bento: 'Bento grid',
  manifesto: 'Closing statement',
  'photo-full-bleed': 'Full-bleed photo',
  'photo-split-left': 'Photo on the right',
  'photo-split-right': 'Photo on the left',
} as const;

export function ThemePanel({ deck, slide, disabled, submit }: {
  deck: Deck;
  slide: Slide;
  disabled: boolean;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [catalog, setCatalog] = useState<{ themes: ThemeListing[]; templates: TemplateListing[] }>();
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || catalog) return;
    let cancelled = false;
    Promise.all([listThemes(), listTemplates()]).then(([themes, templates]) => {
      if (!cancelled) {
        setCatalog({ themes, templates });
        setLoadError(false);
      }
    }).catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [open, catalog]);

  const currentThemeId = deck.theme?.id ?? 'academic-professional';
  const variants = catalog?.templates.find(({ id }) => id === (slide.template?.id ?? 'standard'))?.supportedLayouts ?? ['default'];
  const currentLayout = variants.includes(slide.layout ?? '') ? slide.layout : 'default';

  return <details className="motion-details" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{t('Design theme')} &amp; {t('Layout variant')}</summary>
    {open && loadError && <p role="alert">{t('Could not load themes and layouts.')}</p>}
    {catalog && <div className="motion-fields">
      <div className="theme-grid" role="group" aria-label={t('Design theme')}>
        {catalog.themes.map((theme) => {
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
        {variants.map((variant) => {
          const active = currentLayout === variant;
          const label = layoutLabels[variant as keyof typeof layoutLabels];
          return <button
            key={variant}
            type="button"
            className="nav-mode"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => void submit([{ operation: 'setSlideLayout', slideId: slide.id, layout: variant }])}
          >
            {label ? t(label) : variant.replaceAll('-', ' ')}
          </button>;
        })}
      </div>
    </div>}
  </details>;
}
