import { useCallback, useEffect, useState } from 'react';
import type { Deck, LocaleTag, Slide, SlideCommand } from '@slideforge/contracts';
import { getDeckPreflight, getSlideCritique, type CritiqueData, type PreflightData } from './client';
import { useLocale } from './locale';

export function PreflightPanel({ deck, slide, previewLocale, disabled, selectSlide, submit }: {
  deck: Deck;
  slide: Slide;
  previewLocale?: LocaleTag;
  disabled: boolean;
  selectSlide: (slideId: string) => void;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [critique, setCritique] = useState<CritiqueData>();
  const [preflight, setPreflight] = useState<PreflightData>();
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, p] = await Promise.all([
        getSlideCritique(deck.id, slide.id, previewLocale),
        getDeckPreflight(deck.id, previewLocale),
      ]);
      setCritique(c);
      setPreflight(p);
    } finally {
      setLoading(false);
    }
  }, [deck.id, slide.id, previewLocale]);

  useEffect(() => {
    if (open) void load();
  }, [open, deck.revision, slide.id, previewLocale, load]);

  return <details className="motion-details" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{t('Design critique & preflight')}</summary>
    <div className="motion-fields">
      <button type="button" className="secondary" disabled={loading} onClick={() => void load()}>
        {t('Refresh audit')}
      </button>
      {preflight && (
        <div className="audit-summary">
          <div className="audit-badges">
            <span className={`badge ${preflight.ready ? 'ok' : 'warn'}`}>
              {t(preflight.ready ? 'Ready to present' : 'Needs review')}
            </span>
            <span className="badge">{t('Overall score')}: {preflight.overallScore}/100</span>
          </div>
          <p className="muted audit-meta">
            Slides: {preflight.storyAudit.slidesAudited} · Diversity: {Math.round(preflight.storyAudit.templateDiversity * 100)}% · Notes: {Math.round(preflight.storyAudit.notesCoverage * 100)}%
          </p>
        </div>
      )}
      {critique && (
        <div className="critique-box">
          <p className="audit-meta">
            Slide score: <strong>{critique.score}/100</strong> · {critique.metrics.projectionWords} words · {Math.round(critique.metrics.whitespaceRatio * 100)}% whitespace
          </p>
          {critique.issues.length > 0 && (
            <ul className="audit-list">
              {critique.issues.map((issue, idx) => (
                <li key={idx} className={`audit-${issue.severity}`}>
                  <strong>{issue.code}</strong>: {issue.message}
                  {issue.suggestion && <span className="muted"> — {issue.suggestion}</span>}
                </li>
              ))}
            </ul>
          )}
          {critique.recommendedVariants.length > 1 && (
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
                  {variant}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {preflight && preflight.deckFindings.length > 0 && (
        <ul className="audit-list">
          {preflight.deckFindings.map((finding, idx) => (
            <li key={idx} className={`audit-${finding.severity}`}>
              {finding.message}
              {finding.slideIds?.[0] && (
                <button type="button" className="link-btn" onClick={() => selectSlide(finding.slideIds![0]!)}>
                  {t('Jump to slide')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  </details>;
}
