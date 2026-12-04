import type { Deck, LocaleTag, Slide } from '@slideforge/contracts';
import { chartKpiComposition, stackItemRange } from '@slideforge/contracts';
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
  recommendedVariants: Array<'default' | 'split-left' | 'split-right' | 'chart-kpi-lead' | 'chart-kpi-endpoint'>;
};

export type CompositionFingerprint = {
  slideId: string;
  titleZone: 'cover-center' | 'lower-left' | 'top-left' | 'split-left' | 'split-right' | 'none';
  hasHeaderChrome: boolean;
  surfaceMode: 'full-bleed-dark' | 'cover-dark' | 'open-unboxed' | 'boxed-cards' | 'data-plot' | 'mixed';
  visualWeight: 'text-dominant' | 'visual-dominant' | 'chart-dominant' | 'balanced';
  archetype: string;
  cardCount: number;
};

export type RubricScore = {
  total: number;
  method: 'deterministic-and-heuristic';
  humanVisualReviewRequired: true;
  hardFailures: string[];
  dimensions: {
    contentFidelity: number;
    typography: number;
    composition: number;
    hierarchy: number;
    polish: number;
    visualCommunication: number;
    diversity: number;
    brandConsistency: number;
    exportReliability: number;
    accessibility: number;
  };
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
  compositionFingerprints: CompositionFingerprint[];
  rubric: RubricScore;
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
const GENERIC_TOPIC_TITLE_RE = /^(?:overview|introduction|agenda|summary|results|background|conclusion|financials|metrics|roadmap|next\s+steps|update|tổng\s+quan|giới\s+thiệu|kết\s+quả|tóm\s+tắt|nội\s+dung|mục\s+lục|kết\s+luận)$/iu;

function normalizeCopyTokens(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/u)
    .filter((t) => t.length >= 2);
}

function isEchoingCopy(a: string, b: string, minTokens = 4): boolean {
  const ta = normalizeCopyTokens(a);
  const tb = normalizeCopyTokens(b);
  if (ta.length < minTokens || tb.length < minTokens) return false;
  const setA = new Set(ta);
  const setB = new Set(tb);
  let shared = 0;
  for (const tok of setA) if (setB.has(tok)) shared += 1;
  const minSize = Math.min(setA.size, setB.size);
  const maxSize = Math.max(setA.size, setB.size);
  return minSize > 0 && shared / minSize >= 0.85 && shared / maxSize >= 0.65;
}

function redundantCopyIssues(slide: Slide): CritiqueIssue[] {
  const title = slide.title.trim();
  const body = slide.body.trim();
  const subtitle = slide.visualData?.subtitle?.trim() ?? '';
  if (body && subtitle && isEchoingCopy(body, subtitle, 3)) {
    return [{
      category: 'communication',
      severity: 'warning',
      code: 'REDUNDANT_COPY',
      message: 'Body and subtitle duplicate the same message.',
      suggestion: 'Remove the duplicate line or turn the subtitle into a concise section eyebrow.',
    }];
  }
  if (title && body && isEchoingCopy(title, body, 4)) {
    return [{
      category: 'communication',
      severity: 'warning',
      code: 'REDUNDANT_COPY',
      message: 'Slide body repeats the headline instead of adding new insight.',
      suggestion: 'Keep the takeaway in the headline and reserve the body for distinct supporting context.',
    }];
  }
  if (title && subtitle && isEchoingCopy(title, subtitle, 4)) {
    return [{
      category: 'communication',
      severity: 'warning',
      code: 'REDUNDANT_COPY',
      message: 'Slide subtitle repeats the headline.',
      suggestion: 'Use a short signposting kicker or omit the subtitle.',
    }];
  }
  return [];
}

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

function comparisonIssues(slide: Slide): CritiqueIssue[] {
  if (slide.template?.id !== 'stackDiagram') return [];
  const { min } = stackItemRange(slide.layout);
  if (min === 0) return [];
  const items = slide.items ?? [];
  if (items.length >= min && items.every(({ title, body }) => title.trim() || body.trim())) return [];
  return [{
    category: 'communication', severity: 'error', code: 'INCOMPLETE_COMPARISON',
    message: `This layout needs at least ${min} populated items.`,
    suggestion: 'Add the missing options or choose a single-statement layout.',
  }];
}

