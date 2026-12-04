import { createHash } from 'node:crypto';
import { generationRequestSchema } from '@slideforge/contracts';
import type { ArtDirection, Deck, ExportTarget, GenerationRequest, GenerationResult, GenerationTrace, LocaleTag, PresentationGenre, PresentationMode, Slide, TemplateChoice, Transition, VisualData } from '@slideforge/contracts';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';
import { analyzeBrief, briefToGenerationRequest, generateFromBrief as runBriefPipeline } from './thinking.js';

export { repairSlideOffline, repairSlideRequestSchema } from './repair.js';
export type { RepairSlideResult } from './repair.js';
export { analyzeBrief, briefToGenerationRequest };
export type { DeckThinkingPlan, DeckType, NarrativeArcCandidate, SlideThinkingSpec } from './thinking.js';

export function generateFromBrief(studio: Studio, input: unknown, options?: { signal?: { cancelled: boolean } }) {
  return runBriefPipeline(studio, input, (s, req) => generateOffline(s, req, options));
}

type Outline = GenerationRequest['slides'][number];

const stable = (seed: string, label: string) => {
  const bytes = createHash('sha256').update(seed + ':' + label).digest('hex');
  return [bytes.slice(0, 8), bytes.slice(8, 12), '5' + bytes.slice(13, 16), '8' + bytes.slice(17, 20), bytes.slice(20, 32)].join('-');
};
const list = (columns: number): TemplateChoice => ({ id: 'list', columns, marker: 'bullet' });
type Candidate = { template: TemplateChoice; layout?: string };

const DURATION_SUFFIX_RE = /\(\s*(\d+(?:\.\d+)?)\s*(p|phút|m|min|mins|h|giờ)\s*\)\s*$/iu;
const ARROW_SPLIT_RE = /\s+(?:->|→)\s+/u;
const STEP_PREFIX_RE = /^\d+[.)]\s+/u;

function cleanStepTitle(title: string): string {
  const stripped = title.replace(STEP_PREFIX_RE, '').trim();
  return stripped || title;
}

function deriveVisualData(section: Outline, locale: LocaleTag): VisualData | undefined {
  const base: VisualData = section.visualData ? structuredClone(section.visualData) : {};
  const vi = locale === 'vi-VN';

  const allHaveDurations = section.items.length >= 2 && section.items.every((it) => DURATION_SUFFIX_RE.test(it.title));
  if (!base.timeline && (section.intent === 'timeline' || (section.intent === 'auto' && allHaveDurations)) && section.items.length >= 2) {
    const parsed = section.items.map((it, idx) => {
      const match = it.title.match(DURATION_SUFFIX_RE);
      const duration = match ? Number(match[1]) : undefined;
      const label = match ? (it.title.slice(0, match.index).trim() || it.title) : it.title;
      const isQa = /\b(?:q&a|hỏi\s*đáp)\b/iu.test(it.title);
      return {
        id: `seg-${idx + 1}`,
        label,
        ...(it.body.trim() ? { detail: it.body.trim() } : {}),
        ...(duration && duration > 0 ? { duration } : {}),
        kind: isQa ? ('qa' as const) : ('main' as const),
        unit: match?.[2],
      };
    });
    const proportional = parsed.every((s) => typeof s.duration === 'number' && s.duration > 0);
    const rawUnit = parsed.find((s) => s.unit)?.unit;
    const unit = rawUnit && /^p$/iu.test(rawUnit) ? 'phút' : rawUnit && /^m$/iu.test(rawUnit) ? 'min' : (rawUnit ?? (vi ? 'phút' : 'min'));
    base.timeline = {
      mode: proportional ? 'proportional' : 'sequence',
      unit,
      segments: parsed.map((seg) => ({
        id: seg.id,
        label: seg.label,
        ...(seg.detail ? { detail: seg.detail } : {}),
        ...(seg.duration ? { duration: seg.duration } : {}),
        kind: seg.kind,
      })),
    };
  }

  const allHaveArrow = section.items.length >= 2 && section.items.every((it) => ARROW_SPLIT_RE.test(it.body));
  if (!base.table && (section.intent === 'table' || (section.intent === 'auto' && allHaveArrow)) && section.items.length >= 2) {
    if (allHaveArrow) {
      base.table = {
        headers: vi ? ['Hạng mục', 'Tình huống', 'Phương án'] : ['Item', 'Condition', 'Action'],
        rows: section.items.map((it) => {
          const idx = it.body.search(ARROW_SPLIT_RE);
          const match = it.body.match(ARROW_SPLIT_RE);
          const left = idx >= 0 ? it.body.slice(0, idx).trim() : it.body;
          const right = idx >= 0 && match ? it.body.slice(idx + match[0].length).trim() : '';
          return [it.title, left, right];
        }),
      };
    } else {
      base.table = {
        headers: vi ? ['Hạng mục', 'Chi tiết'] : ['Item', 'Detail'],
        rows: section.items.map((it) => [it.title, it.body]),
      };
    }
  }

  if (!base.diagram && section.intent === 'flowchart' && section.items.length >= 2) {
    base.diagram = {
      nodes: section.items.map((it, idx) => ({
        id: `n${idx + 1}`,
        label: cleanStepTitle(it.title),
        ...(it.body.trim() ? { sublabel: it.body.trim() } : {}),
        ...(section.items.length <= 5 ? { variant: 'icon-above' as const } : {}),
        role: idx === 0 ? 'start' : idx === section.items.length - 1 ? 'end' : 'step',
      })),
      edges: section.items.slice(1).map((_, idx) => ({ from: `n${idx + 1}`, to: `n${idx + 2}` })),
    };
  }

  return Object.keys(base).length > 0 ? base : undefined;
}

