import { createHash } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';
import type { Deck, Slide } from '@slideforge/contracts';

export function addSlide(deck: Deck, slide: Slide, after?: string) {
  if (deck.slides.length >= 200) throw new StudioError('conflict', 'This presentation has reached its 200-slide limit.');
  if (deck.slides.some(({ id }) => id === slide.id)) throw new StudioError('conflict', 'This slide identity already exists.');
  if (after === undefined) {
    deck.slides.push(slide);
    return;
  }
  const index = deck.slides.findIndex(({ id, trashed }) => id === after && !trashed);
  if (index < 0) throw new StudioError('missing', 'Insertion position was not found.');
  deck.slides.splice(index + 1, 0, slide);
}

export function duplicateSlide(deck: Deck, source: Slide, id: string) {
  const duplicate = structuredClone(source);
  duplicate.id = id;
  const remap = new Map<string, string>();
  const elements = [...(duplicate.items ?? []).map((item) => ({ kind: 'item', item })),
    ...(duplicate.shapes ?? []).map((item) => ({ kind: 'shape', item }))];
  for (const { item, kind } of elements) {
    const next = createHash('sha256').update(id + ':' + kind + ':' + item.id).digest('hex');
    const remapped = [next.slice(0, 8), next.slice(8, 12), '5' + next.slice(13, 16), '8' + next.slice(17, 20), next.slice(20, 32)].join('-');
    remap.set(kind + ':' + item.id, kind + ':' + remapped);
    item.id = remapped;
  }
  for (const track of duplicate.motion?.tracks ?? []) track.targetId = remap.get(track.targetId) ?? track.targetId;
  addSlide(deck, duplicate, source.id);
}

export function reorderSlides(deck: Deck, order: string[]) {
  const active = new Map(deck.slides.filter(({ trashed }) => !trashed).map((slide) => [slide.id, slide]));
  if (order.length !== active.size || new Set(order).size !== order.length ||
      order.some((id) => !active.has(id))) {
    throw new StudioError('invalid', 'Provide every active slide exactly once.');
  }
  let next = 0;
  deck.slides = deck.slides.map((slide) => slide.trashed ? slide : active.get(order[next++]!)!);
}
