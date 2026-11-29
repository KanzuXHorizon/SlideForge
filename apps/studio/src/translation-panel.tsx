import { useEffect, useState } from 'react';
import type { LocaleTag, LocalizedText, Slide, TranslationStatus } from '@slideforge/contracts';
import { getTranslation } from './client';
import { useLocale } from './locale';

export function TranslationPanel({ deckId, slide, disabled, preview, setPreview, onDirty, save }: {
  deckId: string; slide: Slide; disabled: boolean;
  preview: LocaleTag | undefined;
  setPreview: (locale: LocaleTag | undefined) => void;
  onDirty: (dirty: boolean) => void;
  save: (locale: LocaleTag, translation: LocalizedText) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<TranslationStatus>();
  const [loadError, setLoadError] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const slideId = slide.id;
  const dirty = source !== undefined && (title !== (source.translation?.title ?? '') || body !== (source.translation?.body ?? ''));

  useEffect(() => {
    if (!open || source) return;
    let cancelled = false;
    getTranslation(deckId, slideId).then((translation) => {
      if (cancelled) return;
      setSource(translation);
      setTitle(translation.translation?.title ?? '');
      setBody(translation.translation?.body ?? '');
    }).catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [open, source, deckId, slideId]);

  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const retain = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', retain);
    return () => window.removeEventListener('beforeunload', retain);
  }, [dirty, onDirty]);

  async function persist(status: LocalizedText['status']) {
    if (!source || disabled) return;
    const result = await save(source.locale, { title, body, status, sourceHash: source.sourceHash, provenance: 'manual' });
    if (result && status === 'approved') setPreview(source.locale);
  }

  return <details className="motion-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t('Translation')}</summary>
    {loadError && <p role="alert">{t('Translation unavailable.')}</p>}
    {source && <fieldset className="motion-fields" disabled={disabled}>
      <p className="translation-status"><strong>{t('Translation language')}</strong> {source.locale === 'vi-VN' ? 'Tiếng Việt' : 'English'}</p>
      {source.state === 'stale'
        ? <p className="problem" role="alert">{t('The source has changed. Review the translation again.')}</p>
        : <p className="muted">{t(source.state === 'approved' ? 'Approved' : source.state === 'draft' ? 'Draft' : 'Missing')}</p>}
      <dl className="translation-source">
        <dt>{t('Source title')}</dt><dd>{slide.title}</dd>
        <dt>{t('Source body')}</dt><dd>{slide.body}</dd>
      </dl>
      <label>{t('Translated title')}<input maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>{t('Translated body')}<textarea maxLength={320} rows={4} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      <button className="secondary" type="button" disabled={!dirty} onClick={() => { void persist('draft'); }}>{t('Save draft')}</button>
      <button className="primary" type="button" disabled={!dirty && (source.state === 'approved' || source.state === 'missing')}
        onClick={() => { void persist('approved'); }}>{t('Approve translation')}</button>
      {source.state === 'approved' && <button className="secondary" type="button" onClick={() => setPreview(preview ? undefined : source.locale)}>
        {t(preview ? 'Preview source' : 'Preview translation')}
      </button>}
    </fieldset>}
  </details>;
}
