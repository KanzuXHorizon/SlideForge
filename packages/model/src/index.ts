import { StudioError } from '@slideforge/contracts';
import type { Deck, SlideCommand } from '@slideforge/contracts';

export function newDeck(id: string, slideId: string, title: string): Deck {
  return { version: 1, id, revision: 1, title, slides: [{ id: slideId, title: '', body: '', rows: [] }] };
}

export function editDeck(deck: Deck, commands: ReadonlyArray<SlideCommand>): Deck {
  const draft = structuredClone(deck);
  for (const command of commands) {
    const slide = draft.slides.find(({ id }) => id === command.slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    switch (command.operation) {
      case 'updateText':
        slide.title = command.title;
        slide.body = command.body;
        break;
      case 'updateDataset':
        slide.rows = command.rows;
        break;
    }
  }
  draft.revision += 1;
  return draft;
}
