import type { Deck, Slide } from '@slideforge/contracts';
import { planSlide } from '@slideforge/layout';
import { markBounds, type Scene } from '@slideforge/scene';
import { validateSlideQuality } from './index.js';

export type CritiqueIssue = {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  suggestion?: string;
};

export type DesignCritique = {
  score: number;
  metrics: {
    projectionWords: number;
    textMarks: number;
    shapeMarks: number;
    contrastFailures: number;
    overflowIssues: number;
    whitespaceRatio: number;
  };
  issues: CritiqueIssue[];
  recommendedVariants: Array<'default' | 'split-left' | 'split-right'>;
};

export type DeckPreflightReport = {
  deckId: string;
  revision: number;
  ready: boolean;
  overallScore: number;
  blockingCount: number;
  warningCount: number;
  storyAudit: {
    templateDiversity: number;
    maxConsecutiveSameTemplate: number;
    hasCoverSlide: boolean;
    notesCoverage: number;
    slidesAudited: number;
  };
  slideCritiques: Array<{
    slideId: string;
    title: string;
    templateId: string;
    critique: DesignCritique;
  }>;
  deckFindings: Array<{
    severity: 'error' | 'warning' | 'info';
    code: string;
    message: string;
    slideIds?: string[];
  }>;
};

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

const GENERIC_COPY_RE = /\b(Sample:|Mẫu:|lorem ipsum|placeholder text)\b/iu;

const SPLIT_FRIENDLY_ARCHETYPES = new Set([
  'chart_column', 'chart_bar', 'chart_line', 'chart_area', 'chart_waterfall', 'chart_pie', 'slicechart',
  'big-numbers', 'action-number', 'heatmap', 'radar', 'boxplot', 'histogram', 'world_map', 'xygraph',
  'table-v2', 'gantt_chart', 'flow_chart', 'architecture', 'timeline', 'vennDiagram', 'hub_and_spoke',
  'math', 'code', 'product_laptop', 'image',
]);

export function critiqueSlideDesign(slide: Slide, scene: Scene): DesignCritique {
  const quality = validateSlideQuality(slide, scene);
  const issues: CritiqueIssue[] = [];

  for (const diag of quality.diagnostics) {
    issues.push({
      severity: 'error',
      code: diag.code,
      message: diag.message,
      suggestion: diag.code === 'CONTRAST_FAILURE'
        ? 'Increase text contrast against card or slide surface.'
        : 'Shorten copy or select a less dense layout variant.',
    });
  }

  const itemWords = (slide.items ?? []).reduce((sum, it) => sum + countWords(it.title) + countWords(it.body), 0);
  const projectionWords = countWords(slide.title) + countWords(slide.body) + itemWords;
  const textMarks = scene.marks.filter((m) => m.kind === 'text').length;
  const shapeMarks = scene.marks.filter((m) => m.kind !== 'text').length;

  const canvasArea = scene.width * scene.height;
  let coveredArea = 0;
  for (const m of scene.marks) {
    const b = markBounds(m);
    const area = Math.max(0, Math.min(scene.width, b.x + b.width) - Math.max(0, b.x)) *
      Math.max(0, Math.min(scene.height, b.y + b.height) - Math.max(0, b.y));
    // Clamp individual oversized backing panel contribution so dense inner elements still weigh meaningfully.
    coveredArea += Math.min(area, canvasArea * 0.45);
  }
  const whitespaceRatio = Math.max(0, Math.min(1, Number((1 - Math.min(0.95, coveredArea / canvasArea)).toFixed(2))));

  if (GENERIC_COPY_RE.test(`${slide.title} ${slide.body}`)) {
    issues.push({
      severity: 'warning',
      code: 'GENERIC_PLACEHOLDER_COPY',
      message: 'Slide contains generic template placeholder copy.',
      suggestion: 'Replace sample headline/subtitle with authentic domain copy.',
    });
  }

  if (projectionWords > 90) {
    issues.push({
      severity: 'warning',
      code: 'DENSE_PROJECTION_COPY',
      message: `High projection word count (${projectionWords} words); audiences read < 75 words reliably.`,
      suggestion: 'Move detailed supporting prose into speaker notes and tighten slide text.',
    });
  }

  if (slide.title.trim().length > 110) {
    issues.push({
      severity: 'warning',
      code: 'LONG_HEADLINE',
      message: 'Headline exceeds 110 characters and may wrap heavily on projection screens.',
      suggestion: 'Condense headline to 6-12 high-signal words.',
    });
  }

  if (!slide.title.trim() && !slide.body.trim() && !slide.items?.length && !slide.rows.length && shapeMarks === 0) {
    issues.push({
      severity: 'warning',
      code: 'EMPTY_SLIDE',
      message: 'Slide appears empty.',
      suggestion: 'Add a headline, visual block, or remove unused blank slides before presenting.',
    });
  }

  const contrastFailures = quality.diagnostics.filter((d) => d.code === 'CONTRAST_FAILURE').length;
  const overflowIssues = quality.diagnostics.filter(
    (d) => d.code === 'LAYOUT_OVERFLOW' || d.code === 'SAFE_AREA_VIOLATION' || d.code === 'TEXT_COLLISION',
  ).length;

  let penalty = contrastFailures * 25 + overflowIssues * 25;
  for (const issue of issues) {
    if (issue.severity === 'warning') penalty += 8;
  }
  const plan = planSlide(slide);
  if (!plan.canFit && overflowIssues === 0) penalty += 20;

  const tplId = slide.template?.id ?? 'standard';
  const recommendedVariants: Array<'default' | 'split-left' | 'split-right'> = SPLIT_FRIENDLY_ARCHETYPES.has(tplId)
    ? ['default', 'split-left', 'split-right']
    : ['default'];

  return {
    score: Math.max(0, 100 - penalty),
    metrics: {
      projectionWords,
      textMarks,
      shapeMarks,
      contrastFailures,
      overflowIssues,
      whitespaceRatio,
    },
    issues,
    recommendedVariants,
  };
}

