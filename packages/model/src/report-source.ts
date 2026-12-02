import { chartRowLimits, evaluateReportClaim, isChartCategory, linkedStatisticValue, namedChartData, parseReportRecords, reportNumber, resolveTableData, StudioError, tableLimits, usesLegacyRowsChart } from '@slideforge/contracts';
import type { Deck, LocaleTag, ReportRefresh, ReportSource, Slide, SlideCommand } from '@slideforge/contracts';

type Binding = ReportSource['bindings'][number];
type Issue = ReportRefresh['issues'][number];
const reportChartTemplates = ['chart_column', 'chart_bar', 'chart_line', 'chart_area'];

function readReport(source: ReportSource, result: ReportRefresh) {
  const parsed = parseReportRecords(source.csv);
  if (!parsed) {
    result.issues.push({ code: source.csv.trim() ? 'malformed' : 'empty' });
    return;
  }
  const { separator, rows } = parsed;
  const [headings = [], ...values] = rows;
  result.headings = headings;
  if (headings.some((header) => !header) || new Set(headings).size !== headings.length) {
    result.issues.push({ code: 'duplicate-header' });
    return;
  }
  const key = headings.indexOf(source.keyColumn.normalize('NFC'));
  const value = headings.indexOf(source.valueColumn.normalize('NFC'));
  for (const [index, column] of [[key, source.keyColumn], [value, source.valueColumn]] as const) {
    if (index < 0 || key === value) {
      for (const { slideId, kind } of source.bindings) result.issues.push({ code: 'missing-column', column, slideId, kind });
    }
  }
  if (!values.length) result.issues.push({ code: 'empty' });
  if (result.issues.length) return;
  const keys = new Set<string>();
  const observations = values.map((cells, index) => {
    const label = cells[key]!;
    const raw = cells[value]!;
    const number = reportNumber(raw, separator);
    const row = index + 2;
    if (!isChartCategory(label)) result.issues.push({ code: 'invalid-key', row, column: source.keyColumn });
    if (keys.has(label)) result.issues.push({ code: 'duplicate-key', row, column: source.keyColumn });
    keys.add(label);
    if (number !== null && !Number.isFinite(number)) {
      result.issues.push({ code: 'invalid-number', row, column: source.valueColumn });
    }
    return { label, value: number };
  });
  return result.issues.length ? undefined : observations;
}

function projectionKey(binding: Binding) {
  return `${binding.slideId}:${binding.kind === 'table' ? 'table' : 'rows'}`;
}

function snapshot(slide: Slide, binding: Binding, locale: LocaleTag) {
  if (binding.kind === 'kpi') {
    const stat = slide.linkedStats?.find(({ id }) => id === binding.statId);
    return stat ? linkedStatisticValue(stat, slide) ?? null : null;
  }
  if (binding.kind === 'table') {
    const { headers, rows } = resolveTableData(slide, locale);
    return [headers, ...rows];
  }
  return slide.rows.map(({ label, value }) => [label, value]);
}

function impact(binding: Binding, original: Slide, candidate: Slide, locale: LocaleTag): ReportRefresh['impacts'][number] {
  const label = binding.kind === 'kpi' ? original.linkedStats?.find(({ id }) => id === binding.statId)?.label : undefined;
  return {
    ...binding, slideTitle: original.title, ...(label === undefined ? {} : { label }),
    before: snapshot(original, binding, locale), after: snapshot(candidate, binding, locale),
  };
}

function dependentImpacts(binding: Binding, original: Slide, candidate: Slide, locale: LocaleTag) {
  const { slideId } = binding;
  const others: Binding[] = (original.linkedStats ?? [])
    .filter(({ id }) => binding.kind !== 'kpi' || id !== binding.statId)
    .map(({ id }) => ({ kind: 'kpi', slideId, statId: id }));
  const templateId = candidate.template?.id ?? 'standard';
  if (binding.kind === 'kpi' && (usesLegacyRowsChart(templateId) || reportChartTemplates.includes(templateId))) {
    others.push({ kind: 'chart', slideId });
  }
  if (candidate.template?.id === 'table-v2' && candidate.visualData?.table?.source === 'chart') {
    others.push({ kind: 'table', slideId });
  }
  return others.map((item) => ({ ...impact(item, original, candidate, locale), dependent: true as const }))
    .filter(({ before, after }) => JSON.stringify(before) !== JSON.stringify(after));
}

