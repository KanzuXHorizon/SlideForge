import { useEffect, useRef, useState } from 'react';
import { evaluateReportClaim, parseReportRecords, reportClaimSuggestion } from '@slideforge/contracts';
import type { Deck, ReportClaim, ReportClaimReview, ReportRefresh, ReportSource, SlideCommand } from '@slideforge/contracts';
import { previewCommands } from './client';
import { useLocale } from './locale';

const initial = (): ReportSource => ({ id: crypto.randomUUID(), csv: '', keyColumn: '', valueColumn: '', bindings: [] });
const kinds = { chart: 'Chart', kpi: 'Linked KPI', table: 'Table' } as const;
const issues = {
  malformed: 'Check separators, quotes, and column counts.',
  empty: 'The file needs a header and at least one data row.',
  'duplicate-header': 'Column names must be nonempty and unique.',
  'missing-column': 'Choose a different column for this mapping.',
  'duplicate-key': 'This row key appears more than once.',
  'invalid-key': 'Use a single-line row key of up to 24 characters.',
  'invalid-number': 'Enter a valid number within the supported range.',
  'blank-number': 'This chart or KPI needs a number for every row.',
  'missing-target': 'The linked slide or object could not be found.',
  'missing-value': 'The mapped rows cannot calculate this KPI.',
  'ambiguous-target': 'This object is already linked to a source.',
  'incompatible-target': 'This object cannot display the mapped rows.',
  layout: 'The proposed values do not fit the slide layout.',
  'trashed-deck': 'Restore the presentation before updating the source.',
  'source-limit': 'This presentation already has 12 report sources.',
  'locked-target': 'Unlock the conclusion before removing its link.',
  'invalid-claim': 'Choose distinct periods and columns and one conclusion per slide.',
  'claim-review-required': 'Review the title before changing its declared direction.',
} as const;
const comparisonIssues = {
  'missing-comparison-column': 'A comparison column is missing.',
  'blank-comparison-cell': 'A comparison value is blank.',
  'invalid-comparison-cell': 'A comparison value is invalid.',
} as const;

function ClaimDetails({ claim, review, deck, valueColumn }: { claim: ReportClaim; review: ReportClaimReview; deck: Deck; valueColumn: string }) {
  const { locale, t } = useLocale();
  const fmt = new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 });
  const status = review.status === 'consistent' ? 'Matches the data'
    : review.status === 'contradicted' ? 'Conclusion conflicts with the data' : 'Comparison data is missing';
  const slide = deck.slides.findIndex(({ id }) => id === claim.slideId);
  return <div>
    <strong>{t(status)}{review.acknowledged ? ` · ${t('Reviewed and kept')}` : ''}</strong>
    <p>{t('Slide {current} of {total}', { current: slide + 1, total: deck.slides.length })} · {deck.slides[slide]?.title}</p>
    <p>{t('Sum by period')} · {claim.metric} · {claim.unit}<br />
      {claim.previousPeriod} ({claim.previousColumn}): {review.previous === null ? '—' : fmt.format(review.previous)}<br />
      {claim.currentPeriod} ({valueColumn}): {review.current === null ? '—' : fmt.format(review.current)}<br />
      {t('Expected direction')}: {t(claim.direction)} · {t('Observed direction')}: {review.direction ? t(review.direction) : '—'}</p>
    {review.comparisonIssue && <p>{t(comparisonIssues[review.comparisonIssue])}</p>}
  </div>;
}