export function auditDeckPreflight(
  deck: Deck,
  compiledSlides: ReadonlyArray<{ slide: Slide; scene: Scene }>,
): DeckPreflightReport {
  const slideCritiques = compiledSlides.map(({ slide, scene }) => ({
    slideId: slide.id,
    title: slide.title,
    templateId: slide.template?.id ?? 'standard',
    critique: critiqueSlideDesign(slide, scene),
  }));

  const deckFindings: DeckPreflightReport['deckFindings'] = [];
  const visible = compiledSlides.map((s) => s.slide);
  const firstTemplate = visible[0]?.template?.id ?? 'standard';
  const hasCoverSlide = firstTemplate === 'title' || firstTemplate === 'cover' || firstTemplate === 'headline2' || firstTemplate === 'section';

  if (visible.length >= 3 && !hasCoverSlide) {
    deckFindings.push({
      severity: 'info',
      code: 'MISSING_COVER_SLIDE',
      message: 'Opening slide uses a body template instead of a cover/title template.',
      slideIds: visible[0] ? [visible[0].id] : [],
    });
  }

  let maxRun = 0;
  let currentRun = 0;
  let prevTpl = '';
  for (const s of visible) {
    const t = s.template?.id ?? 'standard';
    if (t === prevTpl) {
      currentRun += 1;
    } else {
      currentRun = 1;
      prevTpl = t;
    }
    if (currentRun > maxRun) maxRun = currentRun;
  }
  if (maxRun >= 3) {
    deckFindings.push({
      severity: 'warning',
      code: 'CONSECUTIVE_TEMPLATE_REPEAT',
      message: `${maxRun} consecutive slides share the same template layout; vary visual rhythm across slides.`,
    });
  }

  const distinctTemplates = new Set(visible.map((s) => s.template?.id ?? 'standard')).size;
  const templateDiversity = visible.length ? Number((distinctTemplates / visible.length).toFixed(2)) : 0;
  const notesCount = visible.filter((s) => Boolean(s.notes?.trim())).length;
  const notesCoverage = visible.length ? Number((notesCount / visible.length).toFixed(2)) : 0;

  if (visible.length >= 2 && notesCoverage === 0) {
    deckFindings.push({
      severity: 'info',
      code: 'NO_SPEAKER_NOTES',
      message: 'None of the slides contain presenter speaker notes.',
    });
  }

  let blockingCount = 0;
  let warningCount = 0;
  for (const item of slideCritiques) {
    for (const issue of item.critique.issues) {
      if (issue.severity === 'error') blockingCount += 1;
      else if (issue.severity === 'warning') warningCount += 1;
    }
  }
  for (const f of deckFindings) {
    if (f.severity === 'error') blockingCount += 1;
    else if (f.severity === 'warning') warningCount += 1;
  }

  const meanSlideScore = slideCritiques.length
    ? slideCritiques.reduce((s, x) => s + x.critique.score, 0) / slideCritiques.length
    : 100;
  const deckPenalty = deckFindings.reduce((s, f) => s + (f.severity === 'warning' ? 5 : f.severity === 'error' ? 15 : 0), 0);

  return {
    deckId: deck.id,
    revision: deck.revision,
    ready: blockingCount === 0,
    overallScore: Math.max(0, Math.round(meanSlideScore - deckPenalty)),
    blockingCount,
    warningCount,
    storyAudit: {
      templateDiversity,
      maxConsecutiveSameTemplate: maxRun,
      hasCoverSlide,
      notesCoverage,
      slidesAudited: visible.length,
    },
    slideCritiques,
    deckFindings,
  };
}
