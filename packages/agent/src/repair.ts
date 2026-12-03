import { repairSlideRequestSchema } from '@slideforge/contracts';
import type { Deck, Slide, TemplateChoice } from '@slideforge/contracts';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

export { repairSlideRequestSchema };

export type RepairDiff = {
  before: { template: string; layout: string; score: number };
  after: { template: string; layout: string; score: number };
  preservedLocks: number;
  scoreDelta: number;
  candidatesEvaluated: number;
  stopReason: 'already-clean' | 'converged' | 'no-improving-candidate';
};

export type RepairSlideResult =
  | { status: 'repaired' | 'unchanged'; deck: Deck; attempts: string[]; diff?: RepairDiff; applied?: boolean }
  | { status: 'quality-failed'; attempts: string[]; issue: string };

function candidateTemplates(slide: Slide): Array<{ template: TemplateChoice; layout?: string }> {
  const count = slide.items?.length ?? 0;
  const candidates: Array<{ template: TemplateChoice; layout?: string }> = [];

  if (slide.visualData?.diagram?.nodes?.length) {
    candidates.push(
      { template: { id: 'flow_chart' }, layout: 'default' },
      { template: { id: 'architecture' }, layout: 'default' },
      { template: { id: 'cycle_diagram' }, layout: 'default' },
      { template: { id: 'process' }, layout: 'default' },
    );
  }
  if (slide.visualData?.timeline) {
    candidates.push({ template: { id: 'timeline' }, layout: 'default' }, { template: { id: 'process' }, layout: 'default' });
  }
  if (slide.visualData?.table) {
    candidates.push({ template: { id: 'table-v2' }, layout: 'default' }, { template: { id: 'cards' }, layout: 'default' });
  }
  if (slide.visualData?.metrics?.length) {
    candidates.push(
      { template: { id: 'big-numbers' }, layout: 'default' },
      { template: { id: 'big-numbers' }, layout: 'split-left' },
      { template: { id: 'dashboard' }, layout: 'default' },
    );
  }
  if (slide.rows.length > 0 && count === 0) {
    candidates.push(
      { template: { id: 'chart_column' }, layout: 'default' },
      { template: { id: 'chart_bar' }, layout: 'default' },
      { template: { id: 'chart_line' }, layout: 'default' },
      { template: { id: 'standard' }, layout: 'default' },
    );
  }
  if (slide.rows.length > 0 && count <= 3) {
    candidates.push(
      { template: { id: 'dashboard' }, layout: 'default' },
      { template: { id: 'list', columns: 2, marker: 'bullet' }, layout: 'default' },
      { template: { id: 'list', columns: 3, marker: 'bullet' }, layout: 'default' },
    );
  }
  if (count === 0) {
    candidates.push(
      { template: { id: 'headline2' }, layout: 'light' },
      { template: { id: 'text' }, layout: 'default' },
      { template: { id: 'standard' }, layout: 'default' },
    );
  } else if (count === 2) {
    candidates.push(
      { template: { id: 'stackDiagram' }, layout: 'compare-neutral' },
      { template: { id: 'textgrid_vertical_icons' }, layout: 'open-metaphor' },
      { template: { id: 'cards' }, layout: 'default' },
      { template: { id: 'list', columns: 2, marker: 'bullet' }, layout: 'default' },
    );
  } else if (count <= 4) {
    candidates.push(
      { template: { id: 'textBoxGrid' }, layout: 'bento' },
      { template: { id: 'textgrid_vertical_icons' }, layout: 'open-metaphor' },
      { template: { id: 'cards' }, layout: 'default' },
      { template: { id: 'list', columns: 2, marker: 'bullet' }, layout: 'default' },
      { template: { id: 'list', columns: 3, marker: 'bullet' }, layout: 'default' },
    );
  } else {
    candidates.push(
      { template: { id: 'list', columns: 3, marker: 'bullet' }, layout: 'default' },
      { template: { id: 'list', columns: 2, marker: 'bullet' }, layout: 'default' },
      { template: { id: 'cards' }, layout: 'default' },
      { template: { id: 'textBoxGrid' }, layout: 'default' },
    );
  }
  return candidates;
}

