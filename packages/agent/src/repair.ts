import { repairSlideRequestSchema } from '@slideforge/contracts';
import type { Deck, Slide, TemplateChoice } from '@slideforge/contracts';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

export { repairSlideRequestSchema };

export type RepairDiff = {
  before: { template: string; layout: string; score: number };
  after: { template: string; layout: string; score: number };
  preservedLocks: number;
};

export type RepairSlideResult =
  | { status: 'repaired' | 'unchanged'; deck: Deck; attempts: string[]; diff?: RepairDiff; applied?: boolean }
  | { status: 'quality-failed'; attempts: string[]; issue: string };

function candidateTemplates(slide: Slide): TemplateChoice[] {
  const count = slide.items?.length ?? 0;
  if (count === 0) return [{ id: 'standard' }];
  if (slide.rows.length > 0 && count <= 3) return [{ id: 'dashboard' }, { id: 'list', columns: 2, marker: 'bullet' }, { id: 'list', columns: 3, marker: 'bullet' }];
  if (count <= 4) return [{ id: 'list', columns: 2, marker: 'bullet' }, { id: 'cards' }, { id: 'list', columns: 3, marker: 'bullet' }];
  return [{ id: 'list', columns: 3, marker: 'bullet' }, { id: 'list', columns: 2, marker: 'bullet' }, { id: 'cards' }];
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
      diff: { before: beforeState, after: beforeState, preservedLocks },
      applied: false,
    };
  }
  const dataIssue = currentQuality.diagnostics.find(({ code }) =>
    code === 'MISSING_DATA' || code === 'INVALID_PIE_VALUE' || code === 'NON_MONOTONIC_FUNNEL');
  if (dataIssue) return { status: 'quality-failed', attempts: ['current'], issue: dataIssue.code };

  const attempts: string[] = [];
  const currentId = slide.template?.id ?? 'standard';
  const supported = studio.getTemplate(currentId).supportedLayouts ?? ['default'];
  const layoutCandidates = scope === 'template'
    ? []
    : ['split-left', 'split-right', 'bento', 'open-metaphor']
      .filter((layout) => supported.includes(layout) && slide.layout !== layout);

  type EvaluatedOption = {
    label: string;
    template: string;
    layout: string;
    score: number;
    commands: Array<{ operation: 'setSlideLayout'; slideId: string; layout: string } | { operation: 'switchTemplate'; slideId: string; template: TemplateChoice }>;
  };
  let bestOption: EvaluatedOption | undefined;

  for (const layout of layoutCandidates) {
    const label = `${currentId}:${layout}`;
    attempts.push(label);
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
    for (const template of candidateTemplates(slide)) {
      const label = template.id === 'list' ? `list-${template.columns}` : template.id;
      attempts.push(label);
      const evaluation = studio.evaluateDraftSlide({ ...slide, template }, locale, deck.theme, context);
      if (evaluation.ok && (!bestOption || evaluation.candidateScore > bestOption.score)) {
        bestOption = {
          label,
          template: template.id,
          layout: slide.layout ?? 'default',
          score: evaluation.candidateScore,
          commands: [{ operation: 'switchTemplate', slideId, template }],
        };
      }
    }
  }

  if (bestOption) {
    const diff: RepairDiff = {
      before: beforeState,
      after: {
        template: bestOption.template,
        layout: bestOption.layout,
        score: Number(bestOption.score.toFixed(2)),
      },
      preservedLocks,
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
