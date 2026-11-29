import { StudioError } from '@slideforge/contracts';
import type { Deck, Slide, SlideCommand } from '@slideforge/contracts';
import { addSlide, duplicateSlide, reorderSlides } from './slides.js';

export function blankSlide(id: string): Slide {
  return { id, title: '', body: '', rows: [] };
}

export function newDeck(id: string, slideId: string, title: string): Deck {
  return { version: 1, id, revision: 1, title, slides: [blankSlide(slideId)] };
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
    }
  }
  return draft;
}