function candidateKey({ template, layout }: Candidate): string {
  const base = template.id === 'list' ? `${template.id}-${template.columns}` : template.id;
  return layout && layout !== 'default' ? `${base}:${layout}` : base;
}

type RecentStep = { key: string; visualWeight: string };

function avoidRecent(candidates: Candidate[], recent: readonly RecentStep[]): Candidate[] {
  const prev = recent.at(-1)?.key;
  if (!prev) return candidates;
  const fresh = candidates.filter((c) => candidateKey(c) !== prev && c.template.id !== prev.split(':')[0]);
  const stale = candidates.filter((c) => !fresh.includes(c));
  return [...fresh, ...stale];
}

const THEME_GENRE_MAP: Record<string, PresentationGenre> = {
  'academic-professional': 'executive-finance',
  'scientific-research': 'scientific-academic',
  'editorial-premium': 'editorial-story',
  'modern-technology': 'technical-architecture',
  'dark-professional': 'keynote-launch',
  'minimal-swiss': 'classroom-workshop',
};

export function planArtDirection(
  outline: GenerationRequest,
  studio: Studio,
): { artDirection: ArtDirection; defaultThemeId: string; defaultThemeName: string } {
  if (outline.artDirection) {
    const resolved = studio.resolveArtDirection(outline.artDirection.genre);
    return { artDirection: outline.artDirection, defaultThemeId: resolved.themeId, defaultThemeName: resolved.themeName };
  }
  const themeGenre = outline.theme?.id ? THEME_GENRE_MAP[outline.theme.id] : undefined;
  let genre: PresentationGenre | undefined = themeGenre;
  if (!genre) {
    const corpusText = `${outline.title} ${outline.subtitle} ${outline.slides.map((s) => `${s.title} ${s.body}`).join(' ')}`.toLowerCase();
    const intents = new Set(outline.slides.map((s) => s.intent));
    if (intents.has('waterfall') || /\b(revenue|profit|grant|budget|fiscal|operating|quarter|roi|margin|finance)\b/u.test(corpusText)) {
      genre = 'executive-finance';
    } else if (intents.has('flowchart') || intents.has('gantt') || /\b(architecture|pipeline|latency|schema|contract|protocol|api|mcp|deploy|code)\b/u.test(corpusText)) {
      genre = 'technical-architecture';
    } else if (/\b(keynote|launch|vision|hội trường|ra mắt|trình chiếu)\b/u.test(corpusText)) {
      genre = 'keynote-launch';
    } else if (/\b(editorial|story|essay|narrative|câu chuyện|tạp chí)\b/u.test(corpusText)) {
      genre = 'editorial-story';
    } else if (/\b(workshop|lesson|classroom|student|homework|bài học|lớp học)\b/u.test(corpusText)) {
      genre = 'classroom-workshop';
    } else {
      genre = 'scientific-academic';
    }
  }
  const defaults = studio.resolveArtDirection(genre);
  return {
    artDirection: {
      genre: defaults.genre,
      colorStrategy: defaults.colorStrategy,
      density: defaults.density,
      accentBudget: defaults.accentBudget,
    },
    defaultThemeId: defaults.themeId,
    defaultThemeName: defaults.themeName,
  };
}

