import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Deck, DeckSummary } from '@slideforge/contracts';
import { deckUrl, execute, getDeck, getPresentation, listDecks, svgUrl } from './client';
import { Editor } from './editor';
import { AudienceView, PresenterView } from './presentation';
import './studio.css';

function failure(error: unknown) {
  return error instanceof Error ? error.message : 'The local studio could not complete the request.';
}

function Brand() {
  return <a className="brand" href="/"><span className="brand-mark" aria-hidden="true" />SlideForge</a>;
}

function Library() {
  const [decks, setDecks] = useState<DeckSummary[]>();
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { listDecks().then(setDecks).catch((error: unknown) => setError(failure(error))); }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const deck = await execute({ operation: 'createDeck', title, requestId: crypto.randomUUID() });
      location.assign(deckUrl(deck.id));
    } catch (error) {
      setError(failure(error));
      setBusy(false);
    }
  }

  return <>
    <header className="topbar"><Brand /></header>
    <main className="library">
      <h1>Presentations</h1>
      <form className="new-deck" onSubmit={create}>
        <label>Presentation name<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <button className="primary" disabled={busy || !title.trim()}>New presentation</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {decks === undefined && !error && <p role="status">Loading presentations…</p>}
      {decks?.length === 0 && <p className="muted">Create a presentation to start editing your first slide.</p>}
      {decks && decks.length > 0 && <ul className="deck-list">
        {decks.map((deck) => <li key={deck.id}><a href={deckUrl(deck.id)}>{deck.title}</a></li>)}
      </ul>}
    </main>
  </>;
}

function Studio({ id }: { id: string }) {
  const [deck, setDeck] = useState<Deck>();
  const [error, setError] = useState('');
  useEffect(() => { getDeck(id).then(setDeck).catch((error: unknown) => setError(failure(error))); }, [id]);
  return deck ? <Editor initial={deck} brand={<Brand />} /> : <>
    <header className="topbar"><Brand /></header>
    <main className="library">
      {error ? <p role="alert">{error}</p> : <p role="status">Opening presentation…</p>}
    </main>
  </>;
}

function Presenter({ id }: { id: string }) {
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
  return <main className="presenter">
    {error && <p role="alert">{error}</p>}
    {slide ? <img src={svgUrl(id, slide)} alt={`Slide ${index + 1}`} /> : !error && <p role="status">{slides ? 'No visible slides.' : 'Loading slide…'}</p>}
    <a className="present-exit" href={deckUrl(id)}>Exit presentation</a>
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
createRoot(container).render(route || <Library />);
