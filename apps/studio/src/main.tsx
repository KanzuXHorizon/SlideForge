import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Deck, DeckSummary, LocaleTag, PresenterSnapshot } from '@slideforge/contracts';
import { closePresenter, deckUrl, execute, getDeck, listDecks, purgeDeck, sendPresenterAction, startSession } from './client';
import { Editor } from './editor';
import { AudienceView, PresenterView } from './presentation';
import { LocaleProvider, LocaleSwitcher, useLocale } from './locale';
import { OutlineForm } from './outline-form';
import { BriefForm } from './brief-form';
import { ImportPanel } from './import-panel';
import './studio.css';

function failure(error: unknown) {
  return error instanceof Error ? error.message : 'The local studio could not complete the request.';
}

function Brand() {
  return <a className="brand" href="/"><span className="brand-mark" aria-hidden="true" />SlideForge</a>;
}

function Library() {
  const { locale, t } = useLocale();
  const [decks, setDecks] = useState<DeckSummary[]>();
  const [trashed, setTrashed] = useState<DeckSummary[]>([]);
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'default' | 'alpha'>('default');
  const [sourceLocale, setSourceLocale] = useState<LocaleTag>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function refreshLibrary() {
    const [active, removed] = await Promise.all([listDecks(), listDecks(true)]);
    setDecks(active);
    setTrashed(removed);
  }
  useEffect(() => { void refreshLibrary().catch((error: unknown) => setError(failure(error))); }, []);

  async function changeTrash(deck: DeckSummary, operation: 'trashDeck' | 'restoreDeck') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await execute({ operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: crypto.randomUUID(), commands: [{ operation }] });
      await refreshLibrary();
    } catch (error) {
      setError(failure(error));
    } finally {
      setBusy(false);
    }
  }

  async function removePermanently(deck: DeckSummary) {
    if (busy) return;
    if (!window.confirm(t('Permanently delete "{title}"? This cannot be undone.', { title: deck.title }))) return;
    setBusy(true);
    setError('');
    try {
      await purgeDeck(deck.id, deck.revision);
      await refreshLibrary();
    } catch (error) {
      setError(failure(error));
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const deck = await execute({ operation: 'createDeck', title, locale: sourceLocale ?? locale, requestId: crypto.randomUUID() });
      location.assign(deckUrl(deck.id));
    } catch (error) {
      setError(failure(error));
      setBusy(false);
    }
  }

  return <>
    <header className="topbar library-bar"><Brand /><LocaleSwitcher /></header>
    <main className="library">
      <h1>{t("Presentations")}</h1>
      <form className="new-deck" onSubmit={create}>
        <label>{t("Presentation name")}<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>{t('Presentation language')}<select value={sourceLocale ?? locale} onChange={(event) => setSourceLocale(event.target.value === 'vi-VN' ? 'vi-VN' : 'en-US')}>
          <option value="en-US">English</option><option value="vi-VN">Tiếng Việt</option>
        </select></label>
        <button className="primary" disabled={busy || !title.trim()}>{t("New presentation")}</button>
      </form>
      <OutlineForm title={title} language={sourceLocale ?? locale} />
      <BriefForm language={sourceLocale ?? locale} />
      <ImportPanel />
      {error && <p role="alert">{error}</p>}
      {decks === undefined && !error && <p role="status">{t("Loading presentations…")}</p>}
      {decks?.length === 0 && <p className="muted">{t("Create a presentation to start editing your first slide.")}</p>}
      {decks && decks.length > 0 && (() => {
        const needle = search.trim().toLocaleLowerCase();
        const filtered = (needle ? decks.filter((deck) => deck.title.toLocaleLowerCase().includes(needle)) : decks)
          .slice()
          .sort((a, b) => sortOrder === 'alpha' ? a.title.localeCompare(b.title) : 0);
        return <section aria-label={t("Presentations")}>
          <div className="library-toolbar">
            <label className="library-search">
              <span className="sr-only">{t("Search presentations")}</span>
              <input type="search" placeholder={t("Search presentations")} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <div className="library-sort-group">
              <span className="badge">{filtered.length}</span>
              <label className="library-sort">
                <span className="sr-only">{t("Sort by")}</span>
                <select aria-label={t("Sort by")} value={sortOrder} onChange={(event) => setSortOrder(event.target.value === 'alpha' ? 'alpha' : 'default')}>
                  <option value="default">{t("Default order")}</option>
                  <option value="alpha">{t("Name A–Z")}</option>
                </select>
              </label>
            </div>
          </div>
          {filtered.length === 0 ? <p className="muted">{t("No matching presentations.")}</p> : <ul className="deck-list">
            {filtered.map((deck) => <li key={deck.id} className="deck-card">
              <a className="deck-card-link" href={deckUrl(deck.id)}>{deck.title}</a>
              <div className="deck-card-meta">
                <span className="badge">{t('Revision {rev}', { rev: deck.revision })}</span>
                <div className="deck-card-actions">
                  <a className="secondary deck-present-link" href={`/present/${deck.id}`}>{t("Present")}</a>
                  <button className="secondary" type="button" disabled={busy}
                    aria-label={t('Move {title} to Trash', { title: deck.title })}
                    onClick={() => { void changeTrash(deck, 'trashDeck'); }}>{t('Move to Trash')}</button>
                </div>
              </div>
            </li>)}
          </ul>}
        </section>;
      })()}
      <details className="outline-create trash-panel">
        <summary><span>{t('Presentation Trash')}</span> <span className="badge">{trashed.length}</span></summary>
        {trashed.length === 0 ? <p className="muted">{t('Trash is empty.')}</p> : <ul className="deck-list">
          {trashed.map((deck) => <li key={deck.id} className="deck-card">
            <span className="deck-card-link">{deck.title}</span>
            <div className="deck-card-meta">
              <span className="badge">{t('Revision {rev}', { rev: deck.revision })}</span>
              <div className="deck-card-actions">
                <button className="secondary" type="button" disabled={busy}
                  aria-label={t('Restore {title}', { title: deck.title })}
                  onClick={() => { void changeTrash(deck, 'restoreDeck'); }}>{t('Restore presentation')}</button>
                <button className="secondary" type="button" disabled={busy}
                  aria-label={t('Delete {title} permanently', { title: deck.title })}
                  onClick={() => { void removePermanently(deck); }}>{t('Delete permanently')}</button>
              </div>
            </div>
          </li>)}
        </ul>}
      </details>
    </main>
  </>;
}