function timelineIssues(slide: Slide): CritiqueIssue[] {
  const timeline = slide.visualData?.timeline;
  if (!timeline || timeline.mode !== 'proportional') return [];
  const mainSegments = timeline.segments.filter((s) => s.kind !== 'qa' && s.kind !== 'buffer');
  if (mainSegments.some((s) => typeof s.duration !== 'number' || s.duration <= 0)) {
    return [{
      category: 'communication',
      severity: 'warning',
      code: 'TIMELINE_SCALE_MISMATCH',
      message: 'Proportional timeline contains segments without positive numeric durations.',
      suggestion: 'Provide positive durations for every segment or switch mode to "sequence".',
    }];
  }
  if (timeline.totalDuration !== undefined) {
    const mainSum = mainSegments.reduce((sum, s) => sum + (s.duration ?? 0), 0);
    const allSum = timeline.segments.reduce((sum, s) => sum + (s.duration ?? 0), 0);
    if (Math.abs(mainSum - timeline.totalDuration) > 0.01 && Math.abs(allSum - timeline.totalDuration) > 0.01) {
      return [{
        category: 'communication',
        severity: 'warning',
        code: 'TIMELINE_SCALE_MISMATCH',
        message: `Declared timeline total (${timeline.totalDuration}) does not match segment durations (${mainSum} main / ${allSum} all).`,
        suggestion: 'Align segment durations with totalDuration or remove totalDuration override.',
      }];
    }
  }
  return [];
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

export type SceneGeometryMetrics = {
  contentCoverage: number;
  whitespaceRatio: number;
  bottomVoidRatio: number;
  imageAspectMismatches: number;
};

export function measureSceneGeometry(scene: Scene): SceneGeometryMetrics {
  const cols = 48;
  const rows = 27;
  const cellW = scene.width / cols;
  const cellH = scene.height / rows;
  const occupied = new Uint8Array(cols * rows);
  let lowestContentY = 0;
  let imageAspectMismatches = 0;

  for (const mark of scene.marks) {
    const bounds = markBounds(mark);
    if (bounds.width <= 0 || bounds.height <= 0) continue;
    if (mark.kind === 'rect' && (mark.targetId === 'bg' || (bounds.width >= scene.width * 0.96 && bounds.height >= scene.height * 0.96))) {
      continue;
    }
    if (mark.kind === 'rect' && mark.targetId !== 'header' && bounds.height <= 8 && bounds.y < 180) {
      continue;
    }
    const left = Math.max(0, bounds.x);
    const top = Math.max(0, bounds.y);
    const right = Math.min(scene.width, bounds.x + bounds.width);
    const bottom = Math.min(scene.height, bounds.y + bounds.height);
    if (right <= left || bottom <= top) continue;

    if (mark.kind === 'image' && mark.targetId !== 'brand-logo' && mark.fit !== 'cover' && mark.intrinsicWidth && mark.intrinsicHeight) {
      const intrinsicRatio = mark.intrinsicWidth / mark.intrinsicHeight;
      const boxRatio = bounds.width / bounds.height;
      const distortion = Math.max(intrinsicRatio / boxRatio, boxRatio / intrinsicRatio);
      if (distortion > 1.45) {
        imageAspectMismatches += 1;
      }
    }

    const x0 = Math.floor(left / cellW);
    const y0 = Math.floor(top / cellH);
    const xEnd = Math.min(cols, Math.ceil(right / cellW));
    const yEnd = Math.min(rows, Math.ceil(bottom / cellH));
    for (let ry = y0; ry < yEnd; ry++) {
      for (let rx = x0; rx < xEnd; rx++) {
        occupied[ry * cols + rx] = 1;
      }
    }

    if (mark.targetId !== 'footer' && mark.targetId !== 'master:footer') {
      lowestContentY = Math.max(lowestContentY, bottom);
    }
  }

  let count = 0;
  for (let i = 0; i < occupied.length; i++) {
    count += occupied[i]!;
  }
  const contentCoverage = Number((count / occupied.length).toFixed(3));
  const whitespaceRatio = Number((1 - contentCoverage).toFixed(3));
  const bottomVoidRatio = lowestContentY > 0
    ? Number(Math.max(0, Math.min(1, (scene.height - lowestContentY) / scene.height)).toFixed(3))
    : 1;

  return {
    contentCoverage,
    whitespaceRatio,
    bottomVoidRatio,
    imageAspectMismatches,
  };
}

function rectsOverlap(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }, pad = 2): boolean {
  return Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) - pad
    && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y) - pad;
}

