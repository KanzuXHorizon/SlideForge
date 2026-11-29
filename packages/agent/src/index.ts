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

function ranked(input: Outline): TemplateChoice[] {
  if (input.rows.length && input.items.length === 0) return [{ id: 'standard' }];
  if (input.rows.length && input.items.length <= 3) return [{ id: 'dashboard' }, list(2), list(3)];
  if (input.items.length === 0) return [{ id: 'standard' }];
  if (input.intent === 'process') return [{ id: 'process' }, list(2), list(3)];
  if (input.intent === 'comparison') return [{ id: 'cards' }, list(2), list(3)];
  return input.items.length < 4 ? [{ id: 'cards' }, list(1), list(2)] : [list(2), list(3), { id: 'cards' }];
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
    for (const template of ranked(section)) {
      attempts.push(template.id === 'list' ? template.id + '-' + template.columns : template.id);
      const candidate = { ...draft, template };
      const review = studio.checkDraftSlide(candidate, outline.locale);
      if (!review.renderSha256) {
        issue = review.issue;
        continue;
      }
      deck.slides.push(candidate);
      trace.push({ slide: index + 2, attempts, renderSha256: review.renderSha256 });
      saved = true;
      break;
    }
    if (!saved) return { status: 'quality-failed' as const, trace: [...trace, { slide: index + 2, attempts }], issue };
  }

  return { status: 'created' as const, deck: studio.saveGenerated(deck, outline.requestId, hash), trace };
}
