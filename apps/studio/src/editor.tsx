import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Command, Deck, HistoryState, Slide } from '@slideforge/contracts';
import { execute, getHistory, svgUrl } from './client';
import { MotionPanel } from './motion-panel';
import { TemplatePanel } from './template-panel';
import { SlideNavigator } from './slide-navigator';
import type { NavigationMode } from './slide-navigator';

function SlideInspector({ slide, busy, save, onDirty }: {
  slide: Slide;
  busy: boolean;
  save: (title: string, body: string, rows: Slide['rows'], notes: string) => Promise<unknown>;
  onDirty: (dirty: boolean) => void;
}) {
  const [title, setTitle] = useState(slide.title);
  const [body, setBody] = useState(slide.body);
  const [notes, setNotes] = useState(slide.notes ?? '');
  const [nextKey, setNextKey] = useState(slide.rows.length);
  const [rows, setRows] = useState(() => slide.rows.map(({ label, value }, key) => ({ key, label, value: String(value) })));
  const dirty = title !== slide.title || body !== slide.body || notes !== (slide.notes ?? '') ||
    rows.length !== slide.rows.length || rows.some((row, index) => row.label !== slide.rows[index]?.label || row.value !== String(slide.rows[index]?.value));

  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const keepDraft = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', keepDraft);
    return () => window.removeEventListener('beforeunload', keepDraft);
  }, [dirty, onDirty]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await save(title, body, rows.map(({ label, value }) => ({ label, value: Number(value) })), notes);
  }

  function update(key: number, cell: 'label' | 'value', value: string) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, [cell]: value } : row));
  }

  return <form className="inspector" onSubmit={submit}>
    <h2>Slide content</h2>
    <fieldset disabled={busy} className="inspector-fields">
      <label>Slide title<input maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Slide body<textarea rows={4} maxLength={320} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      <fieldset className="chart-form">
        <legend>Chart data</legend>
        <table>
          <thead><tr><th scope="col">Category</th><th scope="col">Value</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.key}>
            <td><input required maxLength={24} aria-label={`Category ${index + 1}`} value={row.label} onChange={(event) => update(row.key, 'label', event.target.value)} /></td>
            <td><input required type="number" min="-1000000000" max="1000000000" step="any" aria-label={`Value ${index + 1}`} value={row.value} onChange={(event) => update(row.key, 'value', event.target.value)} /></td>
            <td><button type="button" className="remove" aria-label={`Remove data row ${index + 1}`} onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>×</button></td>
          </tr>)}</tbody>
        </table>
        <button type="button" className="secondary" disabled={rows.length >= 6} onClick={() => {
          setRows((current) => [...current, { key: nextKey, label: '', value: '' }]);
          setNextKey((current) => current + 1);
        }}>Add data row</button>
      </fieldset>
      <details className="notes">
        <summary>Speaker notes</summary>
        <label><span className="sr-only">Private speaker notes</span><textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      </details>
      <button className="primary" disabled={!dirty}>Save slide</button>
    </fieldset>
  </form>;
}

export function Editor({ initial, brand }: { initial: Deck; brand: ReactNode }) {
  const [deck, setDeck] = useState(initial);
  const [selected, setSelected] = useState(initial.slides.find(({ trashed }) => !trashed)?.id);
  const [mode, setMode] = useState<NavigationMode>('rail');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [templateDirty, setTemplateDirty] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryState>();
  const [historyError, setHistoryError] = useState('');
  const [frameTime, setFrameTime] = useState<number>();
  const { id, revision } = deck;
  useEffect(() => {
    let cancelled = false;
    getHistory(id).then((state) => {
      if (!cancelled) {
        setHistory(state);
        setHistoryError(state.revision !== revision ? 'This presentation changed in another window. Reopen it to refresh history.' : '');
      }
    }).catch(() => {
      if (!cancelled) setHistoryError('Could not load edit history.');
    });
    return () => { cancelled = true; };
  }, [id, revision]);
  const activeSlides = deck.slides.filter(({ trashed }) => !trashed);
  const slide = activeSlides.find(({ id }) => id === selected) ?? activeSlides[0];
  if (!slide) return <p role="alert">This presentation has no slides.</p>;
  const slideId = slide.id;
  const frameQuery = frameTime === undefined ? '' : `&t=${frameTime}`;

  async function submit(commands: Extract<Command, { operation: 'batch_commands' }>['commands']) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      setDeck(await execute({
        operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: crypto.randomUUID(), commands,
      }));
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The slide could not be saved.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const hasDraft = dirty || templateDirty;
  const historyUnavailable = busy || hasDraft || history?.revision !== revision;
  return <>
    <header className="topbar editor-bar">
      {brand}
      <h1>{deck.title}</h1>
      <span className="save-state" role="status" aria-label="Save status">{busy ? 'Saving…' : hasDraft || error ? 'Unsaved' : 'Saved'}</span>
      <div className="history-controls" role="group" aria-label="Edit history">
        <button type="button" className="secondary" disabled={historyUnavailable || !history?.canUndo} onClick={() => { void submit([{ operation: 'undo' }]); }}>Undo</button>
        <button type="button" className="secondary" disabled={historyUnavailable || !history?.canRedo} onClick={() => { void submit([{ operation: 'redo' }]); }}>Redo</button>
      </div>
      <a className="primary" href={`/present/${deck.id}?slide=${slideId}`}>Present</a>
      <a className="secondary" href={`/rehearse/${deck.id}?slide=${slideId}&rev=${revision}`}>Presenter view</a>
    </header>
    <main className={`editor editor-${mode}`}>
      <SlideNavigator deck={deck} active={activeSlides} selected={slideId} mode={mode} setMode={setMode} disabled={busy || hasDraft}
        select={(value) => { setSelected(value); setFrameTime(undefined); }} submit={submit} />
      <section className="canvas" aria-label="Canvas" hidden={mode === 'grid'}>
        <img src={`${svgUrl(deck.id, slide.id)}?v=${deck.revision}${frameQuery}`} alt="Slide preview" />
      </section>
      <aside className="inspector-panel">
        {historyError && <p className="problem" role="alert">{historyError}</p>}
        {error && <p className="problem" role="alert">{error}</p>}
        <SlideInspector key={`content:${slide.id}:${deck.revision}`} slide={slide} busy={busy || templateDirty} onDirty={setDirty}
          save={(title, body, rows, notes) => {
            const commands: Extract<Command, { operation: 'batch_commands' }>['commands'] = [
              { operation: 'updateText', slideId, title, body }, { operation: 'updateDataset', slideId, rows },
            ];
            if (notes !== (slide.notes ?? '')) commands.push({ operation: 'updateNotes', slideId, notes });
            return submit(commands);
          }} />
        <TemplatePanel key={`template:${slideId}:${deck.revision}`} slide={slide} disabled={busy || dirty} onDirty={setTemplateDirty}
          save={(template, items) => submit([{ operation: 'switchTemplate', slideId, template }, { operation: 'updateSmartItems', slideId, items }])} />
        <MotionPanel key={slideId} slide={slide} disabled={busy || hasDraft} time={frameTime} seek={setFrameTime}
          save={(motion) => submit([{ operation: 'updateMotion', slideId, motion }])} />
      </aside>
    </main>
  </>;
}
