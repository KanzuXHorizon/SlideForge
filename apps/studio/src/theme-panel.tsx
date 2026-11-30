import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Deck, Slide, SlideCommand, TemplateListing } from '@slideforge/contracts';
import { listTemplates, listThemes, previewCommands, type ThemeListing } from './client';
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

type LayoutPreviewItem = {
  variant: string;
  svg?: string;
  ok: boolean;
  reason?: string;
};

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
  const [previews, setPreviews] = useState<LayoutPreviewItem[]>();
  const [loadingPreviews, setLoadingPreviews] = useState(false);

  const [organization, setOrganization] = useState(deck.theme?.brand?.organization ?? '');
  const [logoPlacement, setLogoPlacement] = useState<'top-right' | 'bottom-right' | 'bottom-left' | 'none'>(
    deck.theme?.brand?.logoPlacement ?? 'top-right',
  );
  const [headerStyle, setHeaderStyle] = useState<'theme' | 'minimal' | 'none'>(
    deck.theme?.master?.header?.style ?? 'theme',
  );
  const [showProgress, setShowProgress] = useState(Boolean(deck.theme?.master?.header?.showProgress));
  const [footerLeft, setFooterLeft] = useState(deck.theme?.master?.footer?.left ?? '');
  const [footerCenter, setFooterCenter] = useState(deck.theme?.master?.footer?.center ?? '');
  const [footerRight, setFooterRight] = useState(deck.theme?.master?.footer?.right ?? '');
  const [showSlideNumber, setShowSlideNumber] = useState(Boolean(deck.theme?.master?.footer?.showSlideNumber));

  useEffect(() => {
    setOrganization(deck.theme?.brand?.organization ?? '');
    setLogoPlacement(deck.theme?.brand?.logoPlacement ?? 'top-right');
    setHeaderStyle(deck.theme?.master?.header?.style ?? 'theme');
    setShowProgress(Boolean(deck.theme?.master?.header?.showProgress));
    setFooterLeft(deck.theme?.master?.footer?.left ?? '');
    setFooterCenter(deck.theme?.master?.footer?.center ?? '');
    setFooterRight(deck.theme?.master?.footer?.right ?? '');
    setShowSlideNumber(Boolean(deck.theme?.master?.footer?.showSlideNumber));
  }, [deck.id, deck.revision, deck.theme]);

  useEffect(() => {
    setPreviews(undefined);
  }, [deck.id, deck.revision, slide.id]);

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
  const currentThemeMeta = catalog?.themes.find(({ id }) => id === currentThemeId);
  const variants = catalog?.templates.find(({ id }) => id === (slide.template?.id ?? 'standard'))?.supportedLayouts ?? ['default'];
  const currentLayout = variants.includes(slide.layout ?? '') ? slide.layout : 'default';

  async function loadPreviews() {
    if (loadingPreviews) return;
    if (previews) {
      setPreviews(undefined);
      return;
    }
    setLoadingPreviews(true);
    try {
      const results = await Promise.all(variants.map(async (variant): Promise<LayoutPreviewItem> => {
        try {
          const res = await previewCommands({
            deckId: deck.id,
            expectedRevision: deck.revision,
            requestId: crypto.randomUUID(),
            commands: [{ operation: 'setSlideLayout', slideId: slide.id, layout: variant }],
            renderSlideId: slide.id,
            locale: deck.sourceLocale,
          });
          const entry = res.slides.find(({ slideId }) => slideId === slide.id);
          return {
            variant,
            svg: res.renderedPreview?.svg,
            ok: entry?.quality.ok ?? true,
            reason: entry?.quality.diagnostics[0]?.code,
          };
        } catch (err) {
          return {
            variant,
            ok: false,
            reason: err instanceof Error ? err.message : 'LAYOUT_OVERFLOW',
          };
        }
      }));
      setPreviews(results);
    } finally {
      setLoadingPreviews(false);
    }
  }

  async function saveBrandAndMaster(event: FormEvent) {
    event.preventDefault();
    const existing = deck.theme;
    const brand = {
      ...(existing?.brand?.primaryLogoSha256 ? { primaryLogoSha256: existing.brand.primaryLogoSha256 } : {}),
      ...(existing?.brand?.darkLogoSha256 ? { darkLogoSha256: existing.brand.darkLogoSha256 } : {}),
      ...(existing?.brand?.logoMaxHeight ? { logoMaxHeight: existing.brand.logoMaxHeight } : {}),
      ...(existing?.brand?.secondaryAccent ? { secondaryAccent: existing.brand.secondaryAccent } : {}),
      ...(organization.trim() ? { organization: organization.trim() } : {}),
      logoPlacement,
    };
    const master = {
      ...(existing?.master?.suppressOn ? { suppressOn: existing.master.suppressOn } : {}),
      header: {
        show: headerStyle !== 'none',
        style: headerStyle,
        ...(existing?.master?.header?.label ? { label: existing.master.header.label } : {}),
        showProgress,
      },
      footer: {
        ...(footerLeft.trim() ? { left: footerLeft.trim() } : {}),
        ...(footerCenter.trim() ? { center: footerCenter.trim() } : {}),
        ...(footerRight.trim() ? { right: footerRight.trim() } : {}),
        showSlideNumber,
        showTotalSlides: showSlideNumber,
      },
    };
    await submit([{
      operation: 'updateTheme',
      theme: {
        id: currentThemeId,
        name: existing?.name ?? currentThemeMeta?.name ?? 'Academic Professional',
        ...(existing?.accent ? { accent: existing.accent } : {}),
        ...(existing?.background ? { background: existing.background } : {}),
        brand,
        master,
      },
    }]);
  }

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
      {variants.length > 1 && <>
        <button type="button" className="secondary" disabled={disabled || loadingPreviews} onClick={() => void loadPreviews()}>
          {loadingPreviews ? t('Previewing layouts…') : previews ? t('Hide layout previews') : t('Preview layout alternatives')}
        </button>
        {previews && <div className="layout-preview-grid" role="list" aria-label={t('Preview layout alternatives')}>
          {previews.map((item) => {
            const active = currentLayout === item.variant;
            const rawLabel = layoutLabels[item.variant as keyof typeof layoutLabels];
            const title = rawLabel ? t(rawLabel) : item.variant.replaceAll('-', ' ');
            return <article key={item.variant} className={`layout-preview-card${active ? ' active' : ''}`} role="listitem">
              {item.svg && <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svg)}`}
                alt={`${title} preview`}
              />}
              <div className="layout-preview-meta">
                <strong>{title}</strong>
                <span className={`badge ${item.ok ? 'ok' : 'warn'}`}>
                  {item.ok ? t('Checks passed') : (item.reason ?? t('Issues found'))}
                </span>
              </div>
              <button
                type="button"
                className="secondary"
                disabled={disabled || active || !item.svg}
                onClick={() => void submit([{ operation: 'setSlideLayout', slideId: slide.id, layout: item.variant }])}
              >
                {active ? t('Current') : t('Apply layout')}
              </button>
            </article>;
          })}
        </div>}
      </>}
      <details className="brand-master-details">
        <summary>{t('Brand Kit & Slide Master')}</summary>
        <form className="brand-master-form" onSubmit={saveBrandAndMaster}>
          <fieldset disabled={disabled} className="motion-fields">
            <label>{t('Organization')}
              <input maxLength={80} value={organization} onChange={(e) => setOrganization(e.target.value)} />
            </label>
            <label>{t('Logo placement')}
              <select value={logoPlacement} onChange={(e) => {
                const v = e.target.value;
                if (v === 'top-right' || v === 'bottom-right' || v === 'bottom-left' || v === 'none') setLogoPlacement(v);
              }}>
                <option value="top-right">{t('Top right')}</option>
                <option value="bottom-left">{t('Bottom left')}</option>
                <option value="bottom-right">{t('Bottom right')}</option>
                <option value="none">{t('None')}</option>
              </select>
            </label>
            <label>{t('Header style')}
              <select value={headerStyle} onChange={(e) => {
                const v = e.target.value;
                if (v === 'theme' || v === 'minimal' || v === 'none') setHeaderStyle(v);
              }}>
                <option value="theme">{t('Theme default')}</option>
                <option value="minimal">{t('Minimal rule')}</option>
                <option value="none">{t('None')}</option>
              </select>
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={showProgress} onChange={(e) => setShowProgress(e.target.checked)} />
              <span>{t('Show progress bar')}</span>
            </label>
            <label>{t('Footer left')}
              <input maxLength={120} value={footerLeft} onChange={(e) => setFooterLeft(e.target.value)} />
            </label>
            <label>{t('Footer center')}
              <input maxLength={120} value={footerCenter} onChange={(e) => setFooterCenter(e.target.value)} />
            </label>
            <label>{t('Footer right')}
              <input maxLength={120} value={footerRight} onChange={(e) => setFooterRight(e.target.value)} />
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={showSlideNumber} onChange={(e) => setShowSlideNumber(e.target.checked)} />
              <span>{t('Show slide numbers')}</span>
            </label>
            <button className="secondary">{t('Save brand & master')}</button>
          </fieldset>
        </form>
      </details>
    </div>}
  </details>;
}
