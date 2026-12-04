import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { GenerationRequest, LocaleTag } from '@slideforge/contracts';
import { deckUrl, generateOutline, reviewBrief } from './client';
import type { BriefPlanReview } from './client';
import { useLocale } from './locale';

type DataRow = { label: string; value: number };

const INTENTS = [
  'auto', 'comparison', 'timeline', 'process', 'table', 'kpi', 'flowchart', 'statement', 'gantt', 'waterfall', 'cycle',
] as const;

function parseDelimitedRows(text: string): DataRow[] {
  const lines = text.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const sep = lines[0]!.includes('\t') ? '\t' : ',';
  const rows: DataRow[] = [];
  for (const line of lines) {
    const parts = line.split(sep).map((cell) => cell.trim().replace(/^"|"$/gu, ''));
    if (parts.length < 2) continue;
    const rawVal = parts[1]!.replace(/\s+/gu, '').replace(/,/gu, '.');
    const value = Number(rawVal);
    if (parts[0] && Number.isFinite(value)) rows.push({ label: parts[0].slice(0, 64), value });
  }
  return rows.slice(0, 12);
}

export function BriefForm({ language }: { language: LocaleTag }) {
  const { t } = useLocale();
  const [brief, setBrief] = useState('');
  const [dataRows, setDataRows] = useState<DataRow[]>([]);
  const [sourceNote, setSourceNote] = useState('');
  const [presentationMode, setPresentationMode] = useState<'' | 'live_talk' | 'self_reading'>('');
  const [audience, setAudience] = useState('');
  const [review, setReview] = useState<BriefPlanReview>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function attachSource(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      if (/\.(csv|tsv)$/iu.test(file.name)) {
        const parsed = parseDelimitedRows(content);
        if (parsed.length === 0) {
          setError(t('The outline did not fit the supported layouts.'));
          return;
        }
        setDataRows(parsed);
        setSourceNote(`${file.name} (${parsed.length})`);
        if (!brief.trim()) setBrief(`Summarize ${file.name} data across ${parsed.map((r) => r.label).join(', ')}.`);
      } else if (/\.json$/iu.test(file.name)) {
        const parsed = JSON.parse(content) as { brief?: string; rows?: DataRow[] };
        if (typeof parsed.brief === 'string') setBrief(parsed.brief.slice(0, 8000));
        if (Array.isArray(parsed.rows)) setDataRows(parsed.rows.slice(0, 12));
        setSourceNote(file.name);
      } else {
        setBrief(content.trim().slice(0, 8000));
        setSourceNote(file.name);
      }
      setReview(undefined);
      setError('');
    } catch {
      setError(t('The outline did not fit the supported layouts.'));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      if (!review) {
        const plan = await reviewBrief({
          brief: brief.trim(),
          locale: language,
          requestId: crypto.randomUUID(),
          ...(presentationMode ? { presentationMode } : {}),
          ...(audience.trim() ? { audience: audience.trim() } : {}),
          ...(dataRows.length > 0 ? { data: { rows: dataRows } } : {}),
        });
        setReview(plan);
      } else {
        const result = await generateOutline(review.request);
        if (result.status === 'created') location.assign(deckUrl(result.deck.id));
        else setError(t('The outline did not fit the supported layouts.'));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('The outline did not fit the supported layouts.'));
    } finally {
      setPending(false);
    }
  }

  function updateSlide(index: number, patch: Partial<GenerationRequest['slides'][number]>) {
    setReview((current) => current && {
      ...current,
      request: {
        ...current.request,
        slides: current.request.slides.map((slide, position) =>
          position === index ? { ...slide, ...patch } : slide),
      },
    });
  }

  const draft = review?.request;

  return <details className="outline-create">
    <summary>{t('Plan from brief')}</summary>
    <form onSubmit={submit}>
      <label>{t('Attach local source')}
        <input type="file" accept=".txt,.md,.csv,.tsv,.json" disabled={pending} onChange={attachSource} />
      </label>
      {sourceNote && <p className="muted">{sourceNote}</p>}
      <label>{t('Presentation brief')}
        <textarea rows={5} minLength={10} maxLength={8000} required disabled={pending} value={brief}
          onChange={(event) => { setBrief(event.target.value); setReview(undefined); setError(''); }} />
      </label>
      <label>{t('Presentation mode')}
        <select disabled={pending} value={presentationMode}
          onChange={(event) => { setPresentationMode(event.target.value as '' | 'live_talk' | 'self_reading'); setReview(undefined); }}>
          <option value="">{t('Auto')}</option>
          <option value="live_talk">{t('Live talk')}</option>
          <option value="self_reading">{t('Self-reading deck')}</option>
        </select>
      </label>
      <label>{t('Target audience')}
        <input maxLength={160} disabled={pending} value={audience}
          placeholder={t('e.g. Executive leadership, engineering team')}
          onChange={(event) => { setAudience(event.target.value); setReview(undefined); }} />
      </label>
      {review && draft && <section className="brief-plan" aria-label={t('Presentation plan')}>
        <label>{t('Presentation name')}
          <input required maxLength={100} value={draft.title} disabled={pending}
            onChange={(event) => setReview({ ...review, request: { ...draft, title: event.target.value } })} />
        </label>
        <p className="muted">
          <strong>{t('Story arc')}:</strong> {review.storyArc} · {review.presentationMode}
        </p>
        {review.verifiedFacts.length > 0 && <>
          <p><strong>{t('Verified facts')}</strong></p>
          <ul>{review.verifiedFacts.map((text, index) => <li key={index}>{text}</li>)}</ul>
        </>}
        {review.unknowns.length > 0 && <>
          <p><strong>{t('Needs verification')}</strong></p>
          <ul>{review.unknowns.map((text, index) => <li key={index}>{text}</li>)}</ul>
        </>}
        {draft.slides.map((slide, index) => <fieldset key={index} disabled={pending}>
          <legend>{t('Planned slide {number}', { number: index + 1 })}</legend>
          <p className="muted">
            {slide.purpose && <><strong>{t('Slide purpose')}:</strong> {slide.purpose} · </>}
            {slide.evidenceType && <><strong>{t('Evidence type')}:</strong> {slide.evidenceType}</>}
            {slide.missingDataStrategy && slide.missingDataStrategy !== 'none' && <> · <strong>{t('Missing data')}:</strong> {slide.missingDataStrategy}</>}
          </p>
          <label>{t('Slide title')}
            <input value={slide.title} maxLength={100} onChange={(event) => updateSlide(index, { title: event.target.value })} />
          </label>
          <label>{t('Slide intent')}
            <select value={slide.intent} onChange={(event) => updateSlide(index, { intent: event.target.value as typeof INTENTS[number] })}>
              {INTENTS.map((intent) => <option key={intent} value={intent}>{intent}</option>)}
            </select>
          </label>
          <label>{t('Slide body')}
            <textarea value={slide.body} rows={2} maxLength={320} onChange={(event) => updateSlide(index, { body: event.target.value })} />
          </label>
          {slide.items.length > 0 && <ul>{slide.items.map((item, position) =>
            <li key={position}>{item.title}{item.body && <p>{item.body}</p>}</li>)}</ul>}
        </fieldset>)}
      </section>}
      {error && <p role="alert" className="problem">{error}</p>}
      <button className="primary" disabled={pending || brief.trim().length < 10 || Boolean(draft && !draft.title.trim())}>
        {t(pending && draft ? 'Building presentation…' : draft ? 'Build presentation offline' : 'Review brief')}
      </button>
    </form>
  </details>;
}
