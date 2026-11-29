import { useEffect, useState } from 'react';
import type { AudienceSnapshot, PresentationAction, PresenterSnapshot } from '@slideforge/contracts';
import { audienceSession, closePresenter, deckUrl, getDeck, presenterSession, sendPresenterAction, startSession } from './client';

type WithoutSequence<T> = T extends { expectedSeq: number } ? Omit<T, 'expectedSeq'> : never;
type Action = WithoutSequence<PresentationAction>;

function timerText(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'The presentation session is unavailable.';
}

export function PresenterView({ deckId }: { deckId: string }) {
  const [snapshot, setSnapshot] = useState<PresenterSnapshot>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const key = 'slideforge:presenter:' + deckId;
  const sessionId = snapshot?.sessionId;

  useEffect(() => {
    let stopped = false;
    async function load() {
      const previous = sessionStorage.getItem(key);
      if (previous) {
        try {
          const live = await presenterSession(previous);
          if (!stopped) setSnapshot(live);
          return;
        } catch {
          sessionStorage.removeItem(key);
        }
      }
      const settings = new URLSearchParams(location.search);
      const revisionText = settings.get('rev');
      const expectedRevision = revisionText ? Number(revisionText) : (await getDeck(deckId)).revision;
      const current = await startSession({ deckId, expectedRevision, slideId: settings.get('slide') ?? undefined });
      if (!stopped) {
        sessionStorage.setItem(key, current.sessionId);
        setSnapshot(current);
      }
    }
    load().catch((error: unknown) => { if (!stopped) setError(message(error)); });
    return () => { stopped = true; };
  }, [deckId, key]);

  useEffect(() => {
    if (!sessionId) return;
    let ended = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const fresh = await presenterSession(sessionId!);
        if (!ended) setSnapshot((old) => old && old.seq > fresh.seq ? old : fresh);
      } catch (error) {
        if (!ended) setError(message(error));
      }
      if (!ended) timer = setTimeout(poll, 500);
    }
    timer = setTimeout(poll, 500);
    return () => { ended = true; clearTimeout(timer); };
  }, [sessionId]);

  async function send(action: Action) {
    if (!snapshot || pending) return;
    setPending(true);
    setError('');
    try {
      const now = await sendPresenterAction(snapshot.sessionId, { ...action, expectedSeq: snapshot.seq });
      setSnapshot((old) => old && old.seq > now.seq ? old : now);
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  async function stop() {
    if (!sessionId || pending) return;
    setPending(true);
    try {
      await closePresenter(sessionId);
      sessionStorage.removeItem(key);
      location.assign(deckUrl(deckId));
    } catch (error) {
      setError(message(error));
      setPending(false);
    }
  }

  if (!snapshot) return <main className="library">
    <a href={deckUrl(deckId)}>Back to editor</a>
    {error ? <p role="alert">{error}</p> : <p role="status">Opening presenter view…</p>}
  </main>;
  const next = snapshot.slides[snapshot.index + 1];
  const preview = (slide: string) => `/api/presentation-sessions/${snapshot.sessionId}/slides/${slide}/svg?seq=${snapshot.seq}`;
  return <div className="presenter-desk">
    <header className="topbar">
      <h1>Presenter view</h1>
      <a className="primary" href={`/audience/${snapshot.audienceToken}`} target="_blank" rel="noreferrer">Open audience window</a>
      <button className="secondary" type="button" disabled={pending} onClick={() => { void stop(); }}>End presentation</button>
    </header>
    <main className="presenter-workspace">
      <section className="presenter-previews" aria-label="Slide previews">
        <figure className="presenter-current"><img src={preview(snapshot.slideId)} alt="Current slide preview" /><figcaption>Current slide</figcaption></figure>
        {next && <figure><img src={preview(next.id)} alt="Next slide preview" /><figcaption>Next slide</figcaption></figure>}
      </section>
      <section className="presenter-controls" aria-label="Presentation controls">
        {error && <p className="problem" role="alert">{error}</p>}
        <p role="status" aria-label="Presentation position">Slide {snapshot.index + 1} of {snapshot.count} · Build {snapshot.stage} of {snapshot.stageCount}</p>
        <div className="present-command-row">
          <button className="secondary" disabled={pending || (snapshot.index === 0 && snapshot.stage === 0)} onClick={() => { void send({ action: 'previous' }); }}>Previous</button>
          <button className="primary" disabled={pending || (snapshot.index + 1 === snapshot.count && snapshot.stage === snapshot.stageCount)}
            onClick={() => { void send({ action: 'next' }); }}>Next</button>
        </div>
        <label>Jump to slide<select value={snapshot.slideId} disabled={pending} onChange={(event) => { void send({ action: 'jump', slideId: event.target.value }); }}>
          {snapshot.slides.map(({ id, title }, index) => <option key={id} value={id}>{index + 1}. {title || 'Blank slide'}</option>)}
        </select></label>
        <div className="present-command-row" role="group" aria-label="Audience screen">
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'slide'} onClick={() => { void send({ action: 'screen', screen: 'slide' }); }}>Slide</button>
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'black'} onClick={() => { void send({ action: 'screen', screen: 'black' }); }}>Black</button>
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'white'} onClick={() => { void send({ action: 'screen', screen: 'white' }); }}>White</button>
        </div>
        <h2>Timer</h2>
        <output aria-label="Elapsed time">{timerText(snapshot.timerMs)}</output>
        <div className="present-command-row">
          <button type="button" className="secondary" disabled={pending} onClick={() => { void send({ action: snapshot.paused ? 'resume' : 'pause' }); }}>{snapshot.paused ? 'Resume timer' : 'Pause timer'}</button>
          <button type="button" className="secondary" disabled={pending} onClick={() => { void send({ action: 'resetTimer' }); }}>Reset timer</button>
        </div>
        <h2>Speaker notes</h2>
        <p className="speaker-notes">{snapshot.notes || 'No notes for this slide.'}</p>
      </section>
    </main>
  </div>;
}

export function AudienceView({ token }: { token: string }) {
  const [frame, setFrame] = useState<AudienceSnapshot>();
  const [error, setError] = useState('');
  useEffect(() => {
    let ended = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const fresh = await audienceSession(token);
        if (!ended) {
          setError('');
          setFrame((old) => old?.seq === fresh.seq ? old : fresh);
        }
      } catch (error) {
        if (!ended) { setFrame(undefined); setError(message(error)); }
      }
      if (!ended) timer = setTimeout(poll, 300);
    }
    void poll();
    return () => { ended = true; clearTimeout(timer); };
  }, [token]);
  return <main className="presenter">
    {frame ? <img src={`/api/audience/${token}/svg?seq=${frame.seq}`}
      alt={frame.screen === 'slide' ? `Slide ${frame.index + 1}` : `${frame.screen === 'black' ? 'Black' : 'White'} screen`} />
      : <p role="status">{error || 'Connecting to presentation…'}</p>}
  </main>;
}