function choreographyStyleForGenre(genre: PresentationGenre): 'cinema' | 'subtle' | 'energetic' {
  switch (genre) {
    case 'keynote-launch':
      return 'energetic';
    case 'scientific-academic':
    case 'executive-finance':
      return 'subtle';
    default:
      return 'cinema';
  }
}

const MORPH_TECH_TEMPLATES = new Set(['flow_chart', 'architecture', 'hub_and_spoke', 'process', 'cycle_diagram']);

function choreographedTransition(
  genre: PresentationGenre,
  slideIndex: number,
  templateId: string,
): Transition | undefined {
  if (slideIndex === 0 && (templateId === 'cover' || templateId === 'title')) return undefined;
  switch (genre) {
    case 'editorial-story':
      return slideIndex >= 2
        ? { type: 'morph', easing: 'ease-in-out', durationMs: 650 }
        : { type: 'fade', easing: 'ease-out', durationMs: 420 };
    case 'keynote-launch':
      return templateId === 'headline2' || templateId === 'section'
        ? { type: 'fade', easing: 'ease-in-out', durationMs: 480 }
        : { type: 'morph', easing: 'ease-in-out', durationMs: 650 };
    case 'technical-architecture':
      return MORPH_TECH_TEMPLATES.has(templateId)
        ? { type: 'morph', easing: 'ease-in-out', durationMs: 600 }
        : { type: 'fade', easing: 'ease-out', durationMs: 320 };
    case 'classroom-workshop':
      return { type: 'fade', easing: 'linear', durationMs: 260 };
    case 'executive-finance':
    case 'scientific-academic':
      return { type: 'fade', easing: 'ease-in-out', durationMs: 320 };
  }
}

