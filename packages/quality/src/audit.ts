import type { Deck, LocaleTag, Slide } from '@slideforge/contracts';
import { markBounds, type Scene } from '@slideforge/scene';
import { validateSlideQuality } from './index.js';

export type CritiqueIssue = {
  category: 'structure' | 'communication' | 'design';
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  suggestion?: string;
};

export type DesignCritique = {
  technicalStatus: 'checks-passed' | 'issues-found';
  designReview: 'heuristic-unreviewed';
  metrics: {
    projectionWords: number;
    textMarks: number;
    shapeMarks: number;
    contrastFailures: number;
    overflowIssues: number;
  };
  issues: CritiqueIssue[];
  recommendedVariants: Array<'default' | 'split-left' | 'split-right'>;
};

export type DeckPreflightReport = {
  deckId: string;
  revision: number;
  ready: boolean;
  designReview: DesignCritique['designReview'];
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
  deckFindings: Array<CritiqueIssue & { slideIds?: string[] }>;
};

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

const GENERIC_COPY_RE = /(?:^|\s)(?:Sample:|Mẫu:|lorem ipsum\b|placeholder text\b)/iu;

const SPLIT_FRIENDLY_ARCHETYPES = new Set([
  'chart_column', 'chart_bar', 'chart_line', 'chart_area', 'chart_waterfall', 'chart_pie', 'slicechart',
  'big-numbers', 'action-number', 'heatmap', 'radar', 'boxplot', 'histogram', 'world_map', 'xygraph',
  'table-v2', 'gantt_chart', 'flow_chart', 'architecture', 'timeline', 'vennDiagram', 'hub_and_spoke',
  'math', 'code', 'product_laptop', 'image',
]);

function diagramIssues(slide: Slide): CritiqueIssue[] {
  const graph = slide.visualData?.diagram;
  if (!graph) return [];
  const ids = new Set(graph.nodes.map(({ id }) => id));
  const edges = graph.edges ?? [];
  const validEdges = edges.filter(({ from, to }) => ids.has(from) && ids.has(to));
  const issues: CritiqueIssue[] = [];
  if (validEdges.length !== edges.length) issues.push({
    category: 'communication', severity: 'error', code: 'INVALID_DIAGRAM_EDGE',
    message: 'An edge refers to a missing node.',
    suggestion: 'Reconnect each edge to existing nodes.',
  });
  for (const node of graph.nodes) {
    if (node.role !== 'decision') continue;
    const branches = validEdges.filter(({ from }) => from === node.id);
    if (new Set(branches.map(({ to }) => to)).size < 2 || branches.some(({ label }) => !label?.trim())) {
      issues.push({
        category: 'communication', severity: 'error', code: 'INCOMPLETE_DECISION_BRANCHES',
        message: `Decision “${node.label}” lacks distinct, labeled outgoing branches.`,
        suggestion: 'Connect and label each outcome, or use a process node.',
      });
    }
  }
  return issues;
}

function setIssues(slide: Slide): CritiqueIssue[] {
  if (slide.template?.id !== 'vennDiagram') return [];
  const ids = new Set(slide.items?.map(({ id }) => id));
  const intersections = slide.visualData?.venn?.intersections ?? [];
  if (intersections.every(({ setIds }) => setIds.every((id) => ids.has(id)))) return [];
  return [{
    category: 'communication', severity: 'error', code: 'INVALID_SET_REFERENCE',
    message: 'An intersection refers to a missing set.',
    suggestion: 'Restore the missing set or update the membership for that intersection.',
  }];
}

function bilingualIssues(slide: Slide): CritiqueIssue[] {
  if (slide.template?.id !== 'bilingual') return [];
  const pair = slide.visualData?.bilingual;
  if (pair && pair.primaryLocale !== pair.secondaryLocale &&
      (pair.primaryTitle.trim() || pair.primaryBody.trim()) && (pair.secondaryTitle.trim() || pair.secondaryBody.trim())) return [];
  return [{
    category: 'communication', severity: 'error', code: 'INCOMPLETE_BILINGUAL_COPY',
    message: 'This bilingual layout needs content labeled as English and Vietnamese.',
    suggestion: 'Add authored English and Vietnamese text in Slide content.',
  }];
}

