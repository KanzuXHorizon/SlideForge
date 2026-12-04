import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { chartRowLimits, flowchartDiagram, namedChartData, resolveTableData, supportsNamedChartSeries, validWaterfallOrder, type LinkedStatistic, type NamedChartData, type TableData, type Command, type Deck, type HistoryState, type LocaleTag, type Slide, type VisualData } from '@slideforge/contracts';
import { deckUrl, execute, getHistory, importLocalImage, listThemes, previewCommands, svgUrl, type ThemeListing } from './client';
import { MotionPanel } from './motion-panel';
import { TemplatePanel } from './template-panel';
import { ThemePanel } from './theme-panel';
import { PreflightPanel } from './preflight-panel';
import { buildPaletteThemes, CommandPalette, type PaletteAction } from './command-palette';
import { SlideNavigator } from './slide-navigator';
import type { NavigationMode } from './slide-navigator';
import { LocaleSwitcher, useLocale } from './locale';
import { TranslationPanel } from './translation-panel';
import { ExportPanel } from './export-panel';
import { ShapePanel } from './shape-panel';
import { FlowchartFields } from './flowchart-fields';
import { BilingualFields, emptyBilingual } from './bilingual-fields';
import { LineChartFields, lineChartDraft } from './line-chart-fields';
import { WaterfallFields, serializeWaterfall, waterfallDraft } from './waterfall-fields';
import { ChartImportFields } from './chart-import-fields';
import { ChartSeriesFields, chartSeriesDraft } from './chart-series-fields';
import { LinkedStatFields } from './linked-stat-fields';
import { TableFields } from './table-fields';
import { ReportSourcePanel } from './report-source-panel';

type SlideContentEdit = {
  title: string;
  body: string;
  rows: Slide['rows'];
  notes: string;
  diagram?: VisualData['diagram'];
  bilingual?: VisualData['bilingual'];
  chartStyle?: Slide['chartStyle'];
  waterfall?: VisualData['waterfall'];
  namedSeries?: NamedChartData | null;
  linkedStats?: LinkedStatistic[];
  table?: TableData;
};

