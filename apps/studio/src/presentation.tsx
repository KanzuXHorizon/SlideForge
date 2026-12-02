import { useCallback, useEffect, useState } from 'react';
import type { AudienceSnapshot, PresentationAction, PresenterSnapshot } from '@slideforge/contracts';
import { audienceSession, closePresenter, deckUrl, getDeck, presenterSession, sendPresenterAction, startSession } from './client';
import { useLocale } from './locale';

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
  const { t } = useLocale();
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

  const send = useCallback(async (action: Action) => {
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
  }, [pending, snapshot]);

  useEffect(() => {
    if (!snapshot) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.tagName === 'BUTTON' || target.tagName === 'A')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        if (snapshot.index + 1 < snapshot.count || snapshot.stage < snapshot.stageCount) {
          event.preventDefault();
          void send({ action: 'next' });
        }
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        if (snapshot.index > 0 || snapshot.stage > 0) {
          event.preventDefault();
          void send({ action: 'previous' });
        }
      } else if (event.key.toLowerCase() === 'b') {
        event.preventDefault();
        void send({ action: 'screen', screen: snapshot.screen === 'black' ? 'slide' : 'black' });
      } else if (event.key.toLowerCase() === 'w') {
        event.preventDefault();
        void send({ action: 'screen', screen: snapshot.screen === 'white' ? 'slide' : 'white' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send, snapshot]);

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
    <a href={deckUrl(deckId)}>{t("Back to editor")}</a>
    {error ? <p role="alert">{error}</p> : <p role="status">{t("Opening presenter view…")}</p>}
  </main>;
  const next = snapshot.slides[snapshot.index + 1];
  const preview = (slide: string) => `/api/presentation-sessions/${snapshot.sessionId}/slides/${slide}/svg?seq=${snapshot.seq}`;
  return <div className="presenter-desk">
    <header className="topbar">
      <h1>{t("Presenter view")}</h1>
      <a className="primary" href={`/audience/${snapshot.audienceToken}`} target="_blank" rel="noreferrer">{t("Open audience window")}</a>
      <button className="secondary" type="button" disabled={pending} onClick={() => { void stop(); }}>{t("End presentation")}</button>
    </header>
    <main className="presenter-workspace">
      <section className="presenter-previews" aria-label={t("Slide previews")}>
        <figure className="presenter-current"><img key={snapshot.slideId} className="slide-anim-fade" src={preview(snapshot.slideId)} alt={t("Current slide preview")} /><figcaption>{t("Current slide")}</figcaption></figure>
        {next ? <figure><img src={preview(next.id)} alt={t("Next slide preview")} /><figcaption>{t("Next slide")}</figcaption></figure>
          : <div className="presenter-end-card muted">{t("End of presentation")}</div>}
      </section>
      <section className="presenter-controls" aria-label={t("Presentation controls")}>
        {error && <p className="problem" role="alert">{error}</p>}
        <p role="status" aria-label={t("Presentation position")}>{t('Slide {slide} of {count} · Build {step} of {steps}', {
          slide: snapshot.index + 1, count: snapshot.count, step: snapshot.stage, steps: snapshot.stageCount,
        })}</p>
        <div className="present-command-row">
          <button className="secondary" disabled={pending || (snapshot.index === 0 && snapshot.stage === 0)} onClick={() => { void send({ action: 'previous' }); }}>{t("Previous")}</button>
          <button className="primary" disabled={pending || (snapshot.index + 1 === snapshot.count && snapshot.stage === snapshot.stageCount)}
            onClick={() => { void send({ action: 'next' }); }}>{t("Next")}</button>
        </div>
        <label>{t("Jump to slide")}<select value={snapshot.slideId} disabled={pending} onChange={(event) => { void send({ action: 'jump', slideId: event.target.value }); }}>
          {snapshot.slides.map(({ id, title }, index) => <option key={id} value={id}>{index + 1}. {title || t('Blank slide')}</option>)}
        </select></label>
        <div className="present-command-row" role="group" aria-label={t("Audience screen")}>
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'slide'} onClick={() => { void send({ action: 'screen', screen: 'slide' }); }}>{t("Slide")}</button>
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'black'} onClick={() => { void send({ action: 'screen', screen: 'black' }); }}>{t("Black")}</button>
          <button type="button" className="secondary" disabled={pending} aria-pressed={snapshot.screen === 'white'} onClick={() => { void send({ action: 'screen', screen: 'white' }); }}>{t("White")}</button>
        </div>
        <h2>{t("Timer")}</h2>
        <output aria-label={t("Elapsed time")}>{timerText(snapshot.timerMs)}</output>
        <div className="present-command-row">
          <button type="button" className="secondary" disabled={pending} onClick={() => { void send({ action: snapshot.paused ? 'resume' : 'pause' }); }}>{t(snapshot.paused ? 'Resume timer' : 'Pause timer')}</button>
          <button type="button" className="secondary" disabled={pending} onClick={() => { void send({ action: 'resetTimer' }); }}>{t("Reset timer")}</button>
        </div>
        <h2>{t("Speaker notes")}</h2>
        <p className="speaker-notes">{snapshot.notes || t('No notes for this slide.')}</p>
        <p className="presenter-shortcuts muted">{t('←/→ Navigate · B Black · W White')}</p>
      </section>
    </main>
  </div>;
}

export function AudienceView({ token }: { token: string }) {
  const { t } = useLocale();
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
          setFrame((old) => old?.frameSeq === fresh.frameSeq ? old : fresh);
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
    {frame ? <img src={`/api/audience/${token}/svg?seq=${frame.frameSeq}&play=1`}
      alt={frame.screen === 'slide' ? t('Slide {number}', { number: frame.index + 1 }) : t(frame.screen === 'black' ? 'Black screen' : 'White screen')} />
      : <p role="status">{error || t('Connecting to presentation…')}</p>}
  </main>;
}
