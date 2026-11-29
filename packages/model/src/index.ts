import { StudioError } from '@slideforge/contracts';
import type { Deck, LocaleTag, Slide, SlideCommand } from '@slideforge/contracts';
import { addSlide, duplicateSlide, reorderSlides } from './slides.js';

export function blankSlide(id: string): Slide {
  return { id, title: '', body: '', rows: [] };
}

export function newDeck(id: string, slideId: string, title: string, locale?: LocaleTag): Deck {
  return { version: 1, id, revision: 1, title, slides: [blankSlide(slideId)], ...(locale ? { sourceLocale: locale } : {}) };
}

export function editDeck(deck: Deck, commands: ReadonlyArray<SlideCommand>): Deck {
  const draft = structuredClone(deck);
  for (const command of commands) {
    if (command.operation === 'addSlide') {
      const candidate = blankSlide(command.slideId);
      if (command.template) candidate.template = command.template;
      addSlide(draft, candidate, command.afterId);
      continue;
    }
    if (command.operation === 'reorderSlides') {
      reorderSlides(draft, command.order);
      continue;
    }
    const slide = draft.slides.find(({ id }) => id === command.slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    if (slide.trashed && command.operation !== 'restoreSlide') throw new StudioError('conflict', 'Restore the slide before editing it.');
    switch (command.operation) {
      case 'duplicateSlide':
        duplicateSlide(draft, slide, command.newSlideId);
        break;
      case 'setSlideHidden':
        slide.hidden = command.hidden;
        break;
      case 'trashSlide':
        if (draft.slides.filter((candidate) => !candidate.trashed).length <= 1) {
          throw new StudioError('conflict', 'Keep at least one slide outside the trash.');
        }
        slide.trashed = true;
        break;
      case 'restoreSlide':
        slide.trashed = false;
        break;
      case 'updateText':
        slide.title = command.title;
        slide.body = command.body;
        break;
      case 'updateDataset':
        slide.rows = command.rows;
        break;
      case 'updateNotes':
        slide.notes = command.notes;
        break;
      case 'updateMotion':
        slide.motion = command.motion;
        break;
      case 'setTransition':
        slide.transition = command.transition;
        break;
      case 'switchTemplate':
        slide.template = command.template;
        break;
      case 'updateSmartItems':
        slide.items = command.items;
        break;
      case 'updateVisualData':
        slide.visualData = command.visualData;
        break;
      case 'insertElement':
        if ((slide.shapes?.length ?? 0) >= 100 || slide.shapes?.some(({ id }) => id === command.element.id)) {
          throw new StudioError('conflict', 'The shape identity is in use or the slide is full.');
        }
        slide.shapes = [...(slide.shapes ?? []), command.element];
        break;
      case 'updateTransform': {
        const shape = slide.shapes?.find(({ id }) => id === command.elementId);
        if (!shape) throw new StudioError('missing', 'Shape not found.');
        shape.geometry = command.geometry;
        break;
      }
      case 'updateStyle': {
        const shape = slide.shapes?.find(({ id }) => id === command.elementId);
        if (!shape) throw new StudioError('missing', 'Shape not found.');
        shape.fill = command.fill;
        break;
      }
      case 'removeElement': {
        if (!slide.shapes?.some(({ id }) => id === command.elementId)) throw new StudioError('missing', 'Shape not found.');
        const tracks = slide.motion?.tracks;
        const removed = tracks?.filter(({ targetId }) => targetId === 'shape:' + command.elementId) ?? [];
        if (tracks?.some(({ dependsOn }) => removed.some(({ id }) => id === dependsOn))) {
          throw new StudioError('conflict', 'Remove dependent motion tracks before deleting this shape.');
        }
        slide.shapes = slide.shapes.filter(({ id }) => id !== command.elementId);
        if (slide.motion) slide.motion.tracks = slide.motion.tracks.filter(({ targetId }) => targetId !== 'shape:' + command.elementId);
        break;
      }
      case 'reviewTranslation':
        slide.translations = { ...slide.translations, [command.locale]: command.translation };
        break;
    }
  }
  return draft;
}