function ReviewClaim({ deck, source, submit }: { deck: Deck; source: ReportSource; submit: Submit }) {
  const { t } = useLocale();
  const [manual, setManual] = useState('');
  const claim = source.claim;
  const review = evaluateReportClaim(source, deck.acknowledgedReportClaims?.includes(source.id));
  if (!claim || !review || !deck.slides.some(({ id, trashed }) => id === claim.slideId && !trashed)) return null;
  const correct = (title: string) => submit([{ operation: 'reviewReportClaim', sourceId: source.id, decision: { kind: 'correct', title } }]);
  return <section className="report-review">
    <ClaimDetails claim={claim} review={review} deck={deck} valueColumn={source.valueColumn} />
    {review.status !== 'consistent' && !review.acknowledged && <>
      {!claim.locked && (['vi-VN', 'en-US'] as const).map((language) => {
        const suggestion = reportClaimSuggestion(claim, review, language);
        if (!suggestion) return null;
        return <p key={language}><button type="button" className="secondary" onClick={() => void correct(suggestion)}>
          {t('Use suggested title')} · {language === 'vi-VN' ? 'Tiếng Việt' : 'English'}
        </button> {suggestion}</p>;
      })}
      <button type="button" className="secondary" onClick={() => void submit([{
        operation: 'reviewReportClaim', sourceId: source.id, decision: { kind: 'keep' },
      }])}>{t('Keep this title')}</button>
    </>}
    {claim.locked ? <p>{t('The conclusion title is locked.')}</p> : <label>{t('Write a corrected title')}
      <input value={manual} maxLength={100} onChange={(event) => setManual(event.target.value)} />
      <button type="button" className="secondary" disabled={!manual.trim()} onClick={() => void correct(manual)}>{t('Save corrected title')}</button>
    </label>}
  </section>;
}

type Submit = (commands: SlideCommand[]) => Promise<boolean>;