const UNTRANSLATED_VI_BOILERPLATE = [
  'Device Viewport',
  'Session Timer',
  'Static export snapshot',
  'Program Return',
  'Attributed Source',
  'Strengths:',
  'Weaknesses:',
  'Opportunities:',
  'Threats:',
  'Unified Target',
  'Linear regression model',
  'Local Video Poster',
  'Offline web reference card (network disabled)',
  'Classic freeform authoring canvas',
] as const;

export function critiqueSlideDesign(
  slide: Slide,
  scene: Scene,
  contextIssues: readonly CritiqueIssue[] = [],
  locale?: LocaleTag,
): DesignCritique {
  const quality = validateSlideQuality(slide, scene);
  const issues: CritiqueIssue[] = [...contextIssues, ...diagramIssues(slide), ...setIssues(slide), ...bilingualIssues(slide)];

  for (const diag of quality.diagnostics) {
    issues.push({
      category: 'structure',
      severity: 'error',
      code: diag.code,
      message: diag.message,
      suggestion: diag.code === 'CONTRAST_FAILURE'
        ? 'Increase text contrast against card or slide surface.'
        : diag.code === 'TYPOGRAPHY_FLOOR'
          ? 'Increase this text size or move the content into a layout with more room.'
          : 'Reflow the content or split it across slides.',
    });
  }

  const itemWords = (slide.items ?? []).reduce((sum, it) => sum + countWords(it.title) + countWords(it.body), 0);
  const projectionWords = countWords(slide.title) + countWords(slide.body) + itemWords;
  const textMarks = scene.marks.filter((m) => m.kind === 'text').length;
  const shapeMarks = scene.marks.filter((m) => m.kind !== 'text').length;

  const canvasArea = scene.width * scene.height;
  const text = scene.marks.filter((mark) => mark.kind === 'text').filter((mark) => mark.text.trim());
  const headline = text.find((mark) => mark.targetId === 'title');
  const body = text.find((mark) => mark.targetId === 'body');
  if (headline && body && headline.size < body.size * 1.25) issues.push({
    category: 'design', severity: 'warning', code: 'WEAK_HEADLINE_HIERARCHY',
    message: 'The headline and body are close in size.',
    suggestion: 'Give the headline a clearer typographic lead.',
  });
  const markGeometry = scene.marks.map((mark) => ({ mark, bounds: markBounds(mark) }));
  const underusedPanel = markGeometry.some(({ mark, bounds: panel }, index) =>
    mark.kind === 'rect' && mark.fill !== 'none' && panel.width * panel.height > canvasArea * 0.3 &&
    panel.width < scene.width && panel.height < scene.height &&
    !markGeometry.slice(index + 1).some(({ bounds: item }) =>
      item.x >= panel.x && item.y >= panel.y && item.x + item.width <= panel.x + panel.width &&
      item.y + item.height <= panel.y + panel.height));
  if (underusedPanel) issues.push({
    category: 'design', severity: 'warning', code: 'UNDERUSED_PANEL',
    message: 'A large filled panel contains no foreground marks.',
    suggestion: 'Remove the empty panel or choose an open layout.',
  });
  const truncated = text.filter((mark) => mark.truncated);
  if (truncated.length) issues.push({
    category: 'communication', severity: 'error', code: 'TRUNCATED_VISUAL_TEXT',
    message: `Visual text was cut short in ${truncated.length} rendered field(s).`,
    suggestion: 'Reflow the visual or use a layout that fits all labels.',
  });

  if (locale === 'vi-VN') {
    const renderedText = text.map((mark) => mark.text).join('\n');
    const leaked = UNTRANSLATED_VI_BOILERPLATE.filter((phrase) => renderedText.includes(phrase));
    if (leaked.length) issues.push({
      category: 'communication',
      severity: 'error',
      code: 'UNTRANSLATED_VISUAL_BOILERPLATE',
      message: `Vietnamese render contains untranslated English visual copy (${leaked[0]}).`,
      suggestion: 'Localize chart, widget, and diagram labels for vi-VN.',
    });
  }

  if (GENERIC_COPY_RE.test(`${slide.title} ${slide.body}`)) {
    issues.push({
      category: 'communication',
      severity: 'warning',
      code: 'GENERIC_PLACEHOLDER_COPY',
      message: 'Slide contains generic template placeholder copy.',
      suggestion: 'Replace sample headline/subtitle with authentic domain copy.',
    });
  }

  if (projectionWords > 90) {
    issues.push({
      category: 'design',
      severity: 'warning',
      code: 'DENSE_PROJECTION_COPY',
      message: `The headline, body and items total ${projectionWords} words.`,
      suggestion: 'Move detailed supporting prose into speaker notes and tighten slide text.',
    });
  }

  if (slide.title.trim().length > 110) {
    issues.push({
      category: 'design',
      severity: 'warning',
      code: 'LONG_HEADLINE',
      message: 'Headline exceeds 110 characters and may wrap heavily on projection screens.',
      suggestion: 'Condense headline to 6-12 high-signal words.',
    });
  }

  if (!slide.title.trim() && !slide.body.trim() && !slide.items?.length && !slide.rows.length && shapeMarks === 0) {
    issues.push({
      category: 'communication',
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

  const tplId = slide.template?.id ?? 'standard';
  const recommendedVariants: Array<'default' | 'split-left' | 'split-right'> = SPLIT_FRIENDLY_ARCHETYPES.has(tplId)
    ? ['default', 'split-left', 'split-right']
    : ['default'];

  return {
    technicalStatus: issues.some(({ severity }) => severity === 'error') ? 'issues-found' : 'checks-passed',
    designReview: 'heuristic-unreviewed',
    metrics: {
      projectionWords,
      textMarks,
      shapeMarks,
      contrastFailures,
      overflowIssues,
    },
    issues,
    recommendedVariants,
  };
}

export function auditDeckPreflight(
  deck: Deck,
  compiledSlides: ReadonlyArray<{ slide: Slide; scene: Scene; issues?: readonly CritiqueIssue[] }>,
  locale?: LocaleTag,
): DeckPreflightReport {
  const slideCritiques = compiledSlides.map(({ slide, scene, issues }) => ({
    slideId: slide.id,
    title: slide.title,
    templateId: slide.template?.id ?? 'standard',
    critique: critiqueSlideDesign(slide, scene, issues, locale),
  }));

  const deckFindings: DeckPreflightReport['deckFindings'] = [];
  const visible = compiledSlides.map((s) => s.slide);
  if (!visible.length) deckFindings.push({
    category: 'communication', severity: 'error', code: 'NO_VISIBLE_SLIDES',
    message: 'The deck has no visible slides.',
    suggestion: 'Add a slide or unhide a slide.',
  });
  const headlineGroups = new Map<string, string[]>();
  for (const slide of visible) {
    const title = slide.title.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
    if (title) headlineGroups.set(title, [...(headlineGroups.get(title) ?? []), slide.id]);
  }
  for (const ids of headlineGroups.values()) {
    if (ids.length < 3) continue;
    deckFindings.push({
      category: 'communication', severity: 'warning', code: 'REPEATED_HEADLINE',
      message: `${ids.length} slides have the same headline.`,
      suggestion: 'Give each slide a headline that states its own takeaway.',
      slideIds: ids,
    });
  }
  const firstTemplate = visible[0]?.template?.id ?? 'standard';
  const hasCoverSlide = firstTemplate === 'title' || firstTemplate === 'cover' || firstTemplate === 'headline2' || firstTemplate === 'section';

  if (visible.length >= 3 && !hasCoverSlide) {
    deckFindings.push({
      category: 'design',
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
      category: 'design',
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
      category: 'communication',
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

  return {
    deckId: deck.id,
    revision: deck.revision,
    ready: blockingCount === 0,
    designReview: 'heuristic-unreviewed',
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