function ranked(
  input: Outline,
  index: number,
  total: number,
  recent: readonly RecentStep[],
  visualData?: VisualData,
  presentationMode?: PresentationMode,
): Candidate[] {
  if (input.intent === 'statement' || ((input.purpose === 'closing' || input.purpose === 'hook') && input.items.length === 0 && input.rows.length === 0)) {
    return [
      { template: { id: 'headline2' }, layout: input.layout ?? 'light' },
      { template: { id: 'headline2' }, layout: 'manifesto' },
      { template: { id: 'text' } },
      { template: { id: 'standard' } },
    ];
  }
  if (visualData?.waterfall?.length || input.intent === 'waterfall') {
    return avoidRecent([
      { template: { id: 'chart_waterfall' } },
      { template: { id: 'chart_column' } },
      { template: { id: 'standard' } },
    ], recent);
  }
  if (input.intent === 'gantt' || Boolean(visualData?.diagram?.nodes?.some((n) => n.start !== undefined || n.end !== undefined))) {
    return avoidRecent([
      { template: { id: 'gantt_chart' } },
      { template: { id: 'timeline' } },
      { template: { id: 'process' } },
    ], recent);
  }
  if (input.intent === 'cycle') {
    return avoidRecent([
      { template: { id: 'cycle_diagram' } },
      { template: { id: 'process' } },
      { template: list(2) },
    ], recent);
  }
  if (visualData?.timeline || input.intent === 'timeline') {
    return avoidRecent([
      { template: { id: 'timeline' }, ...(input.layout ? { layout: input.layout } : {}) },
      { template: { id: 'process' } },
      { template: list(2) },
    ], recent);
  }
  if (input.intent === 'kpi' || (visualData?.metrics?.length && input.intent !== 'table')) {
    const splitPref = presentationMode === 'self_reading' ? 'split-left' : 'default';
    return avoidRecent([
      { template: { id: 'big-numbers' }, layout: splitPref },
      { template: { id: 'big-numbers' }, layout: splitPref === 'split-left' ? 'default' : 'split-left' },
      { template: { id: 'big-numbers' }, layout: 'split-right' },
      ...(input.rows.length ? [{ template: { id: 'dashboard' } as TemplateChoice }] : []),
      ...(input.items.length > 0 ? [{ template: { id: 'cards' } as TemplateChoice }, { template: list(2) }] : [{ template: { id: 'text' } as TemplateChoice }, { template: { id: 'standard' } as TemplateChoice }]),
    ], recent);
  }
  if (visualData?.table || input.intent === 'table') {
    return avoidRecent([
      { template: { id: 'table-v2' } },
      { template: { id: 'cards' } },
      { template: list(2) },
    ], recent);
  }
  if (visualData?.diagram?.nodes?.length || input.intent === 'flowchart') {
    return avoidRecent([
      { template: { id: 'flow_chart' } },
      { template: { id: 'process' } },
      { template: { id: 'step_chevrons' } },
      { template: list(2) },
    ], recent);
  }
  if (input.rows.length && input.items.length === 0) {
    const isTrend = input.evidenceType === 'trend' || (input.evidenceType !== 'comparison' && input.rows.length >= 4);
    const splitPref = presentationMode === 'self_reading' ? 'split-left' : 'default';
    return avoidRecent(
      isTrend
        ? [
            { template: { id: 'chart_line' }, layout: splitPref },
            { template: { id: 'chart_line' }, layout: 'default' },
            { template: { id: 'chart_column' }, layout: splitPref },
            { template: { id: 'chart_bar' } },
          ]
        : [
            { template: { id: 'chart_column' }, layout: splitPref },
            { template: { id: 'chart_bar' }, layout: splitPref },
            ...(input.evidenceType === 'comparison' ? [] : [{ template: { id: 'chart_line' } as TemplateChoice }]),
            { template: { id: 'standard' } },
          ],
      recent,
    );
  }
  if (input.rows.length && input.items.length <= 3) {
    return avoidRecent([
      { template: { id: 'dashboard' } },
      { template: list(2) },
      { template: list(3) },
    ], recent);
  }
  if (input.items.length === 0) {
    return avoidRecent([
      { template: { id: 'headline2' }, layout: 'light' },
      { template: { id: 'text' } },
      { template: { id: 'standard' } },
    ], recent);
  }
  if (input.intent === 'process') {
    const base: Candidate[] = [
      { template: { id: 'process' } },
      { template: { id: 'step_chevrons' } },
      { template: { id: 'textgrid_vertical_icons' }, layout: 'open-metaphor' },
      { template: list(2) },
    ];
    return index === 0 ? base : avoidRecent(base, recent);
  }
  if (input.intent === 'comparison') {
    const base: Candidate[] = input.items.length === 2
      ? [
          { template: { id: 'stackDiagram' }, layout: 'compare-neutral' },
          { template: { id: 'stackDiagram' }, layout: 'before-after' },
          { template: { id: 'cards' } },
          { template: list(2) },
        ]
      : [{ template: { id: 'cards' } }, { template: list(2) }, { template: list(3) }];
    return avoidRecent(base, recent);
  }
  if (input.purpose === 'decision' || input.purpose === 'risk') {
    return avoidRecent([
      ...(input.items.length >= 2 && input.items.length <= 5
        ? [{ template: { id: 'stackDiagram' } as TemplateChoice, layout: 'priority-focus' }]
        : []),
      { template: { id: 'textgrid_vertical_icons' }, layout: 'open-metaphor' },
      { template: { id: 'cards' } },
      { template: list(2) },
    ], recent);
  }
  const pool: Candidate[] = input.items.length <= 4
    ? [
        { template: { id: 'textgrid_vertical_icons' }, layout: 'open-metaphor' },
        ...(input.items.length === 3
          ? [{ template: { id: 'textBoxGrid' } as TemplateChoice, layout: 'bento' }]
          : input.items.length === 4
            ? [{ template: { id: 'cards' } as TemplateChoice }, { template: { id: 'textBoxGrid' } as TemplateChoice, layout: 'bento' }]
            : [{ template: { id: 'stackDiagram' } as TemplateChoice, layout: 'compare-clean' }]),
        { template: { id: 'cards' } },
        { template: list(2) },
        { template: list(3) },
      ]
    : [{ template: list(2) }, { template: list(3) }, { template: { id: 'cards' } }];
  if (index === total - 1 && total >= 3 && input.items.length <= 3) {
    return [{ template: { id: 'headline2' }, layout: 'manifesto' }, ...avoidRecent(pool, recent)];
  }
  return avoidRecent(pool, recent);
}

