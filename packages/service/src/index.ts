import { createHash, randomUUID } from 'node:crypto';
import { commandSchema, StudioError } from '@slideforge/contracts';
import { planSlide } from '@slideforge/layout';
import { editDeck, newDeck } from '@slideforge/model';
import { renderSvg } from '@slideforge/renderer';
import { DeckStore } from '@slideforge/storage';
import { compileSlide } from './compile.js';

export { StudioError };

export class Studio {
  private readonly store: DeckStore;
  constructor(path: string) {
    this.store = new DeckStore(path);
  }

  execute(input: unknown) {
    const parsed = commandSchema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new StudioError('invalid', issue ? `${issue.path.join('.') || 'Command'}: ${issue.message}` : 'Invalid command.');
    }
    const command = parsed.data;
    const fingerprint = createHash('sha256').update(JSON.stringify(command)).digest('hex');
    return this.store.transaction(() => {
      const prior = this.store.receipt(command.requestId);
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new StudioError('conflict', 'Request ID already used by a different command.');
        return prior.deck;
      }
      let deck;
      if (command.operation === 'createDeck') {
        deck = newDeck(randomUUID(), randomUUID(), command.title);
      } else {
        const current = this.get(command.deckId);
        if (current.revision !== command.expectedRevision) throw new StudioError('conflict', 'This presentation changed. Keep your edits and reopen the saved revision before retrying.');
        deck = editDeck(current, command.commands);
        if (deck.slides.some((slide) => !planSlide(slide).canFit)) {
          throw new StudioError('invalid', 'The content exceeds the available layout. Shorten the text or remove extra line breaks.');
        }
      }
      this.store.append(deck, command.requestId, fingerprint);
      return deck;
    });
  }

  get(id: string) {
    const deck = this.store.get(id);
    if (!deck) throw new StudioError('missing', 'Presentation not found.');
    return deck;
  }

  list() {
    return this.store.list();
  }

  slideSvg(deckId: string, slideId: string) {
    const slide = this.get(deckId).slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    return renderSvg(compileSlide(slide));
  }

  close() {
    this.store.close();
  }
}