function hasBackgroundTextClutter(markGeometry: ReadonlyArray<{ mark: Scene['marks'][number]; bounds: ReturnType<typeof markBounds> }>): boolean {
  for (let ti = 0; ti < markGeometry.length; ti += 1) {
    const { mark: textMark, bounds: tb } = markGeometry[ti]!;
    if (textMark.kind !== 'text' || !textMark.text.trim()) continue;
    if (textMark.targetId !== 'title' && textMark.targetId !== 'body') continue;

    let clutterShapes = 0;
    for (let bi = 0; bi < ti; bi += 1) {
      const { mark: bgMark, bounds: bb } = markGeometry[bi]!;
      if (bgMark.targetId === 'bg' || bgMark.targetId?.startsWith('master:') || bgMark.targetId === textMark.targetId) continue;
      if (!rectsOverlap(tb, bb, 0)) continue;

      if (bgMark.kind === 'line' || bgMark.kind === 'path' || bgMark.kind === 'polygon'
        || (bgMark.kind === 'rect' && bgMark.fill === 'none' && Boolean(bgMark.stroke))) {
        clutterShapes += 1;
        if (clutterShapes >= 2) return true;
        continue;
      }

      if (bgMark.kind === 'image' && bgMark.targetId !== 'brand:logo' && bb.width >= 240 && bb.height >= 120) {
        const hasScrimBetween = markGeometry.slice(bi + 1, ti).some(({ mark: shield, bounds: sb }) =>
          shield.kind === 'rect'
          && (shield.fill !== 'none' || Boolean(shield.gradient))
          && sb.x <= tb.x + 8
          && sb.y <= tb.y + 8
          && sb.x + sb.width >= tb.x + tb.width - 8
          && sb.y + sb.height >= tb.y + tb.height - 8);
        if (!hasScrimBetween) return true;
      }
    }
  }
  return false;
}

