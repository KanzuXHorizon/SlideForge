import { createHash, randomUUID } from 'node:crypto';
import { commandSchema, deckSchema, exportRequestSchema, presentationRequestSchema, StudioError } from '@slideforge/contracts';
import type { AssetBlob, Command, Deck, HistoryState, LocaleTag, LocalExport, Slide, SlideCommand } from '@slideforge/contracts';
import { encodeNativeDeck, exportScenes } from '@slideforge/exporter';
import { ArchiveError, readNativeBundle, readPptxDeck, readRawDeck } from '@slideforge/importer';
import { planSlide } from '@slideforge/layout';
import { editDeck, newDeck } from '@slideforge/model';
import { evaluateTimeline, MotionError, planTimeline } from '@slideforge/motion';
import { renderSvg } from '@slideforge/renderer';
import { inspectTextGeometry } from '@slideforge/scene';
import { validateSlideQuality } from '@slideforge/quality';
import { DeckStore } from '@slideforge/storage';
import { templateRegistry } from '@slideforge/templates';
import { compileSlide } from './compile.js';
import { Presentations } from './presentation.js';
import { localizedSlide, translationStatus, validateTranslation } from './localization.js';
import { Artifacts } from './artifacts.js';

const motionTargets = new Set([
  'title', 'body', 'chart', 'artwork', 'diagram', 'table', 'kpi', 'widget',
  'calculator', 'calendar', 'kanban', 'tasks', 'equation', 'code', 'research',
  'citations', 'bilingual', 'poster', 'quote',
]);

export { StudioError, ArchiveError };
export { localeTagSchema } from '@slideforge/contracts';
export { writeDatabaseSnapshot } from '@slideforge/storage';
export { maxArchiveBytes } from '@slideforge/importer';

export class Studio {
  private readonly store: DeckStore;
  readonly presentations = new Presentations();
  readonly artifacts = new Artifacts();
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
        const deck = newDeck(randomUUID(), randomUUID(), command.title, command.locale);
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
      if (!batch.every((item): item is SlideCommand => 'slideId' in item || item.operation === 'reorderSlides')) {
        throw new StudioError('invalid', 'The edit batch contains a history command.');
      }
      deck = editDeck(current, batch);
      for (const item of batch) {
        if (item.operation !== 'reviewTranslation') continue;
        const candidate = deck.slides.find(({ id }) => id === item.slideId)!;
        validateTranslation(deck, candidate, item.locale, item.translation);
        if (item.translation.status === 'approved') {
          const localized = localizedSlide(deck, candidate, item.locale);
          const layout = planSlide(localized);
          if (!layout.canFit || inspectTextGeometry(compileSlide(localized, layout, item.locale)).length) {
            throw new StudioError('invalid', 'The approved translation exceeds the slide layout. Keep it as a draft and revise it.');
          }
        }
      }
      const changed = new Set(batch.filter((item) =>
        item.operation === 'updateText' || item.operation === 'updateDataset' ||
        item.operation === 'switchTemplate' || item.operation === 'updateSmartItems').map(({ slideId }) => slideId));
      const affected = new Set(batch.filter((item) => item.operation === 'updateMotion' || item.operation === 'updateSmartItems').map(({ slideId }) => slideId));
      for (const slide of deck.slides) if (slide.motion && affected.has(slide.id)) this.validateMotion(slide.motion, slide);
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