function SlideInspector({ slide, contentLocale, busy, save, onDirty }: {
  slide: Slide;
  contentLocale: LocaleTag;
  busy: boolean;
  save: (edit: SlideContentEdit) => Promise<unknown>;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useLocale();
  const [title, setTitle] = useState(slide.title);
  const [body, setBody] = useState(slide.body);
  const [notes, setNotes] = useState(slide.notes ?? '');
  const [nextKey, setNextKey] = useState(slide.rows.length);
  const [rows, setRows] = useState(() => slide.rows.map(({ label, value }, key) => ({ key, label, value: String(value) })));
  const [originalGraph] = useState(() => slide.template?.id === 'flow_chart' ? flowchartDiagram(slide) : undefined);
  const [graph, setGraph] = useState(originalGraph);
  const [originalPair] = useState(() => slide.template?.id === 'bilingual' ? slide.visualData?.bilingual ?? emptyBilingual : undefined);
  const [pair, setPair] = useState(originalPair);
  const lineChart = slide.template?.id === 'chart_line' || slide.template?.id === 'chart_area';
  const [originalLineStyle] = useState(() => lineChart ? lineChartDraft(slide) : undefined);
  const [lineStyle, setLineStyle] = useState(originalLineStyle);
  const [originalWaterfall] = useState(() => slide.template?.id === 'chart_waterfall' ? waterfallDraft(slide) : undefined);
  const [waterfall, setWaterfall] = useState(originalWaterfall);
  const isTable = slide.template?.id === 'table-v2';
  const supportsSeries = isTable || supportsNamedChartSeries(slide.template?.id);
  const [originalTable] = useState(() => isTable ? slide.visualData?.table ?? resolveTableData(slide, contentLocale) : undefined);
  const [table, setTable] = useState(originalTable);
  const tableDirty = JSON.stringify(table) !== JSON.stringify(originalTable);
  const [originalSeries] = useState(() => {
    const data = supportsSeries ? namedChartData(slide) : undefined;
    return data && chartSeriesDraft(data);
  });
  const [series, setSeries] = useState(originalSeries);
  const [linkedStats, setLinkedStats] = useState(slide.linkedStats ?? []);
  const seriesDirty = JSON.stringify(series) !== JSON.stringify(originalSeries);
  const statsDirty = JSON.stringify(linkedStats) !== JSON.stringify(slide.linkedStats ?? []);
  const named = series && { categories: series.categories, series: series.series.map(({ values, ...item }) => ({
    ...item, values: values.map((value) => value === '' ? null : Number(value)),
  })) };
  const numericRows = rows.map(({ label, value }) => ({
    label: label.trim(), value: label.trim() && value !== '' ? Number(value) : NaN,
  }));
  const draftVisualData = seriesDirty ? { ...slide.visualData, categories: named?.categories, series: named?.series } : slide.visualData;
  const waterfallDirty = JSON.stringify(waterfall) !== JSON.stringify(originalWaterfall);
  const waterfallValid = !waterfall || validWaterfallOrder(waterfall);
  const lineStyleDirty = JSON.stringify(lineStyle) !== JSON.stringify(originalLineStyle);
  const graphDirty = JSON.stringify(graph) !== JSON.stringify(originalGraph);
  const pairDirty = JSON.stringify(pair) !== JSON.stringify(originalPair);
  const dirty = title !== slide.title || body !== slide.body || notes !== (slide.notes ?? '') ||
    graphDirty || pairDirty || lineStyleDirty || waterfallDirty || seriesDirty || statsDirty || tableDirty || rows.length !== slide.rows.length ||
    rows.some((row, index) => row.label !== slide.rows[index]?.label || row.value !== String(slide.rows[index]?.value));

  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const keepDraft = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', keepDraft);
    return () => window.removeEventListener('beforeunload', keepDraft);
  }, [dirty, onDirty]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!waterfallValid) return;
    const chartStyle = lineStyleDirty && lineStyle ? {
      showEndLabels: lineStyle.showEndLabels, showLegend: lineStyle.showLegend, focusSeriesIndex: lineStyle.focusSeriesIndex,
      referenceLine: lineStyle.reference && { label: lineStyle.reference.label, value: Number(lineStyle.reference.value) },
    } : undefined;
    await save({
      title, body, notes, rows: rows.map(({ label, value }) => ({ label, value: Number(value) })),
      diagram: graphDirty ? graph : undefined, bilingual: pairDirty ? pair : undefined,
      chartStyle, waterfall: waterfallDirty && waterfall ? serializeWaterfall(waterfall) : undefined,
      namedSeries: seriesDirty ? named ?? null : undefined,
      linkedStats: statsDirty ? linkedStats : undefined,
      table: tableDirty ? table : undefined,
    });
  }

  function update(key: number, cell: 'label' | 'value', value: string) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, [cell]: value } : row));
  }

  return <form className="inspector" onSubmit={submit}>
    <h2>{t("Slide content")}</h2>
    <fieldset disabled={busy} className="inspector-fields">
      <label>{t("Slide title")}<input maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>{t("Slide body")}<textarea rows={4} maxLength={320} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      {table && <TableFields table={table} data={{ rows: numericRows, visualData: draftVisualData }} locale={contentLocale} change={setTable} />}
      {!graph && !pair && !waterfall && <fieldset className="chart-form">
        <legend>{t("Chart data")}</legend>
        <ChartImportFields acceptsSeries={supportsSeries} apply={(imported) => {
          setSeries(imported.named ? chartSeriesDraft(imported.named) : undefined);
          if (imported.rows) {
            setRows(imported.rows.map(({ label, value }, index) => ({ key: nextKey + index, label, value: String(value) })));
            setNextKey(nextKey + imported.rows.length);
          }
        }} />
        {series ? <ChartSeriesFields draft={series} change={setSeries} clear={() => setSeries(undefined)} /> : <>
        <table>
          <thead><tr><th scope="col">{t("Category")}</th><th scope="col">{t("Value")}</th><th scope="col"><span className="sr-only">{t("Actions")}</span></th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.key}>
            <td><input required maxLength={chartRowLimits.labelLength} aria-label={t('Category {row}', { row: index + 1 })} value={row.label} onChange={(event) => update(row.key, 'label', event.target.value)} /></td>
            <td><input required type="number" min={-chartRowLimits.absoluteValue} max={chartRowLimits.absoluteValue} step="any" aria-label={t('Value {row}', { row: index + 1 })} value={row.value} onChange={(event) => update(row.key, 'value', event.target.value)} /></td>
            <td><button type="button" className="remove" aria-label={t('Remove data row {row}', { row: index + 1 })} onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>×</button></td>
          </tr>)}</tbody>
        </table>
        <button type="button" className="secondary" disabled={rows.length >= chartRowLimits.count} onClick={() => {
          setRows((current) => [...current, { key: nextKey, label: '', value: '' }]);
          setNextKey((current) => current + 1);
        }}>{t("Add data row")}</button>
        </>}
      </fieldset>}
      {graph && <FlowchartFields graph={graph} change={setGraph} />}
      {pair && <BilingualFields pair={pair} change={setPair} />}
      {waterfall && <WaterfallFields stages={waterfall} change={setWaterfall} />}
      {lineStyle && <LineChartFields draft={lineStyle} change={setLineStyle}
        series={series?.series.map(({ name }) => name) ?? []} />}
      <LinkedStatFields stats={linkedStats} data={{ rows: numericRows, visualData: draftVisualData }}
        locale={contentLocale} change={setLinkedStats} />
      <details className="notes">
        <summary>{t("Speaker notes")}</summary>
        <label><span className="sr-only">{t("Private speaker notes")}</span><textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      </details>
      <div className={dirty ? 'inspector-save-bar dirty' : 'inspector-save-bar'}>
        <button className="primary" disabled={!dirty || !waterfallValid}>{t("Save slide")}</button>
      </div>
    </fieldset>
  </form>;
}