function Studio({ id }: { id: string }) {
  const { t } = useLocale();
  const [deck, setDeck] = useState<Deck>();
  const [error, setError] = useState('');
  useEffect(() => { getDeck(id).then(setDeck).catch((error: unknown) => setError(failure(error))); }, [id]);
  return deck ? <Editor initial={deck} brand={<Brand />} /> : <>
    <header className="topbar"><Brand /></header>
    <main className="library">
      {error ? <p role="alert">{error}</p> : <p role="status">{t("Opening presentation…")}</p>}
    </main>
  </>;
}

function Presenter({ id }: { id: string }) {
  const { t } = useLocale();
  const [snapshot, setSnapshot] = useState<PresenterSnapshot>();
  const [error, setError] = useState('');
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    async function open() {
      const settings = new URLSearchParams(location.search);
      const language = settings.get('locale');
      const locale = language === 'vi-VN' || language === 'en-US' ? language : undefined;
      const deck = await getDeck(id);
      if (!active) return;
      const session = await startSession({ deckId: id, expectedRevision: deck.revision, slideId: settings.get('slide') ?? undefined, locale });
      if (active) setSnapshot(session);
      else await closePresenter(session.sessionId);
    }
    open().catch((error: unknown) => { if (active) setError(failure(error)); });
    return () => { active = false; };
  }, [id]);
  const exit = useCallback(() => {
    const navigate = () => location.assign(deckUrl(id));
    if (snapshot) void closePresenter(snapshot.sessionId).then(navigate, navigate);
    else navigate();
  }, [id, snapshot]);
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        exit();
        return;
      }
      if (!snapshot || pending.current || (event.target instanceof HTMLElement && event.target.closest('button,a'))) return;
      const action = ['ArrowRight', 'PageDown', ' '].includes(event.key) ? 'next'
        : ['ArrowLeft', 'PageUp'].includes(event.key) ? 'previous' : undefined;
      if (!action) return;
      event.preventDefault();
      pending.current = true;
      setError('');
      sendPresenterAction(snapshot.sessionId, { action, expectedSeq: snapshot.seq })
        .then(setSnapshot).catch((error: unknown) => setError(failure(error)))
        .finally(() => { pending.current = false; });
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [exit, snapshot]);
  return <main className="presenter">
    {error && <p role="alert">{error}</p>}
    {snapshot ? <img src={`/api/audience/${snapshot.audienceToken}/svg?seq=${snapshot.frameSeq}&play=1`}
      alt={t('Slide {number}', { number: snapshot.index + 1 })} />
      : !error && <p role="status">{t('Loading slide…')}</p>}
    <a className="present-exit" href={deckUrl(id)} onClick={(event) => { event.preventDefault(); exit(); }}>{t('Exit presentation')}</a>
  </main>;
}

const [, surface, id] = location.pathname.split('/');
const container = document.querySelector('#root');
if (!container) throw new Error('Missing studio mount.');
const routes = {
  audience: id && <AudienceView token={id} />,
  rehearse: id && <PresenterView deckId={id} />,
  present: id && <Presenter id={id} />,
  deck: id && <Studio id={id} />,
};
const route = surface && Object.hasOwn(routes, surface) ? routes[surface as keyof typeof routes] : undefined;
createRoot(container).render(<LocaleProvider>{route || <Library />}</LocaleProvider>);