function scoreThinkingAlignment(
  section: Outline,
  option: Candidate,
  recent: readonly RecentStep[],
  presentationMode?: PresentationMode,
  exportTarget?: ExportTarget,
): number {
  let bonus = 0;
  const tpl = option.template.id;
  const layout = section.layout ?? option.layout ?? 'default';

  // Purpose, explicit semantic intent & evidence alignment
  if ((section.evidenceType === 'trend' || section.intent === 'waterfall') && (tpl === 'chart_line' || tpl === 'chart_area' || tpl === 'chart_waterfall')) bonus += 7;
  if (section.intent === 'waterfall' && tpl === 'chart_waterfall') bonus += 10;
  if (section.intent === 'gantt' && tpl === 'gantt_chart') bonus += 15;
  if (section.intent === 'cycle' && tpl === 'cycle_diagram') bonus += 15;
  if (section.intent === 'timeline' && tpl === 'timeline') bonus += 15;
  if (section.intent === 'table' && tpl === 'table-v2') bonus += 15;
  if ((section.evidenceType === 'metric' || section.intent === 'kpi') && (tpl === 'big-numbers' || tpl === 'dashboard')) bonus += section.intent === 'kpi' ? 15 : 7;
  if (section.evidenceType === 'comparison' && tpl === 'stackDiagram' && (layout === 'compare-neutral' || layout === 'before-after')) bonus += 8;
  if ((section.evidenceType === 'topology' || section.intent === 'flowchart') && (tpl === 'flow_chart' || tpl === 'architecture')) bonus += section.intent === 'flowchart' ? 15 : 7;
  if ((section.purpose === 'decision' || section.purpose === 'risk') && tpl === 'stackDiagram' && layout === 'priority-focus') bonus += 6;
  if ((section.purpose === 'closing' || section.purpose === 'hook' || section.intent === 'statement') && tpl === 'headline2') bonus += section.intent === 'statement' ? 15 : 6;

  // Presentation mode & density alignment
  if (presentationMode === 'live_talk') {
    if (layout === 'open-metaphor' || layout === 'priority-focus' || layout === 'manifesto' || tpl === 'headline2' || tpl === 'big-numbers') {
      bonus += 5;
    }
    if (tpl === 'table-v2' || tpl === 'cards') bonus -= 4;
  } else if (presentationMode === 'self_reading') {
    if (layout === 'split-left' || layout === 'split-right' || tpl === 'dashboard' || tpl === 'table-v2') {
      bonus += 5;
    }
  }

  // Export target alignment (native OOXML fidelity)
  if (exportTarget === 'pptx' && ['chart_column', 'chart_line', 'chart_bar', 'table-v2', 'stackDiagram', 'step_chevrons', 'big-numbers', 'headline2'].includes(tpl)) {
    bonus += 2;
  }

  // 2-slide rhythm & card monoculture guard
  const key = candidateKey(option);
  if (recent.at(-1)?.key === key) bonus -= 25;
  if (recent.at(-2)?.key === key) bonus -= 12;
  if (recent.at(-1)?.key.split(':')[0] === tpl) bonus -= 10;
  const recentCards = recent.filter((r) => r.key.startsWith('cards') || r.key.startsWith('textBoxGrid')).length;
  if ((tpl === 'cards' || tpl === 'textBoxGrid') && recent.length >= 2 && recentCards / recent.length >= 0.5) {
    bonus -= 8;
  }

  return bonus;
}