export function ReportSourcePanel({ deck, disabled, submit, trigger, duplicate }: {
  deck: Deck; disabled: boolean; submit: Submit; trigger: React.RefObject<HTMLDialogElement | null>;
  duplicate: (title: string) => Promise<void>;
}) {
  const { t } = useLocale();
  const [draft, setDraft] = useState<ReportSource>(() => deck.reportSources?.[0] ?? initial());
  const [preview, setPreview] = useState<{ revision: number; result: ReportRefresh }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [copyTitle, setCopyTitle] = useState('');
  const intent = useRef(0);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const slides = deck.slides.filter(({ trashed }) => !trashed);
  const saved = deck.reportSources?.find(({ id }) => id === draft.id);
  useEffect(() => {
    if (saved) setDraft(saved);
  }, [saved]);
  useEffect(() => {
    if (!preview) return;
    previewHeading.current?.focus({ preventScroll: true });
    previewHeading.current?.scrollIntoView({ block: 'start' });
  }, [preview]);
  const headings = parseReportRecords(draft.csv)?.rows[0] ?? [];
  const command = { operation: 'updateReportSource', source: draft } as const;
  function change(source: ReportSource) {
    intent.current++;
    setDraft(source);
    setError('');
    setPreview(undefined);
  }
  async function read(file?: File) {
    if (!file) return;
    const token = ++intent.current;
    setPending(true);
    setPreview(undefined);
    setError('');
    try {
      if (file.size > 32 * 1024) throw new Error();
      const csv = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (token !== intent.current) return;
      setFileName(file.name);
      change({ ...draft, csv });
    } catch {
      if (token === intent.current) setError(t('Choose a valid UTF-8 CSV or TSV file up to 32 KB.'));
    } finally {
      setPending(false);
    }
  }
  async function inspect() {
    setPending(true);
    setError('');
    setPreview(undefined);
    const token = ++intent.current;
    try {
      const response = await previewCommands({ deckId: deck.id, expectedRevision: deck.revision, requestId: crypto.randomUUID(), commands: [command] });
      if (token === intent.current && response.reportRefresh) setPreview({ result: response.reportRefresh, revision: response.expectedRevision });
    } catch (failure) {
      if (token === intent.current) setError(failure instanceof Error ? failure.message : t('Could not preview report data.'));
    } finally {
      setPending(false);
    }
  }
  function slideName(id: string) {
    const index = slides.findIndex((slide) => slide.id === id);
    return index < 0 ? id : `${index + 1} · ${slides[index]?.title || t('Untitled slide')}`;
  }
  const chooseSlide = (value: string, update: (id: string) => void) => <select value={value} onChange={(event) => update(event.target.value)}>
    {value && !slides.some(({ id }) => id === value) && <option value={value}>{t('Linked slide unavailable')}</option>}
    {slides.map(({ id }) => <option key={id} value={id}>{slideName(id)}</option>)}
  </select>;
  const changeClaim = (claim: ReportClaim) => change({ ...draft, claim });
  return <dialog ref={trigger} className="report-dialog" aria-labelledby="report-source-heading">
    <header><h2 id="report-source-heading">{t('Report data')}</h2>
      <button type="button" className="secondary" onClick={() => trigger.current?.close()}>{t('Close')}</button>
    </header>
    <fieldset className="motion-fields" disabled={disabled || pending}>
      <div className="report-grid">
        <label>{t('New period presentation name')}<input maxLength={100} value={copyTitle}
          onChange={(event) => setCopyTitle(event.target.value)} /></label>
        <button type="button" className="secondary" disabled={!copyTitle.trim()} onClick={() => void duplicate(copyTitle.trim())}>{t('Make a period copy')}</button>
      </div>
      <label>{t('Saved source')}<select value={saved?.id ?? ''} onChange={(event) => {
        setFileName('');
        change(deck.reportSources?.find(({ id }) => id === event.target.value) ?? initial());
      }}>
        <option value="">{t('New source')}</option>
        {deck.reportSources?.map(({ id, valueColumn }) => <option key={id} value={id}>{valueColumn} · {id.slice(0, 8)}</option>)}
      </select></label>
      {saved && <ReviewClaim key={`${saved.id}:${deck.revision}`} deck={deck} source={saved} submit={submit} />}
      <label>{t('UTF-8 data file')}<input key={draft.id} type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"
        onChange={(event) => void read(event.target.files?.[0])} /></label>
      {fileName && <p role="status">{fileName}</p>}
      <datalist id="report-source-columns">{headings.filter(Boolean).map((name, index) => <option key={index} value={name} />)}</datalist>
      <div className="report-grid">
        <label>{t('Row key column')}<input list="report-source-columns" value={draft.keyColumn} maxLength={120}
          onChange={(event) => change({ ...draft, keyColumn: event.target.value })} /></label>
        <label>{t('Current value column')}<input list="report-source-columns" value={draft.valueColumn} maxLength={120}
          onChange={(event) => change({ ...draft, valueColumn: event.target.value })} /></label>
      </div>
      {draft.bindings.map((binding, index) => {
        const stats = slides.find(({ id }) => id === binding.slideId)?.linkedStats ?? [];
        function replace(next: ReportSource['bindings'][number]) {
          change({ ...draft, bindings: draft.bindings.map((item, slot) => index === slot ? next : item) });
        }
        return <div key={index} className="report-grid">
          <label>{t('Slide')}{chooseSlide(binding.slideId, (slideId) => replace(binding.kind === 'kpi'
            ? { ...binding, slideId, statId: '' } : { ...binding, slideId }))}</label>
          <label>{t('Linked object')}<select value={binding.kind} onChange={(event) => {
            const { slideId } = binding;
            const kind = event.target.value;
            if (kind === 'kpi') replace({ kind, slideId, statId: stats[0]?.id ?? '' });
            else if (kind === 'chart' || kind === 'table') replace({ kind, slideId });
          }}>{Object.entries(kinds).map(([kind, label]) => <option key={kind} value={kind}>{t(label)}</option>)}</select></label>
          {binding.kind === 'kpi' && <label>{t('Linked KPI')}<select value={binding.statId}
            onChange={(event) => replace({ ...binding, statId: event.target.value })}>
            <option value="">{t('Select a KPI')}</option>{stats.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></label>}
          <button type="button" className="secondary" onClick={() => change({
            ...draft, bindings: draft.bindings.filter((_, slot) => slot !== index),
          })}>{t('Remove mapping')}</button>
        </div>;
      })}
      <button type="button" className="secondary" disabled={draft.bindings.length >= 200} onClick={() => change({
        ...draft, bindings: [...draft.bindings, { kind: 'chart', slideId: slides[0]!.id }],
      })}>{t('Link an object')}</button>
      <label className="checkbox"><input type="checkbox" checked={!!draft.claim} onChange={(event) => change({
        ...draft, claim: event.target.checked ? {
          slideId: slides[0]!.id, metric: '', unit: '', previousColumn: '', previousPeriod: '', currentPeriod: '', direction: 'increase',
        } : undefined,
      })} />{t('Check a quantitative conclusion')}</label>
      {draft.claim && <div className="report-grid">
        <label>{t('Conclusion slide')}{chooseSlide(draft.claim.slideId, (slideId) => changeClaim({ ...draft.claim!, slideId }))}</label>
        {([['metric', 'Metric', 32], ['metricEn', 'Metric in English', 32], ['unit', 'Unit', 24], ['unitEn', 'Unit in English', 24], ['previousColumn', 'Previous value column', 120],
          ['previousPeriod', 'Previous period', 24], ['currentPeriod', 'Current period', 24]] as const).map(([key, label, max]) =>
          <label key={key}>{t(label)}<input value={draft.claim![key] ?? ''} maxLength={max}
            list={key === 'previousColumn' ? 'report-source-columns' : undefined}
            onChange={(event) => changeClaim({ ...draft.claim!, [key]: (key === 'metricEn' || key === 'unitEn') && !event.target.value ? undefined : event.target.value })} /></label>
        )}
        <label>{t('Expected direction')}<select value={draft.claim.direction} disabled={saved?.claim?.slideId === draft.claim.slideId}
          onChange={(event) => {
          const direction = event.target.value;
          if (direction === 'increase' || direction === 'decrease' || direction === 'unchanged') changeClaim({ ...draft.claim!, direction });
        }}>{(['increase', 'decrease', 'unchanged'] as const).map((direction) => <option key={direction} value={direction}>{t(direction)}</option>)}</select></label>
        <label className="checkbox"><input type="checkbox" checked={!!draft.claim.locked}
          onChange={(event) => changeClaim({ ...draft.claim!, locked: event.target.checked })} />{t('Lock conclusion title')}</label>
      </div>}
      <button type="button" className="secondary" onClick={() => void inspect()}
        disabled={!draft.csv || !draft.keyColumn || !draft.valueColumn || !draft.bindings.length ||
          draft.bindings.some((item) => item.kind === 'kpi' && !item.statId) ||
          !!(draft.claim && (!draft.claim.metric || !draft.claim.unit || !draft.claim.previousColumn || !draft.claim.previousPeriod || !draft.claim.currentPeriod))}>
        {t('Preview report changes')}
      </button>
      {preview && <>
        <h3 ref={previewHeading} tabIndex={-1}>{t('Affected slides and objects')}</h3>
        <div>{t('Row key column')}: {preview.result.mapping.keyColumn} · {t('Current value column')}: {preview.result.mapping.valueColumn}</div>
        {preview.result.issues.length > 0 && <ul role="alert">
          {preview.result.issues.map((issue, index) => <li key={index}>
            {[issue.slideId && slideName(issue.slideId), issue.kind && t(kinds[issue.kind]), issue.column,
              issue.row && t('Row {row}', { row: issue.row }), t(issues[issue.code])].filter(Boolean).join(' · ')}
          </li>)}
        </ul>}
        {preview.result.impacts.map((item) => <div key={`${item.slideId}-${item.kind}-${item.kind === 'kpi' ? item.statId : ''}`} className="report-impact">
          <strong>{[slideName(item.slideId), t(kinds[item.kind]), item.label, item.dependent && t('Uses the same rows')].filter(Boolean).join(' · ')}</strong>
          <div className="report-grid">{([['Before', item.before], ['After', item.after]] as const).map(([label, value]) =>
            <div key={label}><span>{t(label)}</span>{Array.isArray(value) ?
              <table aria-label={t(label)}><tbody>{value.map((row, rowIndex) => <tr key={rowIndex}>
                {row.map((cell, column) => <td key={column}>{cell ?? '—'}</td>)}
              </tr>)}</tbody></table> : <p>{value ?? '—'}</p>}</div>)}</div>
        </div>)}
        {draft.claim && preview.result.claim && <ClaimDetails claim={draft.claim} review={preview.result.claim} deck={deck} valueColumn={draft.valueColumn} />}
        <button type="button" className="primary" disabled={preview.result.issues.length > 0 || preview.revision !== deck.revision}
          onClick={() => void submit([command]).then((ok) => {
            if (ok) {
              setPreview(undefined);
              trigger.current?.scrollTo({ top: 0 });
            } else setError(t('Could not apply the preview. Reopen the presentation if its revision changed.'));
          })}>
          {t('Apply and save report data')}
        </button>
      </>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
