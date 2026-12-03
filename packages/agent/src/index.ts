import { createHash } from 'node:crypto';
import { generationRequestSchema } from '@slideforge/contracts';
import type { Deck, GenerationRequest, GenerationResult, GenerationTrace, LocaleTag, Slide, TemplateChoice, VisualData } from '@slideforge/contracts';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

export { repairSlideOffline, repairSlideRequestSchema } from './repair.js';
export type { RepairSlideResult } from './repair.js';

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

function avoidRecent(candidates: Candidate[], recent: readonly string[]): Candidate[] {
  const prev = recent.at(-1);
  if (!prev) return candidates;
  const fresh = candidates.filter((c) => candidateKey(c) !== prev && c.template.id !== prev.split(':')[0]);
  const stale = candidates.filter((c) => !fresh.includes(c));
  return [...fresh, ...stale];
}

function ranked(input: Outline, index: number, total: number, recent: readonly string[], visualData?: VisualData): Candidate[] {
  if (input.intent === 'statement') {
    return [
      { template: { id: 'headline2' }, layout: input.layout ?? 'light' },
      { template: { id: 'headline2' }, layout: 'manifesto' },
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
    return avoidRecent([
      { template: { id: 'big-numbers' } },
      ...(input.rows.length ? [{ template: { id: 'dashboard' } as TemplateChoice }] : []),
      { template: { id: 'cards' } },
      { template: list(2) },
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
    return avoidRecent([
      { template: { id: 'chart_column' } },
      { template: { id: 'chart_bar' } },
      { template: { id: 'standard' } },
    ], recent);
  }
  if (input.rows.length && input.items.length <= 3) {
    return avoidRecent([
      { template: { id: 'dashboard' } },
      { template: list(2) },
      { template: list(3) },
    ], recent);
  }
  if (input.items.length === 0) return [{ template: { id: 'standard' } }];
  if (input.intent === 'process') {
    const base: Candidate[] = [
      { template: { id: 'process' } },
      { template: { id: 'step_chevrons' } },
      { template: list(2) },
      { template: list(3) },
    ];
    return index === 0 ? base : avoidRecent(base, recent);
  }
  if (input.intent === 'comparison') {
    const base: Candidate[] = input.items.length === 2
      ? [
          { template: { id: 'stackDiagram' }, layout: 'compare-neutral' },
          { template: { id: 'cards' } },
          { template: list(2) },
        ]
      : [{ template: { id: 'cards' } }, { template: list(2) }, { template: list(3) }];
    return avoidRecent(base, recent);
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

export function generateOffline(studio: Studio, input: unknown, options?: { signal?: { cancelled: boolean } }): GenerationResult {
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
  const deck: Deck = {
    version: 1,
    id: stable(hash, 'deck'),
    revision: 1,
    title: outline.title,
    sourceLocale: outline.locale,
    ...(outline.theme ? { theme: outline.theme } : {}),
    slides: [],
  };
  const trace: GenerationTrace = [];

  if (outline.includeCover ?? true) {
    const cover: Slide = {
      id: stable(hash, 'cover'), title: outline.title, body: outline.subtitle, rows: [],
      template: { id: 'cover' },
    };
    const verdict = studio.checkDraftSlide(cover, outline.locale, deck.theme);
    trace.push({ slide: 1, attempts: ['cover'], renderSha256: verdict.renderSha256 });
    if (!verdict.renderSha256) return { status: 'quality-failed' as const, trace, issue: verdict.issue };
    deck.slides.push(cover);
  }

  const recent: string[] = [];
  for (const [index, section] of outline.slides.entries()) {
    if (options?.signal?.cancelled) {
      return { status: 'cancelled', trace, issue: 'CANCELLED' };
    }
    const visualData = deriveVisualData(section, outline.locale);
    const draft: Slide = {
      id: stable(hash, 'slide:' + index), title: section.title, body: section.body,
      items: section.items.map((item, position) => ({ ...item, id: stable(hash, `item:${index}:${position}`) })),
      rows: section.rows,
      ...(visualData ? { visualData } : {}),
      ...(section.notes !== undefined ? { notes: section.notes } : {}),
    };
    const attempts: string[] = [];
    let best: { candidate: Slide; key: string; renderSha256: string; penalty: number } | undefined;
    let issue: string | undefined;
    for (const option of ranked(section, index, outline.slides.length, recent, visualData)) {
      const key = candidateKey(option);
      attempts.push(key);
      const layout = section.layout ?? option.layout;
      const numberedBadgeTemplate = option.template.id === 'process' || option.template.id === 'step_chevrons';
      const candidateItems = numberedBadgeTemplate
        ? draft.items?.map((item) => ({ ...item, title: cleanStepTitle(item.title) }))
        : draft.items;
      const candidate: Slide = {
        ...draft,
        ...(candidateItems ? { items: candidateItems } : {}),
        template: option.template,
        ...(layout ? { layout } : {}),
      };
      const review = studio.checkDraftSlide(candidate, outline.locale, deck.theme);
      if (!review.renderSha256) {
        issue = review.issue;
        continue;
      }
      const quality = studio.inspectQuality(candidate, outline.locale, deck.theme);
      const penalty = quality.diagnostics.reduce((sum, d) => sum + ('severity' in d && d.severity === 'warning' ? 1 : 10), quality.ok ? 0 : 10);
      if (!best || penalty < best.penalty) {
        best = { candidate, key, renderSha256: review.renderSha256, penalty };
      }
      // Stop early once we find a clean candidate or after evaluating up to 3 valid candidates.
      if (penalty === 0 || attempts.length >= 3) break;
    }
    if (!best) return { status: 'quality-failed' as const, trace: [...trace, { slide: deck.slides.length + 1, attempts }], issue };
    deck.slides.push(best.candidate);
    recent.push(best.key);
    trace.push({ slide: deck.slides.length, attempts, renderSha256: best.renderSha256 });
  }

  return { status: 'created' as const, deck: studio.saveGenerated(deck, outline.requestId, hash), trace };
}
