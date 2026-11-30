import { createHash } from 'node:crypto';
import { generationRequestSchema } from '@slideforge/contracts';
import type { Deck, GenerationRequest, GenerationResult, GenerationTrace, Slide, TemplateChoice } from '@slideforge/contracts';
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

function ranked(input: Outline, index: number, total: number, recent: readonly string[]): Candidate[] {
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
        ...(input.items.length >= 3
          ? [{ template: { id: 'textBoxGrid' } as TemplateChoice, layout: 'bento' }]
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
  if (!parsed.success) throw new StudioError('invalid', 'Invalid structured outline.');
  if (options?.signal?.cancelled) {
    return { status: 'cancelled', trace: [], issue: 'CANCELLED' };
  }
  const outline = parsed.data;
  const hash = createHash('sha256').update(JSON.stringify(outline)).digest('hex');
  const cover: Slide = {
    id: stable(hash, 'cover'), title: outline.title, body: outline.subtitle, rows: [],
    template: { id: 'cover' },
  };
  const deck: Deck = { version: 1, id: stable(hash, 'deck'), revision: 1, title: outline.title, sourceLocale: outline.locale, slides: [cover] };
  const trace: GenerationTrace = [];
  const verdict = studio.checkDraftSlide(cover, outline.locale);
  trace.push({ slide: 1, attempts: ['cover'], renderSha256: verdict.renderSha256 });
  if (!verdict.renderSha256) return { status: 'quality-failed' as const, trace, issue: verdict.issue };

  const recent: string[] = [];
  for (const [index, section] of outline.slides.entries()) {
    if (options?.signal?.cancelled) {
      return { status: 'cancelled', trace, issue: 'CANCELLED' };
    }
    const draft: Slide = {
      id: stable(hash, 'slide:' + index), title: section.title, body: section.body,
      items: section.items.map((item, position) => ({ ...item, id: stable(hash, `item:${index}:${position}`) })),
      rows: section.rows,
      ...(section.notes !== undefined ? { notes: section.notes } : {}),
    };
    const attempts: string[] = [];
    let saved = false;
    let issue: string | undefined;
    for (const option of ranked(section, index, outline.slides.length, recent)) {
      const key = candidateKey(option);
      attempts.push(key);
      const candidate: Slide = { ...draft, template: option.template, ...(option.layout ? { layout: option.layout } : {}) };
      const review = studio.checkDraftSlide(candidate, outline.locale);
      if (!review.renderSha256) {
        issue = review.issue;
        continue;
      }
      deck.slides.push(candidate);
      recent.push(key);
      trace.push({ slide: index + 2, attempts, renderSha256: review.renderSha256 });
      saved = true;
      break;
    }
    if (!saved) return { status: 'quality-failed' as const, trace: [...trace, { slide: index + 2, attempts }], issue };
  }

  return { status: 'created' as const, deck: studio.saveGenerated(deck, outline.requestId, hash), trace };
}
