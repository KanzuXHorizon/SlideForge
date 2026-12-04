import { useEffect, useState } from 'react';
import type { Deck, LocaleTag, Slide, SlideCommand } from '@slideforge/contracts';
import { getDeckPreflight, getSlideCritique, repairSlide, type AuditIssue, type CritiqueData, type PreflightData } from './client';
import { useLocale } from './locale';

const categories = { structure: 'Structure', communication: 'Communication', design: 'Design' } as const;
const severities = { error: 'Error', warning: 'Warning', info: 'Information' } as const;
const variants = { default: 'Default', 'split-left': 'Split left', 'split-right': 'Split right' } as const;

function Finding({ issue }: { issue: AuditIssue }) {
  const { t } = useLocale();
  return <>
    <strong className={`audit-${issue.severity}`}>{t(severities[issue.severity])} · {t(categories[issue.category])}</strong>
    <div lang="en">{issue.message}{issue.suggestion && <div className="muted">{issue.suggestion}</div>}</div>
  </>;
}

export function PreflightPanel({ deck, slide, previewLocale, disabled, selectSlide, submit, onDeckUpdated }: {
  deck: Deck;
  slide: Slide;
  previewLocale?: LocaleTag;
  disabled: boolean;
  selectSlide: (slideId: string) => void;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
  onDeckUpdated: (next: Deck) => void;
}) {
  const { locale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [repairing, setRepairing] = useState(false);
  const [result, setResult] = useState<{ key: string; audit?: { preflight: PreflightData; critique: CritiqueData } }>();
  const key = JSON.stringify([deck.id, deck.revision, slide.id, previewLocale, refresh]);
  const current = result?.key === key ? result : undefined;
  const { critique, preflight } = current?.audit ?? {};
  const loading = open && !current;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function load() {
      try {
        const preflight = await getDeckPreflight(deck.id, previewLocale);
        if (cancelled) return;
        const critique = preflight.slideCritiques.find(({ slideId }) => slideId === slide.id)?.critique
          ?? await getSlideCritique(deck.id, slide.id, previewLocale);
        if (!cancelled) setResult({ key, audit: { preflight, critique } });
      } catch {
        if (!cancelled) setResult({ key });
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [open, deck.id, slide.id, previewLocale, key]);

  return <details className="motion-details" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{t('Design critique & preflight')}</summary>
    <div className="motion-fields">
      <button type="button" className="secondary" disabled={loading} onClick={() => setRefresh((value) => value + 1)}>
        {t('Refresh audit')}
      </button>
      {loading && <p role="status">{t('Running audit…')}</p>}
      {current && !current.audit && <p role="alert">{t('Unable to load the audit. Refresh to try again.')}</p>}
      {preflight && (
        <div className="audit-summary">
          <div className="audit-badges">
            <span className={`badge ${preflight.ready ? 'ok' : 'warn'}`}>
              {t(preflight.ready ? 'Technical checks passed' : 'Technical issues found')}
            </span>
            <span className="badge">{t('Design review pending')}</span>
          </div>
          <p className="muted audit-meta">
            {t('Design suggestions use automated checks. Review the rendered slide before presenting.')}
          </p>
          <p className="muted audit-meta">{t('{slides} slides · {diversity} template diversity · {notes} notes coverage', {
            slides: preflight.storyAudit.slidesAudited,
            diversity: new Intl.NumberFormat(locale, { style: 'percent' }).format(preflight.storyAudit.templateDiversity),
            notes: new Intl.NumberFormat(locale, { style: 'percent' }).format(preflight.storyAudit.notesCoverage),
          })}</p>
        </div>
      )}
      {critique && (
        <div className="critique-box">
          {critique.issues.length > 0 && (
            <ul className="audit-list" aria-label={t('Slide findings')}>
              {critique.issues.map((issue, idx) => (
                <li key={idx}><Finding issue={issue} /></li>
              ))}
            </ul>
          )}
          {critique.technicalStatus === 'issues-found' && (
            <div className="audit-badges">
              <button
                type="button"
                className="secondary"
                disabled={disabled || repairing}
                onClick={async () => {
                  if (disabled || repairing) return;
                  setRepairing(true);
                  try {
                    const res = await repairSlide({
                      deckId: deck.id,
                      expectedRevision: deck.revision,
                      slideId: slide.id,
                      requestId: crypto.randomUUID(),
                    });
                    if (res.status === 'repaired' && res.deck) {
                      onDeckUpdated(res.deck);
                    }
                    setRefresh((value) => value + 1);
                  } finally {
                    setRepairing(false);
                  }
                }}
              >
                {t(repairing ? 'Repairing…' : 'Auto-repair slide')}
              </button>
            </div>
          )}
          {critique.technicalStatus === 'issues-found' && critique.recommendedVariants.length > 1 && (
            <div className="layout-variants">
              {critique.recommendedVariants.map((variant) => (
                <button
                  key={variant}
                  type="button"
                  className="nav-mode"
                  disabled={disabled}
                  aria-pressed={(slide.layout ?? 'default') === variant}
                  onClick={() => void submit([{ operation: 'setSlideLayout', slideId: slide.id, layout: variant }])}
                >
                  {t(variants[variant])}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {preflight && (
        <ul className="audit-list" aria-label={t('Deck findings')}>
          {preflight.deckFindings.map((finding, idx) => (
            <li key={idx}>
              <Finding issue={finding} />
              {finding.slideIds?.[0] && (
                <button type="button" className="link-btn" disabled={disabled} onClick={() => selectSlide(finding.slideIds![0]!)}>
                  {t('Jump to slide')}
                </button>
              )}
            </li>
          ))}
          {preflight.slideCritiques.filter(({ slideId, critique }) =>
            slideId !== slide.id && critique.technicalStatus === 'issues-found').map(({ slideId, title, critique }) => (
              <li key={slideId}>
                <button type="button" className="link-btn" disabled={disabled} onClick={() => selectSlide(slideId)}>
                  {t('Jump to slide')}{title && ` · ${title}`}
                </button>
                {critique.issues.filter(({ severity }) => severity === 'error').map((issue, idx) =>
                  <Finding key={idx} issue={issue} />)}
              </li>
            ))}
        </ul>
      )}
    </div>
  </details>;
}