  getRevision(deckId: string, revision: number): Deck {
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

  listTemplates() {
    return templateRegistry.map(({ id, label, maxItems, capability, role }) => ({ id, label, maxItems, capability, role }));
  }

  inspectQuality(slide: Slide, locale: LocaleTag = 'en-US') {
    const plan = planSlide(slide);
    const scene = compileSlide(slide, plan, locale);
    return validateSlideQuality(slide, scene);
  }

  checkDraftSlide(slide: Slide, locale: LocaleTag): { renderSha256?: string; issue?: string } {
    const plan = planSlide(slide);
    const scene = compileSlide(slide, plan, locale);
    if (!plan.canFit || inspectTextGeometry(scene).length > 0) return { issue: 'LAYOUT_OVERFLOW' };
    return { renderSha256: createHash('sha256').update(renderSvg(scene)).digest('hex') };
  }

  saveGenerated(candidate: Deck, requestId: string, inputHash: string) {
    const deck = deckSchema.parse(candidate);
    const responseKey = 'generated-' + requestId;
    return this.store.transaction(() => {
      const previous = this.store.receipt(responseKey);
      if (previous && previous.fingerprint !== inputHash) throw new StudioError('conflict', 'This generation request was already used.');
      if (previous) return previous.deck;
      if (this.store.get(deck.id)) throw new StudioError('conflict', 'Generated deck identity is already in use.');
      if (deck.slides.some((slide) => !this.checkDraftSlide(slide, deck.sourceLocale ?? 'en-US').renderSha256)) {
        throw new StudioError('invalid', 'Generated slides failed layout review.');
      }
      this.store.append(deck, responseKey, inputHash, { cursor: deck.revision, parent: null, redo: null });
      return deck;
    });
  }

  translation(deckId: string, slideId: string) {
    const deck = this.get(deckId);
    const slide = deck.slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    return translationStatus(deck, slide);
  }

  encodeNative(id: string) {
    const deck = this.get(id);
    return encodeNativeDeck(deck, (deck.assets ?? []).map((asset) => this.store.asset(asset)));
  }

  async exportDeck(input: unknown): Promise<LocalExport> {
    const parsed = exportRequestSchema.safeParse(input);
    if (!parsed.success) throw new StudioError('invalid', 'Invalid export request.');
    const options = parsed.data;
    const deck = this.getRevision(options.deckId, options.expectedRevision);
    const locale = options.locale ?? deck.sourceLocale ?? 'en-US';
    const selected = new Set(options.slideIds);
    if (selected.size !== (options.slideIds?.length ?? 0)) throw new StudioError('invalid', 'Export selection has duplicate slides.');
    const included = deck.slides.filter((slide) => !slide.trashed && (options.includeHidden || !slide.hidden) &&
      (selected.size === 0 || selected.has(slide.id)));
    if (!included.length || (selected.size > 0 && selected.size !== included.length)) {
      throw new StudioError('invalid', 'The export includes unavailable or hidden slides.');
    }
    const descriptor = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    const resolve = (hash: string) => {
      const matched = descriptor.get(hash);
      return matched ? this.store.asset(matched) : undefined;
    };
    const views = included.map((source) => {
      const slide = localizedSlide(deck, source, locale);
      const scene = compileSlide(slide, undefined, locale);
      const svg = this.render(deck, slide, undefined, locale, scene);
      const stages = slide.motion?.stages.filter(({ trigger }) => trigger === 'onClick').length ?? 0;
      const frames = options.format === 'html' && slide.motion
        ? Array.from({ length: stages + 1 }, (_, index) => this.renderPresentationStage(deck, slide, index, locale))
        : [];
      return { slide, scene, svg, frames };
    });
    return exportScenes(deck, views, options, resolve);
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

  async importPptx(bytes: Buffer) {
    const { deck, assets, report } = await readPptxDeck(bytes);
    const fingerprint = 'pptx-' + createHash('sha256').update(bytes).digest('hex');
    return { deck: this.commitImport(deck, assets, fingerprint), report };
  }

  private commitImport(deck: Deck, assets: readonly AssetBlob[], fingerprint: string) {
    for (const slide of deck.slides) if (slide.motion) this.validateMotion(slide.motion, slide);
    return this.store.transaction(() => {
      const existing = this.store.receipt(fingerprint);
      if (existing?.fingerprint === fingerprint) return existing.deck;
      if (this.store.get(deck.id) || existing) throw new StudioError('conflict', 'A deck with this identity already exists.');
      this.store.saveAssets(assets);
      this.store.append(deck, fingerprint, fingerprint, { cursor: deck.revision, parent: null, redo: null });
      return deck;
    });
  }

  private validateMotion(motion: unknown, slide: Slide) {
    try {
      const targets = new Set(motionTargets);
      for (const item of slide.items ?? []) targets.add('item:' + item.id);
      for (const shape of slide.shapes ?? []) targets.add('shape:' + shape.id);
      return planTimeline(motion, targets);
    } catch (error) {
      if (!(error instanceof MotionError)) throw error;
      throw new StudioError('invalid', error.message);
    }
  }

  startPresentation(input: unknown) {
    const request = presentationRequestSchema.safeParse(input);
    if (!request.success) throw new StudioError('invalid', 'Invalid presentation request.');
    const { deckId, expectedRevision, slideId } = request.data;
    const deck = this.get(deckId);
    if (deck.revision !== expectedRevision) throw new StudioError('conflict', 'Reopen the editor to present its current revision.');
    return this.presentations.create(deck, slideId);
  }

  presentationSvg(token: string) {
    const { deck, slide, stage, screen } = this.presentations.audienceFrame(token);
    if (screen !== 'slide') {
      return renderSvg({ width: 1920, height: 1080, background: screen === 'black' ? '#000000' : '#ffffff', title: '', marks: [] });
    }
    return this.renderPresentationStage(deck, slide, stage);
  }

  presenterPreview(session: string, id: string) {
    const { deck, slide, stage } = this.presentations.hostFrame(session, id);
    return this.renderPresentationStage(deck, slide, stage);
  }

  private renderPresentationStage(deck: Deck, slide: Slide, count: number, locale?: LocaleTag) {
    if (!slide.motion) return this.render(deck, slide, undefined, locale);
    const plan = this.validateMotion(slide.motion, slide);
    let timeMs = plan.reduce((max, { anchor, offset, span }) =>
      anchor.trigger === 'onClick' ? max : Math.max(max, (anchor.timeMs ?? 0) + offset + span), 0);
    const starts = new Map<string, number>();
    const active = slide.motion.stages.filter(({ trigger }) => trigger === 'onClick').slice(0, count);
    for (const { id } of active) {
      timeMs += 1;
      starts.set(id, timeMs);
      timeMs += plan.reduce((max, { anchor, offset, span }) => anchor.id === id ? Math.max(max, offset + span) : max, 0);
    }
    return this.render(deck, slide, evaluateTimeline(plan, timeMs, starts), locale);
  }

  slideSvg(deckId: string, slideId: string, frame?: { timeMs: number; reduced: boolean }, locale?: LocaleTag) {
    const deck = this.get(deckId);
    return this.revisionSvg(deck, slideId, frame, locale);
  }

  revisionSvg(deck: Deck, slideId: string, frame?: { timeMs: number; reduced: boolean }, locale?: LocaleTag) {
    const slide = deck.slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    const animated = slide.motion && frame
      ? evaluateTimeline(this.validateMotion(slide.motion, slide), frame.timeMs, new Map(), frame.reduced ? 'reduced' : 'full')
      : undefined;
    return this.render(deck, localizedSlide(deck, slide, locale), animated, locale);
  }

  private render(deck: Deck, slide: Slide, animated?: ReturnType<typeof evaluateTimeline>, locale?: LocaleTag, scene = compileSlide(slide, undefined, locale ?? deck.sourceLocale)) {
    const images = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    return renderSvg(scene, (sha256) => {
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