export function critiqueSlideDesign(
  slide: Slide,
  scene: Scene,
  contextIssues: readonly CritiqueIssue[] = [],
  locale?: LocaleTag,
): DesignCritique {
  const quality = validateSlideQuality(slide, scene);
  const issues: CritiqueIssue[] = [
    ...contextIssues,
    ...diagramIssues(slide),
    ...setIssues(slide),
    ...bilingualIssues(slide),
    ...comparisonIssues(slide),
    ...redundantCopyIssues(slide),
    ...timelineIssues(slide),
  ];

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
  const underusedPanel = markGeometry.some(({ mark, bounds: panel }, index) => {
    if (mark.kind !== 'rect' || mark.fill === 'none' || panel.width >= scene.width || panel.height >= scene.height) return false;
    const panelArea = panel.width * panel.height;
    const contained = markGeometry.slice(index + 1).filter(({ mark: m, bounds: item }) =>
      m !== mark &&
      item.x >= panel.x - 2 && item.y >= panel.y - 2 &&
      item.x + item.width <= panel.x + panel.width + 2 &&
      item.y + item.height <= panel.y + panel.height + 2);
    if (panelArea > canvasArea * 0.3 && contained.length === 0) return true;
    if (!mark.stroke || panel.width < 360 || panel.height < 260 || panelArea <= canvasArea * 0.14) return false;
    if (mark.targetId && !mark.targetId.startsWith('item:') && !mark.targetId.startsWith('shape:') && mark.targetId !== 'diagram') return false;
    const foreground = contained.filter(({ mark: m }) => m.kind === 'text' || m.kind === 'path' || m.kind === 'ellipse' || m.kind === 'polygon' || m.kind === 'image');
    if (foreground.length === 0) return true;
    const maxY = Math.max(...foreground.map(({ bounds }) => bounds.y + bounds.height));
    const bottomVoidRatio = (panel.y + panel.height - maxY) / panel.height;
    const coveredArea = foreground.reduce((sum, { bounds }) => sum + bounds.width * bounds.height, 0);
    return bottomVoidRatio > 0.62 && coveredArea / panelArea < 0.08;
  });
  if (underusedPanel) issues.push({
    category: 'design', severity: 'warning', code: 'UNDERUSED_PANEL',
    message: 'A large filled panel contains no foreground marks or leaves excessive dead space.',
    suggestion: 'Remove the empty panel, tighten container height, or choose an open layout.',
  });
  if (hasBackgroundTextClutter(markGeometry)) {
    issues.push({
      category: 'design', severity: 'warning', code: 'BACKGROUND_TEXT_CLUTTER',
      message: 'Decorative shapes or an unbacked image intersect headline or body text.',
      suggestion: 'Move decorative geometry clear of the text safe zone or place a solid/scrim surface behind the copy.',
    });
  }
  if (text.some((mark) => (mark.letterSpacing ?? 0) > 0.25)) {
    issues.push({
      category: 'design', severity: 'warning', code: 'EXCESSIVE_LETTER_SPACING',
      message: 'Stretched letter spacing above 0.25em degrades projection legibility.',
      suggestion: 'Keep tracking subtle (<=0.12em for short eyebrows, 0 for body copy).',
    });
  }
  if (
    slide.template?.id === 'stackDiagram' &&
    (slide.items?.length ?? 0) === 2 &&
    (slide.layout ?? 'default') === 'default' &&
    `${slide.title} ${slide.body} ${slide.visualData?.subtitle ?? ''}`.includes('?')
  ) {
    issues.push({
      category: 'design', severity: 'info', code: 'BIASED_COMPARISON_ACCENT',
      message: 'Default stackDiagram highlights the second option on a question slide.',
      suggestion: 'Use layout "compare-neutral" so both options appear with equal weight.',
    });
  }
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
      severity: 'error',
      code: 'EMPTY_SLIDE',
      message: 'Slide appears empty.',
      suggestion: 'Add a headline, visual block, or remove unused blank slides before presenting.',
    });
  }

  const geometry = measureSceneGeometry(scene);
  const tplId = slide.template?.id ?? 'standard';
  const exemptSparseSlide = tplId === 'title' || tplId === 'cover' || tplId === 'section' || tplId === 'headline2'
    || tplId === 'user_testimonial' || slide.layout === 'photo-full-bleed' || slide.layout === 'manifesto';
  const isCoverSlide = tplId === 'title' || tplId === 'cover' || slide.layout === 'cover';
  if ((!exemptSparseSlide && geometry.bottomVoidRatio > 0.45 && geometry.contentCoverage < 0.28)
    || (!isCoverSlide && tplId !== 'section' && slide.layout !== 'manifesto' && geometry.contentCoverage < 0.07)) {
    issues.push({
      category: 'design',
      severity: 'warning',
      code: 'BOTTOM_VOID_IMBALANCE',
      message: `Content leaves ${Math.round(geometry.bottomVoidRatio * 100)}% unused bottom canvas (${Math.round(geometry.contentCoverage * 100)}% coverage).`,
      suggestion: 'Scale visuals vertically, add an interpretive callout/visual split, or choose a balanced bento/split composition.',
    });
  }
  const nonBgVisualShapes = scene.marks.filter((m) =>
    (m.kind === 'rect' || m.kind === 'ellipse' || m.kind === 'polygon' || m.kind === 'path')
    && m.targetId !== 'bg'
    && !m.targetId?.startsWith('master:')
    && m.allowOverlapGroup !== 'icon'
    && m.allowOverlapGroup !== 'step-badge',
  ).length;
  if (!isCoverSlide && tplId !== 'section' && nonBgVisualShapes >= 3 && projectionWords <= 6) {
    issues.push({
      category: 'communication',
      severity: 'warning',
      code: 'UNLABELLED_VISUAL_SHAPES',
      message: `Slide contains ${nonBgVisualShapes} visual shapes/paths with only ${projectionWords} words of projection copy.`,
      suggestion: 'Add concise labels to visual shapes and state a clear takeaway headline.',
    });
  }
  if (geometry.imageAspectMismatches > 0) {
    issues.push({
      category: 'design',
      severity: 'warning',
      code: 'IMAGE_ASPECT_MISMATCH',
      message: `${geometry.imageAspectMismatches} image frame(s) distort the asset aspect ratio beyond 1.45x.`,
      suggestion: 'Set fit="cover" with balanced framing or match the image frame aspect ratio to the source asset.',
    });
  }
  const exemptDenseSlide = exemptSparseSlide || tplId === 'image' || tplId === 'table-v2';
  if (!exemptDenseSlide && geometry.contentCoverage > 0.84 && projectionWords > 45) {
    issues.push({
      category: 'design',
      severity: 'warning',
      code: 'OVERCROWDED_CANVAS',
      message: `Content occupies ${Math.round(geometry.contentCoverage * 100)}% of the canvas, leaving insufficient projection whitespace.`,
      suggestion: 'Trim copy or split into two slides to preserve at least 20% breathing room.',
    });
  }
  const exemptTopicTitle = exemptSparseSlide || tplId === 'citation-list' || tplId === 'agenda';
  if (!exemptTopicTitle && GENERIC_TOPIC_TITLE_RE.test(slide.title.trim())) {
    issues.push({
      category: 'communication',
      severity: 'info',
      code: 'GENERIC_TOPIC_TITLE',
      message: `Headline "${slide.title.trim()}" is a generic topic label rather than a takeaway.`,
      suggestion: 'Rewrite as a McKinsey-style Action Title stating the slide’s single conclusion.',
    });
  }

  const contrastFailures = quality.diagnostics.filter((d) => d.code === 'CONTRAST_FAILURE').length;
  const overflowIssues = quality.diagnostics.filter(
    (d) => d.code === 'LAYOUT_OVERFLOW' || d.code === 'SAFE_AREA_VIOLATION' || d.code === 'TEXT_COLLISION',
  ).length;
  const recommendedVariants: DesignCritique['recommendedVariants'] = SPLIT_FRIENDLY_ARCHETYPES.has(tplId)
    ? ['default', 'split-left', 'split-right']
    : ['default'];
  const kpiLayouts = ['chart-kpi-lead', 'chart-kpi-endpoint'] as const;
  for (const layout of kpiLayouts) {
    if (chartKpiComposition({ ...slide, layout })) recommendedVariants.push(layout);
    else if (slide.layout === layout) {
      issues.push({
        category: 'design', severity: 'warning', code: 'CHART_KPI_LAYOUT_INACTIVE',
        message: 'The selected chart composition could not resolve its linked statistic and used the default chart layout.',
        suggestion: layout === 'chart-kpi-endpoint'
          ? 'Link one statistic to a named series and its final category using value mode.'
          : 'Link one statistic to a named series with a resolvable value.',
      });
    }
  }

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

