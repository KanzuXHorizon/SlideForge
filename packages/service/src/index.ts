import { createHash, randomUUID } from 'node:crypto';
import { commandSchema, StudioError } from '@slideforge/contracts';
import type { AssetBlob, Command, Deck, HistoryState, SlideCommand } from '@slideforge/contracts';
import { encodeNativeDeck } from '@slideforge/exporter';
import { readNativeBundle, readRawDeck } from '@slideforge/importer';
import { planSlide } from '@slideforge/layout';
import { editDeck, newDeck } from '@slideforge/model';
import { evaluateTimeline, MotionError, planTimeline } from '@slideforge/motion';
import { renderSvg } from '@slideforge/renderer';
import { inspectTextGeometry } from '@slideforge/scene';
import { DeckStore } from '@slideforge/storage';
import { compileSlide } from './compile.js';

const motionTargets = new Set(['title', 'body', 'chart', 'artwork']);

export { StudioError };
export { writeDatabaseSnapshot } from '@slideforge/storage';
export { maxArchiveBytes } from '@slideforge/importer';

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
      if (command.operation === 'createDeck') {
        const deck = newDeck(randomUUID(), randomUUID(), command.title);
        this.store.append(deck, command.requestId, fingerprint, { cursor: 1, parent: null, redo: null });
        return deck;
      }
      return this.revise(command, fingerprint);
    });
  }

  private revise(command: Exclude<Command, { operation: 'createDeck' }>, fingerprint: string): Deck {
    const current = this.get(command.deckId);
    if (current.revision !== command.expectedRevision) {
      throw new StudioError('conflict', 'This presentation changed. Keep your edits and reopen the saved revision before retrying.');
    }
    const id = current.id;
    const revision = current.revision + 1;
    const currentHistory = this.store.history(id, current.revision);
    const cursorHistory = this.store.history(id, currentHistory.cursor);
    let history: ReturnType<DeckStore['history']> = { cursor: revision, parent: currentHistory.cursor, redo: null };
    let deck: Deck;
    const first = command.operation === 'batch_commands' ? command.commands[0] : undefined;

    if (first?.operation === 'undo') {
      if (cursorHistory.parent === null) throw new StudioError('conflict', 'No earlier edit to undo.');
      deck = this.getRevision(id, cursorHistory.parent);
      history = { cursor: cursorHistory.parent, parent: null, redo: current.revision };
    } else if (first?.operation === 'redo') {
      if (currentHistory.redo === null) throw new StudioError('conflict', 'No edit to redo.');
      const target = this.store.history(id, currentHistory.redo);
      deck = this.getRevision(id, target.cursor);
      history = { cursor: target.cursor, parent: null, redo: target.redo };
    } else if (command.operation === 'restoreRevision') {
      deck = this.getRevision(id, command.revision);
    } else {
      const batch = command.commands;
      if (!batch.every((item): item is SlideCommand => 'slideId' in item)) {
        throw new StudioError('invalid', 'The edit batch contains a history command.');
      }
      deck = editDeck(current, batch);
      for (const item of batch) if (item.operation === 'updateMotion') this.validateMotion(item.motion);
      const changed = new Set(batch.filter((item) =>
        item.operation === 'updateText' || item.operation === 'updateDataset').map(({ slideId }) => slideId));
      if (deck.slides.some((slide) => {
        if (!changed.has(slide.id)) return false;
        const plan = planSlide(slide);
        return !plan.canFit || inspectTextGeometry(compileSlide(slide, plan)).length > 0;
      })) {
        throw new StudioError('invalid', 'The content exceeds the available layout. Shorten the text or remove extra line breaks.');
      }
    }
    deck = { ...deck, revision };
    this.store.append(deck, command.requestId, fingerprint, history);
    return deck;
  }

  private getRevision(deckId: string, revision: number): Deck {
    const deck = this.store.revision(deckId, revision);
    if (!deck) throw new StudioError('missing', 'Revision not found.');
    return deck;
  }

  history(id: string): HistoryState {
    const { revision } = this.get(id);
    const state = this.store.history(id, revision);
    return { revision, canUndo: this.store.history(id, state.cursor).parent !== null, canRedo: state.redo !== null };
  }

  get(id: string) {
    const deck = this.store.get(id);
    if (!deck) throw new StudioError('missing', 'Presentation not found.');
    return deck;
  }

  list() {
    return this.store.list();
  }

  encodeNative(id: string) {
    const deck = this.get(id);
    return encodeNativeDeck(deck, (deck.assets ?? []).map((asset) => this.store.asset(asset)));
  }

  async importNative(bytes: Buffer) {
    const { deck, assets } = await readNativeBundle(bytes);
    const fingerprint = 'native-' + createHash('sha256').update(bytes).digest('hex');
    return this.commitImport(deck, assets, fingerprint);
  }

  async importRaw(bytes: Buffer) {
    const { deck, assets, report } = await readRawDeck(bytes);
    const fingerprint = 'raw-' + createHash('sha256').update(bytes).digest('hex');
    return { deck: this.commitImport(deck, assets, fingerprint), report };
  }

  private commitImport(deck: Deck, assets: readonly AssetBlob[], fingerprint: string) {
    for (const slide of deck.slides) if (slide.motion) this.validateMotion(slide.motion);
    return this.store.transaction(() => {
      const existing = this.store.receipt(fingerprint);
      if (existing?.fingerprint === fingerprint) return existing.deck;
      if (this.store.get(deck.id) || existing) throw new StudioError('conflict', 'A deck with this identity already exists.');
      this.store.saveAssets(assets);
      this.store.append(deck, fingerprint, fingerprint, { cursor: deck.revision, parent: null, redo: null });
      return deck;
    });
  }

  private validateMotion(motion: unknown) {
    try {
      return planTimeline(motion, motionTargets);
    } catch (error) {
      if (!(error instanceof MotionError)) throw error;
      throw new StudioError('invalid', error.message);
    }
  }

  slideSvg(deckId: string, slideId: string, frame?: { timeMs: number; reduced: boolean }) {
    const deck = this.get(deckId);
    const slide = deck.slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    const images = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    const animated = slide.motion && frame
      ? evaluateTimeline(this.validateMotion(slide.motion), frame.timeMs, new Map(), frame.reduced ? 'reduced' : 'full')
      : undefined;
    return renderSvg(compileSlide(slide), (sha256) => {
      const descriptor = images.get(sha256);
      if (!descriptor) return;
      const { bytes } = this.store.asset(descriptor);
      return { mime: descriptor.mime, base64: Buffer.from(bytes).toString('base64') };
    }, animated);
  }

  close() {
    this.store.close();
  }
}