export type GenerateOfflineOptions = {
  signal?: { cancelled: boolean };
  onProgress?: (progress: { completed: number; total: number; slideTitle: string }) => void;
};

export function generateOffline(studio: Studio, input: unknown, options?: GenerateOfflineOptions): GenerationResult {
  const parsed = generationRequestSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const detail = firstIssue ? ` (${firstIssue.path.join('.') || 'root'}: ${firstIssue.message})` : '';
    throw new StudioError('invalid', `Invalid structured outline${detail}.`);
  }
  if (options?.signal?.cancelled) {
    return { status: 'cancelled', trace: [], issue: 'CANCELLED' };
  }
  const outline = parsed.data;
  const hash = createHash('sha256').update(JSON.stringify(outline)).digest('hex');
  const planned = planArtDirection(outline, studio);
  const resolvedTheme: NonNullable<Deck['theme']> = outline.theme ?? { id: planned.defaultThemeId, name: planned.defaultThemeName };
  const deck: Deck = {
    version: 1,
    id: stable(hash, 'deck'),
    revision: 1,
    title: outline.title,
    sourceLocale: outline.locale,
    theme: {
      ...resolvedTheme,
      master: {
        ...resolvedTheme.master,
        footer: { showSlideNumber: true, showTotalSlides: true, ...resolvedTheme.master?.footer },
      },
    },
    artDirection: planned.artDirection,
    slides: [],
  };
  const trace: GenerationTrace = [];

  if (outline.includeCover ?? true) {
    const coverBase: Slide = {
      id: stable(hash, 'cover'), title: outline.title, body: outline.subtitle, rows: [],
      notes: outline.subtitle ? `${outline.title} — ${outline.subtitle}` : outline.title,
      template: { id: 'cover' },
    };
    let cover = coverBase;
    try {
      const motion = studio.choreographDraftSlide(coverBase, outline.locale, deck.theme, {}, { style: 'subtle' });
      if (motion.tracks.length > 0) cover = { ...coverBase, motion };
    } catch {
      // Fall back to static cover if choreography rejects any minimal target.
    }
    const verdict = studio.evaluateDraftSlide(cover, outline.locale, deck.theme);
    trace.push({
      slide: 1,
      attempts: ['cover'],
      selected: 'cover',
      rationale: 'Opening cover slide.',
      renderSha256: verdict.renderSha256,
    });
    if (!verdict.ok || !verdict.renderSha256) return { status: 'quality-failed' as const, trace, issue: verdict.issue };
    deck.slides.push(cover);
  }

  const recent: RecentStep[] = [];
  for (const [index, section] of outline.slides.entries()) {
    if (options?.signal?.cancelled) {
      return { status: 'cancelled', trace, issue: 'CANCELLED' };
    }
    options?.onProgress?.({ completed: index, total: outline.slides.length, slideTitle: section.title });
    const visualData = deriveVisualData(section, outline.locale);
    const draft: Slide = {
      id: stable(hash, 'slide:' + index), title: section.title, body: section.body,
      items: section.items.map((item, position) => ({ ...item, id: stable(hash, `item:${index}:${position}`) })),
      rows: section.rows,
      ...(visualData ? { visualData } : {}),
      ...(section.notes !== undefined ? { notes: section.notes } : {}),
    };
    const attempts: string[] = [];
    const evaluatedCandidates: Array<{ key: string; score: number; reason: string }> = [];
    const optionsList = ranked(section, index, outline.slides.length, recent, visualData, outline.presentationMode);
    let best: { candidate: Slide; key: string; renderSha256: string; visualWeight: string; score: number; reason: string } | undefined;
    let firstIssue: string | undefined;
    for (const option of optionsList) {
      const key = candidateKey(option);
      attempts.push(key);
      const layout = section.layout ?? option.layout;
      const numberedBadgeTemplate = option.template.id === 'process' || option.template.id === 'step_chevrons';
      const candidateItems = numberedBadgeTemplate
        ? draft.items?.map((item) => ({ ...item, title: cleanStepTitle(item.title) }))
        : draft.items;
      const transition = choreographedTransition(planned.artDirection.genre, deck.slides.length, option.template.id);
      const candidate: Slide = {
        ...draft,
        ...(candidateItems ? { items: candidateItems } : {}),
        template: option.template,
        ...(layout ? { layout } : {}),
        ...(transition ? { transition } : {}),
        ...(section.exactTitleLocked ? { title: section.title } : {}),
      };
      const evaluation = studio.evaluateDraftSlide(candidate, outline.locale, deck.theme);
      if (!evaluation.ok || !evaluation.renderSha256) {
        firstIssue ??= evaluation.issue;
        if (attempts.length >= 5) break;
        continue;
      }
      const prevWeight = recent.at(-1)?.visualWeight;
      const prev2Weight = recent.at(-2)?.visualWeight;
      const rhythmPenalty = prevWeight === evaluation.visualWeight
        ? (prev2Weight === evaluation.visualWeight ? 8 : 3.5)
        : 0;
      const thinkingBonus = scoreThinkingAlignment(section, option, recent, outline.presentationMode, outline.exportTarget);
      const score = evaluation.candidateScore + thinkingBonus - rhythmPenalty;
      const reason = `scene=${evaluation.candidateScore.toFixed(1)}, align=${thinkingBonus >= 0 ? '+' : ''}${thinkingBonus}, rhythm=-${rhythmPenalty}`;
      evaluatedCandidates.push({ key, score: Number(score.toFixed(2)), reason });
      if (!best || score > best.score + 0.25) {
        best = { candidate, key, renderSha256: evaluation.renderSha256, visualWeight: evaluation.visualWeight, score, reason };
      }
      // Evaluate all ranked candidates (up to 12) rather than stopping prematurely.
      if (attempts.length >= 12 || optionsList.length === 1) break;
    }
    if (!best) return { status: 'quality-failed' as const, trace: [...trace, { slide: deck.slides.length + 1, attempts }], issue: firstIssue };
    let finalSlide = best.candidate;
    if (!finalSlide.motion) {
      try {
        const motion = studio.choreographDraftSlide(
          finalSlide,
          outline.locale,
          deck.theme,
          {},
          { style: choreographyStyleForGenre(planned.artDirection.genre) },
        );
        if (motion.tracks.length > 0) finalSlide = { ...finalSlide, motion };
      } catch {
        // Keep slide static if an exotic template has no compatible motion target.
      }
    }
    deck.slides.push(finalSlide);
    recent.push({ key: best.key, visualWeight: best.visualWeight });
    const topCandidates = [...evaluatedCandidates].sort((a, b) => b.score - a.score).slice(0, 3);
    trace.push({
      slide: deck.slides.length,
      attempts,
      selected: best.key,
      rationale: best.reason,
      candidates: topCandidates,
      renderSha256: best.renderSha256,
    });
  }
  options?.onProgress?.({ completed: outline.slides.length, total: outline.slides.length, slideTitle: outline.title });

  return { status: 'created' as const, deck: studio.saveGenerated(deck, outline.requestId, hash), trace };
}
