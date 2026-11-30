import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { DeckSummary } from '@slideforge/contracts';
import { deckUrl, execute, listDecks } from './client';
import { useLocale } from './locale';

export function CopySlidesDialog({ source, slideIds, onClose }: {
  source: DeckSummary;
  slideIds: readonly string[];
  onClose: () => void;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const destinationLink = useRef<HTMLAnchorElement>(null);
  const [decks, setDecks] = useState<DeckSummary[]>();
  const [destinationId, setDestinationId] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedTo, setCopiedTo] = useState('');

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    listDecks().then((items) => {
      if (active) setDecks(items.filter(({ id }) => id !== source.id));
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [source.id, loadAttempt]);

  const destination = decks?.find(({ id }) => id === destinationId);
  useEffect(() => {
    if (copiedTo) destinationLink.current?.focus();
  }, [copiedTo]);

  function reload() {
    setDecks(undefined);
    setError('');
    setLoadFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function copy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!destination || busy) return;
    setBusy(true);
    setError('');
    try {
      await execute({
        operation: 'batch_commands', deckId: destination.id, expectedRevision: destination.revision,
        requestId: crypto.randomUUID(), commands: [{
          operation: 'copySlidesAcrossDecks', sourceDeckId: source.id, sourceRevision: source.revision, slideIds: [...slideIds],
        }],
      });
      setCopiedTo(destination.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('Could not copy the slides.'));
    } finally {
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="copy-dialog" aria-labelledby="copy-slides-heading"
    onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <h2 id="copy-slides-heading">{t('Copy to another presentation')}</h2>
    {copiedTo ? <>
      <p role="status">{t('Copied {count} slides.', { count: slideIds.length })}</p>
      <div className="copy-dialog-actions">
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>{t('Done')}</button>
        <a ref={destinationLink} className="primary" href={deckUrl(copiedTo)}>{t('Open destination presentation')}</a>
      </div>
    </> : <form onSubmit={copy}>
      <p>{t('{count} selected', { count: slideIds.length })} · {t('Slides are added at the end and use the destination theme.')}</p>
      {!decks && !loadFailed && <p role="status">{t('Loading presentations…')}</p>}
      {decks?.length === 0 && <p role="status">{t('Create another presentation to copy these slides.')}</p>}
      {Boolean(decks?.length) && <label>{t('Destination presentation')}
        <select required value={destination?.id ?? ''} onChange={(event) => setDestinationId(event.target.value)} disabled={busy}>
          <option value="">{t('Choose a presentation')}</option>
          {decks?.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>}
      {loadFailed && <p className="problem" role="alert">{t('Could not load presentations.')}</p>}
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="copy-dialog-actions">
        {(loadFailed || error) && <button type="button" className="secondary" disabled={busy} onClick={reload}>{t('Reload presentations')}</button>}
        <button type="button" className="secondary" disabled={busy} onClick={() => dialog.current?.close()}>{t('Cancel')}</button>
        <button className="primary" disabled={busy || !destination}>{t(busy ? 'Copying…' : 'Copy slides')}</button>
      </div>
    </form>}
  </dialog>;
}