export function Editor({ initial, brand }: { initial: Deck; brand: ReactNode }) {
  const { t } = useLocale();
  const [deck, setDeck] = useState(initial);
  const [selected, setSelected] = useState(initial.slides.find(({ trashed }) => !trashed)?.id);
  const [mode, setMode] = useState<NavigationMode>('rail');
  const [focusMode, setFocusMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [templateDirty, setTemplateDirty] = useState(false);
  const [translationDirty, setTranslationDirty] = useState(false);
  const [shapeDirty, setShapeDirty] = useState(false);
  const [previewLocale, setPreviewLocale] = useState<LocaleTag>();
  const [error, setError] = useState('');
  const reportDialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<HistoryState>();
  const [historyError, setHistoryError] = useState('');
  const [frameTime, setFrameTime] = useState<number>();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteThemes, setPaletteThemes] = useState<ThemeListing[]>([]);
  const [canvasHint, setCanvasHint] = useState<string>('');
  const [activeSection, setActiveSection] = useState<'content' | 'design' | 'critique' | 'motion' | 'export'>('content');
  const { id, revision } = deck;
  const hasDraft = dirty || templateDirty || translationDirty || shapeDirty;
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
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.isComposing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!busy && !hasDraft && !document.querySelector('dialog:modal')) setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, hasDraft]);

  useEffect(() => {
    if (!paletteOpen || paletteThemes.length > 0) return;
    listThemes().then(setPaletteThemes).catch(() => undefined);
  }, [paletteOpen, paletteThemes.length]);

  const activeSlides = deck.slides.filter(({ trashed }) => !trashed);
  const slide = activeSlides.find(({ id }) => id === selected) ?? activeSlides[0];
  const slideIndex = slide ? activeSlides.findIndex(({ id }) => id === slide.id) : -1;

  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if (event.isComposing || document.querySelector('dialog:modal')) return;
      if (event.key === 'Escape' && focusMode && !paletteOpen) {
        event.preventDefault();
        setFocusMode(false);
        return;
      }
      if (paletteOpen || busy || hasDraft) return;
      if (event.altKey) {
        if (event.key === 'ArrowLeft' && slideIndex > 0) {
          event.preventDefault();
          setSelected(activeSlides[slideIndex - 1]!.id);
          setFrameTime(undefined);
        } else if (event.key === 'ArrowRight' && slideIndex >= 0 && slideIndex < activeSlides.length - 1) {
          event.preventDefault();
          setSelected(activeSlides[slideIndex + 1]!.id);
          setFrameTime(undefined);
        }
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inTextField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (inTextField) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === 'z' && !event.shiftKey && history?.revision === revision && history.canUndo) {
          event.preventDefault();
          void submit([{ operation: 'undo' }]);
        } else if (((key === 'z' && event.shiftKey) || key === 'y') && history?.revision === revision && history.canRedo) {
          event.preventDefault();
          void submit([{ operation: 'redo' }]);
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [activeSlides, busy, focusMode, hasDraft, history, paletteOpen, revision, slideIndex]);

  if (!slide) return <p role="alert">This presentation has no slides.</p>;
  const slideId = slide.id;
  const frameQuery = frameTime === undefined ? '' : `&t=${frameTime}`;
  const localeQuery = previewLocale === undefined ? '' : `&locale=${previewLocale}`;

  function stepSlide(delta: -1 | 1) {
    if (busy || hasDraft) return;
    const next = activeSlides[slideIndex + delta];
    if (!next) return;
    setSelected(next.id);
    setFrameTime(undefined);
  }

  type InspectorSection = 'content' | 'design' | 'critique' | 'motion' | 'export';

  function jumpToInspectorSection(section: InspectorSection) {
    setActiveSection(section);
    const panel = document.querySelector('.inspector-panel');
    if (!panel) return;
    if (section === 'content') {
      panel.querySelector('.inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const target = panel.querySelector<HTMLDetailsElement>(`[data-inspector-section="${section}"] > details.motion-details`);
    if (!target) return;
    target.open = true;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  type EditCommands = Extract<Command, { operation: 'batch_commands' }>['commands'];
  async function submit(edit: EditCommands | (() => Promise<EditCommands>)) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      const commands = typeof edit === 'function' ? await edit() : edit;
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

  const historyUnavailable = busy || hasDraft || history?.revision !== revision;

  const paletteActions: PaletteAction[] = [
    ...(slideIndex > 0 ? [{
      id: 'prev-slide',
      label: t('Previous slide'),
      category: t('Slides'),
      run: () => stepSlide(-1),
    }] : []),
    ...(slideIndex < activeSlides.length - 1 ? [{
      id: 'next-slide',
      label: t('Next slide'),
      category: t('Slides'),
      run: () => stepSlide(1),
    }] : []),
    {
      id: 'add-slide',
      label: t('New slide'),
      category: t('Slides'),
      run: () => void submit([{ operation: 'addSlide', slideId: crypto.randomUUID(), afterId: slideId }]),
    },
    {
      id: 'dup-slide',
      label: t('Duplicate slide'),
      category: t('Slides'),
      run: () => void submit([{ operation: 'duplicateSlide', slideId, newSlideId: crypto.randomUUID() }]),
    },
    {
      id: 'toggle-focus',
      label: t(focusMode ? 'Exit focus mode' : 'Focus mode'),
      category: t('Slide navigation'),
      run: () => setFocusMode((prev) => !prev),
    },
    {
      id: 'view-rail',
      label: `${t('Slide navigation view')}: ${t('Rail')}`,
      category: t('Slide navigation'),
      run: () => { setFocusMode(false); setMode('rail'); },
    },
    {
      id: 'view-outline',
      label: `${t('Slide navigation view')}: ${t('Outline')}`,
      category: t('Slide navigation'),
      run: () => { setFocusMode(false); setMode('outline'); },
    },
    {
      id: 'view-grid',
      label: `${t('Slide navigation view')}: ${t('Grid')}`,
      category: t('Slide navigation'),
      run: () => { setFocusMode(false); setMode('grid'); },
    },
    {
      id: 'jump-critique',
      label: t('Design critique & preflight'),
      category: t('Inspector sections'),
      run: () => { setFocusMode(false); jumpToInspectorSection('critique'); },
    },
    {
      id: 'jump-motion',
      label: t('Motion preview'),
      category: t('Inspector sections'),
      run: () => { setFocusMode(false); jumpToInspectorSection('motion'); },
    },
    {
      id: 'jump-export',
      label: t('Export'),
      category: t('Inspector sections'),
      run: () => { setFocusMode(false); jumpToInspectorSection('export'); },
    },
    ...(!historyUnavailable && history?.canUndo ? [{
      id: 'undo',
      label: t('Undo'),
      category: t('Edit history'),
      run: () => void submit([{ operation: 'undo' }]),
    }] : []),
    ...(!historyUnavailable && history?.canRedo ? [{
      id: 'redo',
      label: t('Redo'),
      category: t('Edit history'),
      run: () => void submit([{ operation: 'redo' }]),
    }] : []),
    {
      id: 'layout-default',
      label: `${t('Layout variant')}: ${t('Default')}`,
      category: t('Layout variant'),
      run: () => void submit([{ operation: 'setSlideLayout', slideId, layout: 'default' }]),
    },
    {
      id: 'layout-left',
      label: `${t('Layout variant')}: ${t('Split left')}`,
      category: t('Layout variant'),
      run: () => void submit([{ operation: 'setSlideLayout', slideId, layout: 'split-left' }]),
    },
    {
      id: 'layout-right',
      label: `${t('Layout variant')}: ${t('Split right')}`,
      category: t('Layout variant'),
      run: () => void submit([{ operation: 'setSlideLayout', slideId, layout: 'split-right' }]),
    },
    ...buildPaletteThemes(paletteThemes, (theme) => void submit([{
      operation: 'applyTheme',
      theme: { id: theme.id, name: theme.name, accent: theme.accent, background: theme.background },
    }]), t),
  ];

  return <div className="editor-shell">
    <header className="topbar editor-bar">
      <div className="editor-identity">
        {brand}
        <h1 title={deck.title}>{deck.title}</h1>
      </div>
      <span className="save-state" role="status" aria-label={t("Save status")}>{t(busy ? 'Saving…' : hasDraft || error ? 'Unsaved' : 'Saved')}</span>
      <span className="topbar-sep" aria-hidden="true" />
      <button type="button" className="secondary kbd-trigger" disabled={busy || hasDraft}
        onClick={() => setPaletteOpen(true)} title={t('Command palette')}>
        Ctrl+K
      </button>
      <div className="history-controls" role="group" aria-label={t("Edit history")}>
        <button type="button" className="secondary" disabled={historyUnavailable || !history?.canUndo} onClick={() => { void submit([{ operation: 'undo' }]); }}>{t("Undo")}</button>
        <button type="button" className="secondary" disabled={historyUnavailable || !history?.canRedo} onClick={() => { void submit([{ operation: 'redo' }]); }}>{t("Redo")}</button>
      </div>
      <span className="topbar-sep" aria-hidden="true" />
      <button type="button" className="secondary" disabled={busy || hasDraft} onClick={() => reportDialog.current?.showModal()}>{t('Report data')}</button>
      <a className="primary" href={`/present/${deck.id}?slide=${slideId}${localeQuery}`}>{t("Present")}</a>
      <a className="secondary" href={`/rehearse/${deck.id}?slide=${slideId}&rev=${revision}`}>{t("Presenter view")}</a>
      <button type="button" className="secondary focus-toggle" aria-pressed={focusMode} onClick={() => setFocusMode(!focusMode)}>
        {t('Focus mode')}
      </button>
      <LocaleSwitcher />
    </header>
    {historyError && <p className="problem editor-problem" role="alert">{historyError}</p>}
    {error && <p className="problem editor-problem" role="alert">{error}</p>}
    <main className={`editor editor-${focusMode ? 'focus' : mode}`}>
      <SlideNavigator deck={deck} active={activeSlides} selected={slideId} mode={mode} setMode={setMode} hidden={focusMode} disabled={busy || hasDraft}
        select={(value) => { setSelected(value); setFrameTime(undefined); }} submit={submit} />
      <section className="canvas" aria-label={t("Canvas")} hidden={!focusMode && mode === 'grid'}>
        <img
          src={`${svgUrl(deck.id, slide.id)}?v=${deck.revision}${localeQuery}${frameQuery}`}
          alt={t("Slide preview")}
          aria-description={slide.shapes?.filter(({ shape }) => shape === 'image').map(({ alt }) => alt).filter(Boolean).join(' · ') || undefined}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const sx = Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 1920);
            const sy = Math.round(((event.clientY - rect.top) / Math.max(1, rect.height)) * 1080);
            const hitShape = slide.shapes?.slice().reverse().find((sh) =>
              sx >= sh.geometry.x && sx <= sh.geometry.x + sh.geometry.width &&
              sy >= sh.geometry.y && sy <= sh.geometry.y + sh.geometry.height);
            setCanvasHint(hitShape ? `${hitShape.shape} (${sx}, ${sy})` : `${sx}, ${sy}`);
            if (!focusMode && !hitShape && sy < 280) {
              document.querySelector<HTMLInputElement>('.inspector input')?.focus();
            }
          }}
        />
        {canvasHint && <span className="canvas-coords" role="status">{canvasHint}</span>}
        <div className="canvas-stage-bar" role="group" aria-label={t("Slide navigation")}>
          <button type="button" className="secondary stage-step" disabled={busy || hasDraft || slideIndex <= 0}
            aria-label={t("Previous slide")} title="Alt+←" onClick={() => stepSlide(-1)}>‹</button>
          <span className="stage-counter">{t('Slide {current} of {total}', { current: slideIndex + 1, total: activeSlides.length })}</span>
          <button type="button" className="secondary stage-step" disabled={busy || hasDraft || slideIndex >= activeSlides.length - 1}
            aria-label={t("Next slide")} title="Alt+→" onClick={() => stepSlide(1)}>›</button>
          {focusMode && <button type="button" className="secondary stage-exit-focus" onClick={() => setFocusMode(false)}>{t("Exit focus mode")}</button>}
        </div>
      </section>
      <aside className="inspector-panel" hidden={focusMode}>
        <nav className="inspector-nav" aria-label={t("Inspector sections")}>
          {([
            ['content', 'Content'],
            ['design', 'Design'],
            ['critique', 'Critique'],
            ['motion', 'Motion'],
            ['export', 'Export'],
          ] as const).map(([sec, label]) => (
            <button key={sec} type="button"
              className={activeSection === sec ? 'inspector-nav-pill active' : 'inspector-nav-pill'}
              aria-pressed={activeSection === sec}
              onClick={() => jumpToInspectorSection(sec)}>{t(label)}</button>
          ))}
        </nav>
        <SlideInspector key={`content:${slide.id}:${deck.revision}`} slide={slide} contentLocale={deck.sourceLocale ?? 'en-US'} busy={busy || templateDirty || translationDirty || shapeDirty} onDirty={setDirty}
          save={({ title, body, rows, notes, diagram, bilingual, chartStyle, waterfall, namedSeries, linkedStats, table }) => {
            const commands: Extract<Command, { operation: 'batch_commands' }>['commands'] = [
              { operation: 'updateText', slideId, title, body }, { operation: 'updateDataset', slideId, rows },
            ];
            if (notes !== (slide.notes ?? '')) commands.push({ operation: 'updateNotes', slideId, notes });
            if (diagram) commands.push({ operation: 'updateDiagram', slideId, diagram });
            if (chartStyle) commands.push({ operation: 'updateChartStyle', slideId, style: chartStyle });
            if (bilingual) commands.push({
              operation: 'updateVisualData', slideId, visualData: { ...slide.visualData, bilingual },
            });
            if (waterfall) commands.push({
              operation: 'updateVisualData', slideId, visualData: { ...slide.visualData, waterfall },
            });
            if (namedSeries !== undefined) commands.push({
              operation: 'updateVisualData', slideId, visualData: {
                ...slide.visualData, categories: namedSeries?.categories, series: namedSeries?.series,
              },
            });
            if (table) commands.push({ operation: 'updateTable', slideId, table });
            if (linkedStats) {
              const previous = new Map((slide.linkedStats ?? []).map((stat) => [stat.id, stat]));
              for (const { id: statId, ...stat } of linkedStats) {
                if (JSON.stringify(previous.get(statId)) !== JSON.stringify({ id: statId, ...stat })) {
                  commands.push({ operation: 'linkStatistic', slideId, statId, ...stat });
                }
                previous.delete(statId);
              }
              for (const statId of previous.keys()) commands.push({ operation: 'unlinkStatistic', slideId, statId });
            }
            return submit(commands);
          }} />
        <div data-inspector-section="design">
          <ThemePanel deck={deck} slide={slide} disabled={busy || hasDraft} submit={submit} />
          <TemplatePanel key={`template:${slideId}:${deck.revision}`} slide={slide} disabled={busy || dirty || translationDirty || shapeDirty} onDirty={setTemplateDirty}
            save={(template, items, intersections) => {
              const commands: Extract<Command, { operation: 'batch_commands' }>['commands'] = [
                { operation: 'switchTemplate', slideId, template }, { operation: 'updateSmartItems', slideId, items },
              ];
              if (intersections) commands.push({ operation: 'updateVisualData', slideId, visualData: {
                ...slide.visualData, venn: { intersections },
              } });
              return submit(commands);
            }} />
        </div>
        <div data-inspector-section="critique">
          <PreflightPanel deck={deck} slide={slide} previewLocale={previewLocale} disabled={busy || hasDraft}
            selectSlide={(id) => { setSelected(id); setFrameTime(undefined); }} submit={submit}
            onDeckUpdated={(next) => setDeck(next)} />
        </div>
        <div data-inspector-section="motion">
          <MotionPanel key={slideId} deckId={deck.id} slide={slide} disabled={busy || hasDraft} time={frameTime} seek={setFrameTime}
            save={(motion) => submit([{ operation: 'updateMotion', slideId, motion }])}
            setTransition={(transition) => submit([{ operation: 'setTransition', slideId, transition }])} />
        </div>
        <TranslationPanel key={`translation:${slideId}:${deck.revision}`} deckId={deck.id} slide={slide}
          disabled={busy || dirty || templateDirty || shapeDirty} preview={previewLocale} setPreview={setPreviewLocale} onDirty={setTranslationDirty}
          save={(locale, translation) => submit([{ operation: 'reviewTranslation', slideId, locale, translation }])} />
        <div data-inspector-section="export">
          <ExportPanel deck={deck} current={slideId} language={previewLocale} disabled={busy || hasDraft} onReportReview={() => reportDialog.current?.showModal()} />
        </div>
        <ShapePanel key={'shape:' + slideId} slide={slide} revision={revision} disabled={busy || dirty || templateDirty || translationDirty}
          editing={shapeDirty} onDirty={setShapeDirty} submit={submit}
          previewCrop={async (elementId, crop) => (await previewCommands({
            deckId: id, expectedRevision: revision, requestId: crypto.randomUUID(), renderSlideId: slideId, locale: previewLocale,
            commands: [{ operation: 'updateImageCrop', slideId, elementId, crop }],
          })).renderedPreview?.svg}
          replaceImage={(file, elementId) => submit(async () => {
            const asset = await importLocalImage(file);
            return [{ operation: 'replaceAsset', slideId, elementId, assetSha256: asset.sha256 }];
          })}
          insertImage={(file, id) => submit(async () => {
            const asset = await importLocalImage(file);
            const scale = Math.min(480 / asset.width, 270 / asset.height);
            return [{ operation: 'insertElement', slideId, element: {
              id, shape: 'image', fill: '#ffffff', assetSha256: asset.sha256,
              geometry: { x: 80, y: 608, width: asset.width * scale, height: asset.height * scale },
            } }];
          })} />
      </aside>
    </main>
    <ReportSourcePanel deck={deck} disabled={busy || hasDraft} submit={submit} trigger={reportDialog}
      duplicate={async (title) => {
        const newDeckId = crypto.randomUUID();
        if (await submit([{ operation: 'duplicateDeck', newDeckId, title }])) location.assign(deckUrl(newDeckId));
      }} />
    <CommandPalette open={paletteOpen && !busy && !hasDraft} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
  </div>;
}