function project(slide: Slide, binding: Binding, source: ReportSource, observations: NonNullable<ReturnType<typeof readReport>>): Issue['code'] | undefined {
  if (binding.kind === 'table') {
    if (slide.template?.id !== 'table-v2' || observations.length > tableLimits.rows) return 'incompatible-target';
    const style = { ...slide.visualData?.table };
    delete style.source;
    slide.visualData = { ...slide.visualData, table: {
      ...style, headers: [source.keyColumn, source.valueColumn],
      rows: observations.map(({ label, value }) => [label, value]),
    } };
    return;
  }
  if (binding.kind === 'chart' && slide.template && slide.template.id !== 'standard' && !reportChartTemplates.includes(slide.template.id)) {
    return 'incompatible-target';
  }
  if (observations.length > chartRowLimits.count || namedChartData(slide)) return 'incompatible-target';
  if (observations.some(({ value }) => value === null)) return 'blank-number';
  slide.rows = observations.flatMap(({ label, value }) => value === null ? [] : [{ label, value }]);
  if (binding.kind === 'kpi') {
    const stat = slide.linkedStats?.find(({ id }) => id === binding.statId);
    if (!stat) return 'missing-target';
    if (stat.source?.kind === 'series' || (stat.mode === 'value' && !stat.source?.category)) return 'incompatible-target';
    if (linkedStatisticValue(stat, slide) === undefined) return 'missing-value';
  }
}

export function prepareReportRefresh(deck: Deck, source: ReportSource) {
  const result: ReportRefresh = {
    sourceId: source.id, mapping: { keyColumn: source.keyColumn, valueColumn: source.valueColumn },
    headings: [], issues: [], impacts: [],
  };
  const existing = deck.reportSources ?? [];
  const active = existing.find(({ id }) => id === source.id);
  if (deck.trashed) result.issues.push({ code: 'trashed-deck' });
  if (existing.length >= 12 && !active) result.issues.push({ code: 'source-limit' });
  const observations = readReport(source, result);
  const claimed = new Set(existing.filter(({ id }) => id !== source.id)
    .flatMap(({ bindings }) => bindings.map(projectionKey)));
  if (active?.claim?.locked && active.claim.slideId !== source.claim?.slideId) {
    result.issues.push({ code: 'locked-target', slideId: active.claim.slideId });
  }
  if (source.claim) {
    const { claim } = source;
    if (active?.claim?.slideId === claim.slideId && active.claim.direction !== claim.direction) {
      result.issues.push({ code: 'claim-review-required', slideId: claim.slideId });
    }
    if (!deck.slides.some(({ id, trashed }) => id === claim.slideId && !trashed)) {
      result.issues.push({ code: 'missing-target', slideId: claim.slideId });
    } else if (claim.previousColumn.normalize('NFC') === source.valueColumn.normalize('NFC') ||
      claim.previousPeriod === claim.currentPeriod ||
      existing.some(({ id, claim: other }) => id !== source.id && other?.slideId === claim.slideId)) {
      result.issues.push({ code: 'invalid-claim', slideId: claim.slideId });
    }
    result.claim = evaluateReportClaim(source);
    if (observations && result.claim?.comparisonIssue === 'invalid-comparison-cell') {
      result.issues.push({ code: 'invalid-number', slideId: claim.slideId, column: claim.previousColumn });
    }
  }
  const changed = new Map<string, Slide>();
  const projected: Binding[] = [];
  const locale = deck.sourceLocale ?? 'en-US';
  if (observations) {
    for (const binding of source.bindings) {
      const { slideId, kind } = binding;
      const original = deck.slides.find(({ id, trashed }) => id === slideId && !trashed);
      const slide = changed.get(slideId) ?? original;
      const key = projectionKey(binding);
      const candidate = slide && structuredClone(slide);
      const code = claimed.has(key) ? 'ambiguous-target'
        : candidate ? project(candidate, binding, source, observations) : 'missing-target';
      claimed.add(key);
      if (!candidate || !original || code) {
        result.issues.push({ code: code ?? 'missing-target', slideId, kind });
        continue;
      }
      projected.push(binding);
      changed.set(slideId, candidate);
    }
  }
  for (const binding of projected) {
    const original = deck.slides.find(({ id }) => id === binding.slideId)!;
    const candidate = changed.get(binding.slideId)!;
    result.impacts.push(impact(binding, original, candidate, locale));
    if (binding.kind !== 'table') result.impacts.push(...dependentImpacts(binding, original, candidate, locale));
  }
  return { result, changed };
}