export function buildFingerprint(slide: Slide, scene: Scene): CompositionFingerprint {
  const tplId: string = slide.template?.id ?? 'standard';
  const layout = slide.layout ?? 'default';
  const isCover = tplId === 'title' || tplId === 'cover' || tplId === 'section' || tplId === 'conclusion' || layout === 'cover' || layout === 'center';
  const titleZone: CompositionFingerprint['titleZone'] = !slide.title.trim()
    ? 'none'
    : layout === 'photo-full-bleed'
      ? 'lower-left'
      : isCover
        ? 'cover-center'
        : layout === 'split-left' || layout === 'photo-split-left'
          ? 'split-left'
          : layout === 'split-right' || layout === 'photo-split-right'
            ? 'split-right'
            : 'top-left';

  const hasHeaderChrome = scene.marks.some((m) => m.targetId === 'master:header' || (m.kind === 'line' && m.y1 < 180));
  const cardCount = scene.marks.filter((m) =>
    m.kind === 'rect'
    && m.fill !== 'none'
    && m.targetId !== 'bg'
    && m.targetId !== 'chart'
    && m.width >= 180
    && m.height >= 120
    && m.width < scene.width * 0.92,
  ).length;
  const hasImage = scene.marks.some((m) => m.kind === 'image' && m.targetId !== 'brand:logo');
  const hasChart = scene.marks.some((m) => m.targetId === 'chart');

  const surfaceMode: CompositionFingerprint['surfaceMode'] = layout === 'photo-full-bleed'
    ? 'full-bleed-dark'
    : isCover || tplId === 'headline2'
      ? (layout === 'manifesto' ? 'open-unboxed' : 'cover-dark')
      : layout === 'open-metaphor'
        ? 'open-unboxed'
        : hasChart || tplId === 'tbl' || tplId === 'table' || tplId.startsWith('chart_')
          ? 'data-plot'
          : cardCount >= 2
            ? 'boxed-cards'
            : cardCount === 0
              ? 'open-unboxed'
              : 'mixed';

  const hasDiagram = Boolean(slide.visualData?.diagram?.nodes?.length)
    || scene.marks.some((m) => (m.targetId === 'diagram' || m.targetId === 'artwork') && m.kind !== 'rect');
  const visualWeight: CompositionFingerprint['visualWeight'] = hasChart
    ? 'chart-dominant'
    : hasImage || hasDiagram || layout === 'visual-before-after' || layout === 'open-metaphor'
      ? 'visual-dominant'
      : cardCount >= 2 || Boolean(slide.items?.length)
        ? 'balanced'
        : 'text-dominant';

  const archetype = layout !== 'default' && layout !== 'light'
    ? layout
    : tplId;

  return {
    slideId: slide.id,
    titleZone,
    hasHeaderChrome,
    surfaceMode,
    visualWeight,
    archetype,
    cardCount,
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
  const compositionFingerprints = compiledSlides.map(({ slide, scene }) => buildFingerprint(slide, scene));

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
  const hasCoverSlide = firstTemplate === 'title' || firstTemplate === 'cover' || firstTemplate === 'headline2' || firstTemplate === 'section' || visible[0]?.layout === 'photo-full-bleed';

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

  // Structural composition diversity & anti-slop checks
  const bodyFingerprints = compositionFingerprints.slice(hasCoverSlide ? 1 : 0);
  let maxCompRun = 0;
  let compRun = 0;
  let prevCompKey = '';
  let longestRunStart = 0;
  let longestRunKey = '';
  for (const [index, fp] of bodyFingerprints.entries()) {
    const key = `${fp.titleZone}:${fp.surfaceMode}:${fp.archetype}`;
    if (key === prevCompKey) {
      compRun += 1;
    } else {
      compRun = 1;
      prevCompKey = key;
    }
    if (compRun > maxCompRun) {
      maxCompRun = compRun;
      longestRunStart = index - compRun + 1;
      longestRunKey = key;
    }
  }
  if (visible.length >= 4 && maxCompRun >= 3) {
    deckFindings.push({
      category: 'design',
      severity: 'warning',
      code: 'MONOTONOUS_COMPOSITION_FINGERPRINT',
      message: `${maxCompRun} consecutive body slides share the same composition fingerprint (${longestRunKey}).`,
      suggestion: 'Vary title placement, card vs. unboxed metaphor geometry, or split/data compositions.',
      slideIds: bodyFingerprints.slice(longestRunStart, longestRunStart + maxCompRun).map(({ slideId }) => slideId),
    });
  }

  const boxedBodyCount = bodyFingerprints.filter((fp) => fp.cardCount >= 2 && fp.surfaceMode === 'boxed-cards').length;
  if (visible.length >= 4 && bodyFingerprints.length >= 3 && boxedBodyCount / bodyFingerprints.length >= 0.75) {
    deckFindings.push({
      category: 'design',
      severity: 'warning',
      code: 'CARD_MONOCULTURE',
      message: `${boxedBodyCount} of ${bodyFingerprints.length} body slides rely on multi-card grids; introduce open metaphors, data plots, splits, or priority focus.`,
      suggestion: 'Replace repetitive card grids with open-metaphor, priority-focus, bento, photo-split, or data chart layouts.',
    });
  }

  const subtitleTopLeft = visible.filter((s, idx) => Boolean(s.visualData?.subtitle?.trim()) && compositionFingerprints[idx]?.titleZone === 'top-left').length;
  if (visible.length >= 4 && subtitleTopLeft / visible.length >= 0.75) {
    deckFindings.push({
      category: 'design',
      severity: 'info',
      code: 'REPETITIVE_SUBTITLE_STACK',
      message: `${subtitleTopLeft} of ${visible.length} slides use a top-left headline and subtitle.`,
      suggestion: 'Omit redundant subtitles on self-explanatory slides or vary visual openings.',
    });
  }

  const placeholderSlideIds = visible.filter((s) => (s.template?.id ?? 'standard') === 'slidePlaceholder').map((s) => s.id);
  if (placeholderSlideIds.length > 0) {
    deckFindings.push({
      category: 'communication',
      severity: 'warning',
      code: 'UNRESOLVED_PLACEHOLDER_SLIDE',
      message: `${placeholderSlideIds.length} slide(s) still use draft template slidePlaceholder.`,
      suggestion: 'Replace every slidePlaceholder with its final semantic template via switch_template or move unused drafts to trash.',
      slideIds: placeholderSlideIds,
    });
  }

  if (visible.length >= 6) {
    const bodySlides = visible.slice(hasCoverSlide ? 1 : 0);
    const variantSlides = new Map<string, string[]>();
    for (const s of bodySlides) {
      const key = `${s.template?.id ?? 'standard'}:${s.layout ?? 'default'}`;
      variantSlides.set(key, [...(variantSlides.get(key) ?? []), s.id]);
    }
    const threshold = visible.length / 3;
    const dominantEntry = [...variantSlides.entries()]
      .filter(([, ids]) => ids.length > threshold && ids.length >= 3)
      .sort((a, b) => b[1].length - a[1].length)[0];
    if (dominantEntry) {
      const [variantKey, slideIds] = dominantEntry;
      deckFindings.push({
        category: 'design',
        severity: 'warning',
        code: 'DOMINANT_TEMPLATE_OVERUSE',
        message: `${slideIds.length} of ${visible.length} slides use identical ${variantKey}, exceeding the ~1/3 rhythm share cap.`,
        suggestion: 'Vary layout modes (split-left, bento, open-metaphor, priority-focus) or switch template families.',
        slideIds,
      });
    }
  }

  const logoHashes = new Set(
    [deck.theme?.brand?.primaryLogoSha256, deck.theme?.brand?.darkLogoSha256].filter((h): h is string => Boolean(h)),
  );
  const imageSlides = new Map<string, string[]>();
  for (const s of visible) {
    const hashes = new Set<string>();
    if (s.visualData?.mediaMeta?.assetSha256) hashes.add(s.visualData.mediaMeta.assetSha256);
    for (const it of s.items ?? []) {
      if (it.imageAssetSha256) hashes.add(it.imageAssetSha256);
    }
    for (const h of s.reference?.images ?? []) {
      if (h) hashes.add(h);
    }
    for (const h of hashes) {
      if (logoHashes.has(h)) continue;
      imageSlides.set(h, [...(imageSlides.get(h) ?? []), s.id]);
    }
  }
  const duplicateImageSlides = [...new Set([...imageSlides.values()].filter((ids) => ids.length >= 2).flat())];
  if (duplicateImageSlides.length > 0) {
    deckFindings.push({
      category: 'design',
      severity: 'warning',
      code: 'DUPLICATE_NON_LOGO_IMAGE',
      message: 'The same non-logo photograph/asset appears on multiple slides in this deck.',
      suggestion: 'Keep shared logos in theme.brand and assign distinct verified assetSha256 media per slide.',
      slideIds: duplicateImageSlides,
    });
  }

  const distinctTemplates = new Set(visible.map((s) => s.template?.id ?? 'standard')).size;
  const distinctArchetypes = new Set(compositionFingerprints.map((fp) => `${fp.surfaceMode}:${fp.archetype}`)).size;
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

  // Calibrated 10-dimension 100-point rubric
  const allIssues = [...slideCritiques.flatMap((s) => s.critique.issues), ...deckFindings];
  const countCode = (code: string) => allIssues.filter((i) => i.code === code).length;
  const totalContrastFailures = slideCritiques.reduce((sum, s) => sum + s.critique.metrics.contrastFailures, 0);
  const totalOverflows = slideCritiques.reduce((sum, s) => sum + s.critique.metrics.overflowIssues, 0);
  const clamp10 = (v: number) => Math.max(0, Math.min(10, Math.round(v)));

  const emptyCount = countCode('EMPTY_SLIDE');
  const clutterCount = countCode('BACKGROUND_TEXT_CLUTTER');
  const contentFidelity = visible.length
    ? clamp10(10 - countCode('GENERIC_PLACEHOLDER_COPY') * 2 - countCode('UNRESOLVED_PLACEHOLDER_SLIDE') * 2 - countCode('TRUNCATED_VISUAL_TEXT') * 3 - countCode('DENSE_PROJECTION_COPY') * 1.5 - countCode('REDUNDANT_COPY') * 1.5 - countCode('GENERIC_TOPIC_TITLE') * 1 - emptyCount * 6 - (visible.length >= 2 && notesCoverage === 0 ? 1 : 0))
    : 0;
  const typography = visible.length
    ? clamp10(10 - countCode('TYPOGRAPHY_FLOOR') * 2 - countCode('LONG_HEADLINE') - countCode('EXCESSIVE_LETTER_SPACING') * 1.5 - totalOverflows * 2 - countCode('TRUNCATED_VISUAL_TEXT') * 2 - emptyCount * 5)
    : 0;
  const composition = visible.length
    ? clamp10(10 - totalOverflows * 2.5 - countCode('TEXT_COLLISION') * 2 - countCode('SAFE_AREA_VIOLATION') * 2 - countCode('UNDERUSED_PANEL') * 1 - countCode('BOTTOM_VOID_IMBALANCE') * 1.5 - countCode('CARD_MONOCULTURE') * 2 - clutterCount * 1.5 - emptyCount * 6)
    : 0;
  const hierarchy = visible.length
    ? clamp10(10 - (visible.length >= 3 && !hasCoverSlide ? 1.5 : 0) - countCode('DENSE_PROJECTION_COPY') * 1.5 - countCode('REPEATED_HEADLINE') * 2 - countCode('WEAK_HEADLINE_HIERARCHY') * 1.5 - countCode('GENERIC_TOPIC_TITLE') * 1 - clutterCount * 1.5 - emptyCount * 6)
    : 0;
  const polish = visible.length
    ? clamp10(10 - totalOverflows * 2 - countCode('REPETITIVE_SUBTITLE_STACK') * 1 - countCode('EXCESSIVE_LETTER_SPACING') * 1 - countCode('BIASED_COMPARISON_ACCENT') * 1.5 - countCode('DUPLICATE_NON_LOGO_IMAGE') * 1 - countCode('UNTRANSLATED_VISUAL_BOILERPLATE') * 3 - clutterCount * 1.5 - emptyCount * 6)
    : 0;
  const visualSlides = compositionFingerprints.filter((fp) => fp.visualWeight !== 'text-dominant').length;
  const visualCommunication = visible.length
    ? clamp10(4 + (visualSlides / visible.length) * 6 - countCode('UNDERUSED_PANEL') * 1 - countCode('BOTTOM_VOID_IMBALANCE') * 1.5 - countCode('UNLABELLED_VISUAL_SHAPES') * 1 - emptyCount * 4)
    : 0;
  const archetypeRatio = visible.length ? Math.min(1, distinctArchetypes / Math.min(visible.length, 6)) : 0;
  const diversity = visible.length
    ? clamp10(3 + archetypeRatio * 7 - countCode('MONOTONOUS_COMPOSITION_FINGERPRINT') * 2.5 - countCode('CONSECUTIVE_TEMPLATE_REPEAT') * 2 - countCode('DOMINANT_TEMPLATE_OVERUSE') * 1.5 - countCode('DUPLICATE_NON_LOGO_IMAGE') * 1.5 - emptyCount * 6)
    : 0;
  const hasMasterOrBrand = Boolean(deck.theme?.brand?.organization || deck.theme?.brand?.primaryLogoSha256 || deck.theme?.master?.footer);
  const brandConsistency = visible.length
    ? clamp10((hasMasterOrBrand ? 10 : 8) - (totalContrastFailures > 0 ? 2 : 0) - countCode('TEXT_COLLISION') * 1 - emptyCount * 4)
    : 0;
  const missingImages = visible.filter((s) => (s.template?.id === 'image' || s.layout === 'photo-full-bleed') && !s.visualData?.mediaMeta?.assetSha256 && !s.reference?.images?.length && !s.items?.some((it) => Boolean(it.imageAssetSha256))).length;
  const exportReliability = visible.length
    ? clamp10(10 - countCode('TRUNCATED_VISUAL_TEXT') * 2 - missingImages * 1.5 - emptyCount * 4)
    : 0;
  const accessibility = visible.length
    ? clamp10(10 - totalContrastFailures * 3 - countCode('TYPOGRAPHY_FLOOR') * 2 - clutterCount * 1.5 - emptyCount * 6)
    : 0;

  const dimensions = {
    contentFidelity,
    typography,
    composition,
    hierarchy,
    polish,
    visualCommunication,
    diversity,
    brandConsistency,
    exportReliability,
    accessibility,
  };
  const rawTotal = Object.values(dimensions).reduce((a, b) => a + b, 0);
  const hardFailures = [...new Set(allIssues.filter(({ severity }) => severity === 'error').map(({ code }) => code))];
  const total = hardFailures.includes('EMPTY_SLIDE') || hardFailures.includes('NO_VISIBLE_SLIDES')
    ? Math.min(rawTotal, 40)
    : rawTotal;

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
    compositionFingerprints,
    rubric: {
      total,
      method: 'deterministic-and-heuristic',
      humanVisualReviewRequired: true,
      hardFailures,
      dimensions,
    },
    slideCritiques,
    deckFindings,
  };
}
