import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Deck, DeckSummary, LocaleTag } from '@slideforge/contracts';
import { deckUrl, execute, getDeck, getPresentation, listDecks, svgUrl } from './client';
import { Editor } from './editor';
import { AudienceView, PresenterView } from './presentation';
import { LocaleProvider, LocaleSwitcher, useLocale } from './locale';
import { OutlineForm } from './outline-form';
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
  const [title, setTitle] = useState('');
  const [sourceLocale, setSourceLocale] = useState<LocaleTag>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { listDecks().then(setDecks).catch((error: unknown) => setError(failure(error))); }, []);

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
      <ImportPanel />
      {error && <p role="alert">{error}</p>}
      {decks === undefined && !error && <p role="status">{t("Loading presentations…")}</p>}
      {decks?.length === 0 && <p className="muted">{t("Create a presentation to start editing your first slide.")}</p>}
      {decks && decks.length > 0 && <ul className="deck-list">
        {decks.map((deck) => <li key={deck.id}><a href={deckUrl(deck.id)}>{deck.title}</a></li>)}
      </ul>}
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
  const [slides, setSlides] = useState<string[]>();
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('slide');
    getPresentation(id).then((available) => {
      setSlides(available);
      setIndex(Math.max(0, requested ? available.indexOf(requested) : 0));
    }).catch((error: unknown) => setError(failure(error)));
  }, [id]);
  const count = slides?.length ?? 0;
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') location.assign(deckUrl(id));
      if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) return;
      if (['ArrowRight', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault();
        setIndex((current) => Math.max(0, Math.min(count - 1, current + 1)));
      }
      if (['ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [id, count]);
  const slide = slides?.[index];
  const requestedLocale = new URLSearchParams(location.search).get('locale');
  const localeQuery = requestedLocale === 'vi-VN' || requestedLocale === 'en-US' ? `?locale=${requestedLocale}` : '';
  return <main className="presenter">
    {error && <p role="alert">{error}</p>}
    {slide ? <img src={svgUrl(id, slide) + localeQuery} alt={t('Slide {number}', { number: index + 1 })} /> : !error && <p role="status">{t(slides ? 'No visible slides.' : 'Loading slide…')}</p>}
    <a className="present-exit" href={deckUrl(id)}>{t("Exit presentation")}</a>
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