export function applyReportRefresh(deck: Deck, source: ReportSource) {
  const { result, changed } = prepareReportRefresh(deck, source);
  const existing = deck.reportSources ?? [];
  if (result.issues.length) throw new StudioError('invalid', `Report source cannot be applied (${result.issues[0]?.code}).`);
  deck.slides = deck.slides.map((slide) => changed.get(slide.id) ?? slide);
  deck.reportSources = [...existing.filter(({ id }) => id !== source.id), source];
  if (deck.acknowledgedReportClaims) deck.acknowledgedReportClaims = deck.acknowledgedReportClaims.filter((id) => id !== source.id);
}

export function reviewReportClaim(deck: Deck, { sourceId, decision }: Extract<SlideCommand, { operation: 'reviewReportClaim' }>) {
  const source = deck.reportSources?.find(({ id }) => id === sourceId);
  const claim = source?.claim;
  const slide = deck.slides.find(({ id, trashed }) => id === claim?.slideId && !trashed);
  if (!source || !claim || !slide) throw new StudioError('missing', 'The report conclusion was not found.');
  if (deck.trashed) throw new StudioError('conflict', 'Restore the presentation before reviewing its conclusion.');
  const evaluation = evaluateReportClaim(source);
  if (decision.kind === 'correct') {
    if (claim.locked) throw new StudioError('conflict', 'The conclusion title is locked.');
    slide.title = decision.title;
  }
  if (decision.kind === 'keep' || !evaluation?.direction) {
    deck.acknowledgedReportClaims = [...new Set([...(deck.acknowledgedReportClaims ?? []), sourceId])];
    return;
  }
  claim.direction = evaluation.direction;
  if (deck.acknowledgedReportClaims) deck.acknowledgedReportClaims = deck.acknowledgedReportClaims.filter((id) => id !== sourceId);
}

export function guardReportProjection(deck: Deck, slide: Slide, command: SlideCommand) {
  const bindings = deck.reportSources?.flatMap(({ bindings }) => bindings.filter(({ slideId }) => slideId === slide.id));
  if (!bindings?.length) return;
  const ownsRows = bindings.some(({ kind }) => kind !== 'table');
  const ownsTable = bindings.some(({ kind }) => kind === 'table');
  const overwritesRows = (command.operation === 'createDataset' || command.operation === 'updateDataset') &&
    ownsRows && JSON.stringify(command.rows) !== JSON.stringify(slide.rows);
  const overwritesVisual = command.operation === 'updateVisualData' &&
    ((ownsRows && !!command.visualData.series?.length) ||
      (ownsTable && JSON.stringify(command.visualData.table) !== JSON.stringify(slide.visualData?.table)));
  const changesTable = command.operation === 'updateTable' && ownsTable &&
    (command.table.source !== slide.visualData?.table?.source ||
      JSON.stringify([command.table.headers, command.table.rows]) !== JSON.stringify([slide.visualData?.table?.headers, slide.visualData?.table?.rows]));
  const changesKpi = (command.operation === 'unlinkStatistic' ||
    (command.operation === 'linkStatistic' && (command.source?.kind === 'series' || command.mode === 'value' && !command.source?.category))) &&
    bindings.some((item) => item.kind === 'kpi' && item.statId === command.statId);
  if (overwritesRows || overwritesVisual || changesTable || changesKpi) {
    throw new StudioError('conflict', 'Update the linked data through its report source.');
  }
}