export function repairSlideOffline(studio: Studio, input: unknown): RepairSlideResult {
  const parsed = repairSlideRequestSchema.safeParse(input);
  if (!parsed.success) throw new StudioError('invalid', 'Invalid slide repair request.');
  const { deckId, expectedRevision, slideId, requestId, dryRun = false, scope = 'auto' } = parsed.data;
  const deck = studio.get(deckId);
  if (deck.revision !== expectedRevision) {
    throw new StudioError('conflict', 'This presentation changed before repair could be applied.');
  }
  const slide = deck.slides.find((s) => s.id === slideId);
  if (!slide) throw new StudioError('missing', 'Slide not found.');
  const locale = deck.sourceLocale ?? 'en-US';
  const context = studio.slideContext(deck, slide);
  const currentQuality = studio.inspectQuality(slide, locale, deck.theme, context);
  const beforeEval = studio.evaluateDraftSlide(slide, locale, deck.theme, context);
  const beforeState = {
    template: slide.template?.id ?? 'standard',
    layout: slide.layout ?? 'default',
    score: Number(beforeEval.candidateScore.toFixed(2)),
  };
  const preservedLocks = slide.lockedElements?.length ?? 0;

  if (currentQuality.ok) {
    return {
      status: 'unchanged',
      deck,
      attempts: ['current'],
      diff: { before: beforeState, after: beforeState, preservedLocks, scoreDelta: 0, candidatesEvaluated: 0, stopReason: 'already-clean' },
      applied: false,
    };
  }
  const dataIssue = currentQuality.diagnostics.find(({ code }) =>
    code === 'MISSING_DATA' || code === 'INVALID_PIE_VALUE' || code === 'NON_MONOTONIC_FUNNEL');
  if (dataIssue) return { status: 'quality-failed', attempts: ['current'], issue: dataIssue.code };

  const attempts: string[] = [];
  const currentId = slide.template?.id ?? 'standard';
  const currentSignature = slide.template?.id === 'list' ? `list-${slide.template.columns ?? 1}` : currentId;
  const seenStates = new Set<string>([`${currentSignature}:${slide.layout ?? 'default'}`]);
  let candidatesEvaluated = 0;
  const supported = studio.getTemplate(currentId).supportedLayouts ?? ['default'];
  const layoutCandidates = scope === 'template'
    ? []
    : supported.filter((layout) => slide.layout !== layout);

  type EvaluatedOption = {
    label: string;
    template: string;
    layout: string;
    score: number;
    commands: Array<{ operation: 'setSlideLayout'; slideId: string; layout: string } | { operation: 'switchTemplate'; slideId: string; template: TemplateChoice }>;
  };
  let bestOption: EvaluatedOption | undefined;

  for (const layout of layoutCandidates) {
    const stateKey = `${currentSignature}:${layout}`;
    if (seenStates.has(stateKey)) continue;
    seenStates.add(stateKey);
    const label = `${currentId}:${layout}`;
    attempts.push(label);
    candidatesEvaluated += 1;
    const evaluation = studio.evaluateDraftSlide({ ...slide, layout }, locale, deck.theme, context);
    if (evaluation.ok && (!bestOption || evaluation.candidateScore > bestOption.score)) {
      bestOption = {
        label,
        template: currentId,
        layout,
        score: evaluation.candidateScore,
        commands: [{ operation: 'setSlideLayout', slideId, layout }],
      };
    }
  }

  if (scope !== 'layout') {
    for (const { template, layout: preferredLayout } of candidateTemplates(slide)) {
      const targetSupported = studio.getTemplate(template.id).supportedLayouts ?? ['default'];
      const targetLayout = preferredLayout && targetSupported.includes(preferredLayout)
        ? preferredLayout
        : slide.layout && targetSupported.includes(slide.layout)
          ? slide.layout
          : 'default';
      const baseLabel = template.id === 'list' ? `list-${template.columns}` : template.id;
      const stateKey = `${baseLabel}:${targetLayout}`;
      if (seenStates.has(stateKey)) continue;
      seenStates.add(stateKey);
      const label = targetLayout !== 'default' ? `${baseLabel}:${targetLayout}` : baseLabel;
      attempts.push(label);
      candidatesEvaluated += 1;
      const evaluation = studio.evaluateDraftSlide({ ...slide, template, layout: targetLayout }, locale, deck.theme, context);
      if (evaluation.ok && (!bestOption || evaluation.candidateScore > bestOption.score)) {
        const commands: EvaluatedOption['commands'] = [{ operation: 'switchTemplate', slideId, template }];
        if (targetLayout !== (slide.layout ?? 'default')) {
          commands.push({ operation: 'setSlideLayout', slideId, layout: targetLayout });
        }
        bestOption = {
          label,
          template: template.id,
          layout: targetLayout,
          score: evaluation.candidateScore,
          commands,
        };
      }
    }
  }

  if (bestOption) {
    const afterScore = Number(bestOption.score.toFixed(2));
    const diff: RepairDiff = {
      before: beforeState,
      after: {
        template: bestOption.template,
        layout: bestOption.layout,
        score: afterScore,
      },
      preservedLocks,
      scoreDelta: Number((afterScore - beforeState.score).toFixed(2)),
      candidatesEvaluated,
      stopReason: 'converged',
    };
    if (dryRun) {
      return { status: 'repaired', deck, attempts, diff, applied: false };
    }
    const updated = studio.execute({
      operation: 'batch_commands',
      deckId,
      expectedRevision,
      requestId,
      commands: bestOption.commands,
    });
    return { status: 'repaired', deck: updated, attempts, diff, applied: true };
  }

  const issue = currentQuality.diagnostics[0]?.code ?? 'LAYOUT_OVERFLOW';
  return { status: 'quality-failed', attempts, issue };
}
