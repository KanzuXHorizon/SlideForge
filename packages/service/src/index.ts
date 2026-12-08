import { createHash, randomUUID } from 'node:crypto';
import { prepareImage, ImageError } from '@slideforge/assets';
import { artDirectionForGenre, resolveSlideTheme, slideThemeList } from '@slideforge/design-tokens';
import { commandSchema, flowchartRouteTarget, deckSchema, evaluateReportClaim, exportRequestSchema, presentationRequestSchema, stackItemRange, StudioError } from '@slideforge/contracts';
import type { AssetBlob, Command, Deck, HistoryState, LocaleTag, LocalExport, PresentationGenre, Slide, SlideCommand, TemplateChoice } from '@slideforge/contracts';
import { encodeNativeDeck, exportScenes, rasterizeSvgs } from '@slideforge/exporter';
import { ArchiveError, readNativeBundle, readPptxDeck, readRawDeck } from '@slideforge/importer';
import type { RawImportMode } from '@slideforge/importer';
import { planSlide } from '@slideforge/layout';
import { editDeck, newDeck, prepareReportRefresh } from '@slideforge/model';
import { evaluateTimeline, MotionError, pathPoint, planTimeline, presentationStage, transitionPlayback } from '@slideforge/motion';
import { auditDeckPreflight, buildFingerprint, critiqueSlideDesign, measureSceneGeometry, validateSlideQuality } from '@slideforge/quality';
import type { CompositionFingerprint, CritiqueIssue } from '@slideforge/quality';
import { renderInteractiveSvg, renderSharedTransitionSvg, renderSvg, renderTransitionSvg } from '@slideforge/renderer';
import type { SvgPlayback } from '@slideforge/renderer';
import { inspectTextGeometry, type Scene } from '@slideforge/scene';
import { DeckStore } from '@slideforge/storage';
import { describeTemplate, sampleSlideForTemplate, templateRegistry } from '@slideforge/templates';
import { iconCount, searchIcons as searchLucideIcons, validateChartData, validateTimelineData } from '@slideforge/visuals';
import { Artifacts } from './artifacts.js';
import { choreographSlideScene, type ChoreographyStyle } from './choreography.js';
import { compileSlide, type CompileContext } from './compile.js';
import { JobManager } from './jobs.js';
import { localizationAuditIssues, localizedSlide, translationStatus, validateTranslation } from './localization.js';
import { Presentations } from './presentation.js';

const motionTargets = new Set([
  'title', 'body', 'chart', 'artwork', 'diagram', 'table', 'kpi', 'widget',
  'calculator', 'calendar', 'kanban', 'tasks', 'equation', 'code', 'research',
  'citations', 'bilingual', 'poster', 'quote',
]);

export { ImageError, StudioError, ArchiveError };
export type { ChoreographyStyle };
export { maxImageBytes } from '@slideforge/assets';
export { localeTagSchema } from '@slideforge/contracts';
export { writeDatabaseSnapshot } from '@slideforge/storage';
export { maxArchiveBytes } from '@slideforge/importer';

function chartCritiqueIssues(slide: Slide): CritiqueIssue[] {
  return [...validateChartData(slide), ...validateTimelineData(slide)]
    .map((issue) => ({ ...issue, category: 'communication', severity: 'error' }));
}

function inspectSceneQuality(slide: Slide, scene: Scene) {
  const quality = validateSlideQuality(slide, scene);
  const chart = [...validateChartData(slide), ...validateTimelineData(slide)];
  return { ok: quality.ok && chart.length === 0, diagnostics: [...quality.diagnostics, ...chart] };
}

function deterministicUuid(seed: string) {
  const bytes = createHash('sha256').update(seed).digest('hex');
  return [bytes.slice(0, 8), bytes.slice(8, 12), '5' + bytes.slice(13, 16), '8' + bytes.slice(17, 20), bytes.slice(20, 32)].join('-');
}

function slideAssetHashes(slide: Slide) {
  return [
    slide.visualData?.mediaMeta?.assetSha256,
    ...(slide.items ?? []).map((it) => it.imageAssetSha256),
    ...(slide.shapes ?? []).map(({ assetSha256 }) => assetSha256),
    ...(slide.reference?.images ?? []),
  ].filter((hash): hash is string => hash !== undefined);
}

class ReportLayoutError extends StudioError {
  constructor(readonly slideId: string) {
    super('invalid', 'The proposed report data exceeds the available slide layout.');
  }
}

export class Studio {
  private readonly store: DeckStore;
  private readonly localAssets = new Map<string, AssetBlob['descriptor']>();
  readonly presentations = new Presentations();
  readonly artifacts = new Artifacts();
  readonly jobs = new JobManager();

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
    } else if (first?.operation === 'duplicateDeck') {
      if (command.operation === 'batch_commands' && command.commands.length !== 1) {
        throw new StudioError('invalid', 'duplicateDeck must run as a standalone command.');
      }
      if (this.store.get(first.newDeckId)) throw new StudioError('conflict', 'Target deck identity is already in use.');
      const cloned: Deck = { ...structuredClone(current), id: first.newDeckId, revision: 1, title: first.title ?? `${current.title} (Copy)`.slice(0, 100) };
      this.store.append(cloned, command.requestId, fingerprint, { cursor: 1, parent: null, redo: null });
      return cloned;
    } else if (command.operation === 'restoreRevision') {
      deck = this.getRevision(id, command.revision);
    } else {
      deck = this.applyBatch(current, command.commands as SlideCommand[], command.requestId);
    }
    deck = { ...deck, revision };
    this.store.append(deck, command.requestId, fingerprint, history);
    return deck;
  }

  private applyCrossDeckCopy(current: Deck, copy: Extract<SlideCommand, { operation: 'copySlidesAcrossDecks' }>, requestId: string, index: number): Deck {
    const deck = structuredClone(current);
    const assets = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    const slideIds = new Set(deck.slides.map(({ id }) => id));
    if (deck.trashed) throw new StudioError('conflict', 'Restore the destination presentation before copying slides.');
    const source = this.get(copy.sourceDeckId);
    if (source.trashed) throw new StudioError('conflict', 'Restore the source presentation before copying slides.');
    if (copy.sourceRevision !== undefined && source.revision !== copy.sourceRevision) {
      throw new StudioError('conflict', 'The source presentation changed. Reopen it before copying slides.');
    }
    if (new Set(copy.slideIds).size !== copy.slideIds.length) throw new StudioError('invalid', 'Copy each source slide once per selection.');
    if (deck.slides.length + copy.slideIds.length > 200) throw new StudioError('conflict', 'This presentation has reached its 200-slide limit.');
    const after = copy.afterId ? deck.slides.findIndex(({ id, trashed }) => id === copy.afterId && !trashed) : deck.slides.length - 1;
    if (after < 0) throw new StudioError('missing', 'Insertion position was not found.');
    const sourceSlides = new Map(source.slides.filter(({ trashed }) => !trashed).map((slide) => [slide.id, slide]));
    const sourceAssets = new Map((source.assets ?? []).map((asset) => [asset.sha256, asset]));
    const slides = copy.slideIds.map((id) => {
      const slide = sourceSlides.get(id);
      if (!slide) throw new StudioError('missing', 'Source slide not found for cross-deck copy.');
      const newId = deterministicUuid(`${requestId}:${index}:${source.id}:${id}`);
      if (slideIds.has(newId)) throw new StudioError('conflict', 'A copied slide identity is already in use.');
      slideIds.add(newId);
      for (const hash of slideAssetHashes(slide)) {
        if (assets.has(hash)) continue;
        const descriptor = sourceAssets.get(hash);
        if (!descriptor) throw new StudioError('missing', 'An asset referenced by the source slide is unavailable.');
        assets.set(hash, descriptor);
      }
      return { ...structuredClone(slide), id: newId };
    });
    deck.slides.splice(after + 1, 0, ...slides);
    if (assets.size > 300) throw new StudioError('conflict', 'This presentation has reached its 300-asset limit.');
    if (assets.size > (deck.assets?.length ?? 0)) deck.assets = [...assets.values()];
    return deck;
  }

  private applyBatch(current: Deck, commands: ReadonlyArray<SlideCommand>, requestId: string) {
    if (commands.length !== 1 && commands.some(({ operation }) => operation === 'updateReportSource')) {
      throw new StudioError('invalid', 'Update a report source as a standalone command.');
    }
    let deck = current;
    let copyIndex = 0;
    const attachDeckAssets = (target: Deck) => {
      const assets = new Map((target.assets ?? []).map((asset) => [asset.sha256, asset]));
      const attachLocal = (hash?: string) => {
        const asset = hash && this.findWorkspaceAsset(hash);
        if (asset && !assets.has(asset.sha256)) assets.set(asset.sha256, asset);
      };
      attachLocal(target.theme?.brand?.primaryLogoSha256);
      attachLocal(target.theme?.brand?.darkLogoSha256);
      for (const slide of target.slides) slideAssetHashes(slide).forEach(attachLocal);
      if (assets.size > 300) throw new StudioError('conflict', 'This presentation has reached its 300-asset limit.');
      if (assets.size > (target.assets?.length ?? 0)) target.assets = [...assets.values()];
    };
    const pending: SlideCommand[] = [];
    const flushEditDeck = () => {
      if (!pending.length) return;
      deck = editDeck(deck, pending.splice(0, pending.length));
      attachDeckAssets(deck);
    };
    for (const command of commands) {
      if (command.operation === 'copySlidesAcrossDecks') {
        flushEditDeck();
        deck = this.applyCrossDeckCopy(deck, command, requestId, copyIndex++);
        attachDeckAssets(deck);
        continue;
      }
      if (command.operation === 'autoChoreograph') {
        flushEditDeck();
        const slide = deck.slides.find(({ id }) => id === command.slideId);
        if (!slide) throw new StudioError('missing', 'Slide not found.');
        if (slide.trashed) throw new StudioError('conflict', 'Restore the slide before editing it.');
        if (command.style && command.preset && command.style !== command.preset) {
          throw new StudioError('invalid', 'Specify style or preset, not conflicting values.');
        }
        const style = command.style ?? command.preset ?? 'cinema';
        const motion = this.choreographDraftSlide(
          slide,
          deck.sourceLocale ?? 'en-US',
          deck.theme,
          this.slideContext(deck, slide),
          { style, trigger: command.trigger, staggerMs: command.staggerMs, packetRepeat: command.packetRepeat },
        );
        const motionCommands: SlideCommand[] = [{ operation: 'updateMotion', slideId: command.slideId, motion }];
        if (command.transition) {
          motionCommands.push({ operation: 'setTransition', slideId: command.slideId, transition: command.transition });
        }
        deck = editDeck(deck, motionCommands);
        continue;
      }
      pending.push(command);
    }
    flushEditDeck();
    this.validateBatchEdits(deck, commands);
    return deck;
  }

  private validateBatchEdits(deck: Deck, batch: ReadonlyArray<SlideCommand>) {
    const theme = resolveSlideTheme(deck.theme);
    const sourceLocale = deck.sourceLocale ?? 'en-US';
    for (const item of batch) {
      if (item.operation === 'replaceAsset' &&
        !deck.assets?.some(({ sha256 }) => sha256 === item.assetSha256) && !this.findWorkspaceAsset(item.assetSha256)) {
        throw new StudioError('missing', 'Replacement image not found.');
      }
      if (item.operation !== 'reviewTranslation') continue;
      const candidate = deck.slides.find(({ id }) => id === item.slideId)!;
      validateTranslation(deck, candidate, item.locale, item.translation);
      if (item.translation.status === 'approved') {
        const localized = localizedSlide(deck, candidate, item.locale);
        const layout = planSlide(localized, theme.displayFont);
        if (!layout.canFit || inspectTextGeometry(compileSlide(localized, layout, item.locale, deck.theme, this.slideContext(deck, candidate))).length) {
          throw new StudioError('invalid', 'The approved translation exceeds the slide layout. Keep it as a draft and revise it.');
        }
      }
    }
    const layoutChecks = new Set(['updateText', 'updateDataset', 'createDataset', 'switchTemplate', 'setSlideLayout', 'updateSmartItems', 'updateSlide', 'updateVisualData', 'updateTable']);
    const motionChecks = new Set(['updateMotion', 'autoChoreograph', 'addMotionTrack', 'updateKeyframes', 'removeMotionTrack', 'updateSmartItems']);
    const changed = new Set(batch.filter((item): item is SlideCommand & { slideId: string } =>
      'slideId' in item && layoutChecks.has(item.operation)).map(({ slideId }) => slideId));
    for (const command of batch) {
      if (command.operation === 'updateReportSource') command.source.bindings.forEach(({ slideId }) => changed.add(slideId));
      if (command.operation === 'reviewReportClaim' && command.decision.kind === 'correct') {
        const claim = deck.reportSources?.find(({ id }) => id === command.sourceId)?.claim;
        if (claim) changed.add(claim.slideId);
      }
    }
    const affected = new Set(batch.filter((item): item is SlideCommand & { slideId: string } =>
      'slideId' in item && motionChecks.has(item.operation)).map(({ slideId }) => slideId));
    for (const slide of deck.slides) if (slide.motion && affected.has(slide.id)) this.validateMotion(slide.motion, slide);
    const overflow = deck.slides.find((slide) => {
      if (!changed.has(slide.id)) return false;
      const localized = localizedSlide(deck, slide, sourceLocale);
      const plan = planSlide(localized, theme.displayFont);
      return !plan.canFit || inspectTextGeometry(compileSlide(localized, plan, sourceLocale, deck.theme, this.slideContext(deck, slide))).length > 0;
    });
    if (overflow) {
      if (batch[0]?.operation === 'updateReportSource') throw new ReportLayoutError(overflow.id);
      throw new StudioError('invalid', 'The content exceeds the available layout. Shorten the text or remove extra line breaks.');
    }
  }

  previewCommands(input: unknown, options: { renderSlideId?: string; locale?: LocaleTag; scope?: 'slide' | 'deck' } = {}) {
    const parsed = commandSchema.safeParse(input);
    if (!parsed.success || parsed.data.operation !== 'batch_commands') {
      throw new StudioError('invalid', 'Provide a valid batch_commands payload to preview.');
    }
    const command = parsed.data;
    const current = this.get(command.deckId);
    if (current.revision !== command.expectedRevision) {
      throw new StudioError('conflict', 'This presentation changed. Reopen the saved revision before previewing.');
    }
    const batch = command.commands.filter((c): c is SlideCommand => c.operation !== 'undo' && c.operation !== 'redo');
    const refresh = batch.length === 1 && batch[0]?.operation === 'updateReportSource' ? batch[0] : undefined;
    const reportRefresh = refresh && prepareReportRefresh(current, refresh.source).result;
    const summary = { deckId: current.id, expectedRevision: current.revision, reportRefresh };
    if (reportRefresh?.issues.length) return { ...summary, slides: [] };
    let previewDeck: Deck;
    try {
      previewDeck = this.applyBatch(current, batch, command.requestId);
    } catch (error) {
      if (!reportRefresh || !(error instanceof ReportLayoutError)) throw error;
      reportRefresh.issues.push({ code: 'layout', slideId: error.slideId });
      return { ...summary, slides: [] };
    }
    const visible = previewDeck.slides.filter((slide) => !slide.trashed);
    const requested = visible.find(({ id }) => id === options.renderSlideId);
    if (options.renderSlideId && !requested) {
      throw new StudioError('missing', 'The preview slide was not found in the proposed deck.');
    }
    if (options.scope === 'slide' && !requested) throw new StudioError('invalid', 'Select a slide to preview.');
    const locale = options.locale ?? previewDeck.sourceLocale ?? 'en-US';
    let renderedPreview: { slideId: string; locale: LocaleTag; svg: string } | undefined;
    const reportSlideIds = reportRefresh && new Set([
      ...reportRefresh.impacts.map(({ slideId }) => slideId), reportRefresh.claim?.slideId, options.renderSlideId,
    ]);
    const previews = options.scope === 'slide' && requested ? [requested] : visible.filter(({ id }) => !reportSlideIds || reportSlideIds.has(id));
    const slides = previews.map((source) => {
      const slide = localizedSlide(previewDeck, source, locale);
      const scene = compileSlide(slide, undefined, locale, previewDeck.theme, this.slideContext(previewDeck, source));
      const svg = this.render(previewDeck, slide, undefined, locale, scene);
      if (slide.id === options.renderSlideId) renderedPreview = { slideId: slide.id, locale, svg };
      return {
        slideId: slide.id,
        quality: inspectSceneQuality(slide, scene),
        renderSha256: createHash('sha256').update(svg).digest('hex'),
        ...(slide.id === options.renderSlideId && { critique: critiqueSlideDesign(slide, scene, [], locale) }),
      };
    });
    return { ...summary, slides, ...(renderedPreview && { renderedPreview }) };
  }

  async rasterizePreview(svg: string) {
    const images = await rasterizeSvgs([{ key: 'preview', svg, width: 1920, height: 1080 }], 1);
    const png = images.get('preview');
    if (!png) throw new StudioError('invalid', 'The preview could not be rendered.');
    return png;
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

  purgeDeck(deckId: string, expectedRevision: number): { id: string; purged: true } {
    return this.store.transaction(() => {
      const current = this.get(deckId);
      if (current.revision !== expectedRevision) {
        throw new StudioError('conflict', 'This presentation changed. Reopen the trash view before permanently deleting it.');
      }
      if (!current.trashed) {
        throw new StudioError('conflict', 'Move the presentation to trash before permanently deleting it.');
      }
      this.store.purge(deckId);
      return { id: deckId, purged: true };
    });
  }

  list(filter?: { includeTrashed?: boolean; folder?: string; search?: string; trashedOnly?: boolean }) {
    const items = this.store.list();
    if (!filter) {
      return items.filter(({ id }) => !this.store.get(id)?.trashed);
    }
    const q = filter.search?.toLocaleLowerCase();
    return items.filter((summary) => {
      const full = this.store.get(summary.id);
      if (filter.trashedOnly ? !full?.trashed : !filter.includeTrashed && full?.trashed) return false;
      if (filter.folder !== undefined && (full?.folder ?? '') !== filter.folder) return false;
      if (q && !summary.title.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }

  listTemplates() {
    return templateRegistry.map(({ id, label, maxItems, capability, role }) => {
      const supportedLayouts = describeTemplate(id).supportedLayouts ?? ['default'];
      const itemLimitsByLayout = id === 'stackDiagram'
        ? Object.fromEntries(supportedLayouts.map((layout) => [layout, stackItemRange(layout).max]))
        : undefined;
      return { id, label, maxItems, capability, role, supportedLayouts, itemLimitsByLayout };
    });
  }

  getTemplate(id: TemplateChoice['id']) {
    return describeTemplate(id);
  }

  getTemplateExamples(id: TemplateChoice['id'], locale: LocaleTag = 'en-US') {
    const slide = sampleSlideForTemplate(id, locale);
    const svg = renderSvg(compileSlide(slide, undefined, locale));
    return { template: describeTemplate(id), slide, svg };
  }

  listThemes(deckId?: string) {
    const custom = deckId ? (this.get(deckId).theme ? [this.get(deckId).theme!] : []) : [];
    const seen = new Set(slideThemeList.map((t) => t.id as string));
    const extras = custom.filter((t) => !seen.has(t.id));
    return [...slideThemeList, ...extras];
  }

  listAssets(deckId?: string) {
    if (deckId) return this.get(deckId).assets ?? [];
    const seen = new Map<string, AssetBlob['descriptor']>(this.localAssets);
    for (const { id } of this.store.list()) {
      for (const asset of this.store.get(id)?.assets ?? []) seen.set(asset.sha256, asset);
    }
    return [...seen.values()];
  }

  searchIcons(query = '', limit = 20, locale: LocaleTag = 'en-US') {
    const capped = Math.max(1, Math.min(limit, 50));
    return searchLucideIcons(query, locale, capped);
  }

  iconCount() {
    return iconCount;
  }

  importLocalAsset(bytes: Buffer) {
    try {
      const prepared = prepareImage(bytes, 'user-local');
      this.store.saveAssets([prepared]);
      this.localAssets.set(prepared.descriptor.sha256, prepared.descriptor);
      return prepared.descriptor;
    } catch (error) {
      if (error instanceof ImageError) throw new StudioError('invalid', error.message);
      throw error;
    }
  }

  slideContext(deck: Deck, slide: Slide): CompileContext {
    const visible = deck.slides.filter((s) => !s.trashed && !s.hidden);
    const index = visible.findIndex((s) => s.id === slide.id);
    const binding = deck.reportSources?.flatMap(({ bindings }) => bindings).find(
      (item) => item.kind === 'kpi' && item.slideId === slide.id,
    );
    const assetDimensions = new Map<string, { width: number; height: number }>();
    for (const [sha, asset] of this.localAssets) {
      assetDimensions.set(sha, { width: asset.width, height: asset.height });
    }
    for (const asset of deck.assets ?? []) {
      assetDimensions.set(asset.sha256, { width: asset.width, height: asset.height });
    }
    for (const hash of slideAssetHashes(slide)) {
      if (assetDimensions.has(hash)) continue;
      const found = this.findWorkspaceAsset(hash);
      if (found) assetDimensions.set(hash, { width: found.width, height: found.height });
    }
    return {
      index: index >= 0 ? index : 0,
      total: visible.length || 1,
      brand: deck.theme?.brand,
      master: deck.theme?.master,
      reportKpi: binding?.kind === 'kpi' ? binding.statId : undefined,
      ...(assetDimensions.size ? { assetDimensions } : {}),
    };
  }

  inspectQuality(slide: Slide, locale: LocaleTag = 'en-US', deckTheme?: Deck['theme'], context?: CompileContext) {
    const scene = compileSlide(slide, undefined, locale, deckTheme, context);
    return inspectSceneQuality(slide, scene);
  }

  validateDeck(deckId: string, revision?: number, locales?: LocaleTag[]) {
    const deck = revision === undefined ? this.get(deckId) : this.getRevision(deckId, revision);
    const langs = locales?.length ? locales : [deck.sourceLocale ?? 'en-US'];
    const slides = deck.slides.filter((s) => !s.trashed).flatMap((slide) =>
      langs.map((locale) => {
        const localized = localizedSlide(deck, slide, locale);
        return { slideId: slide.id, locale, ...this.inspectQuality(localized, locale, deck.theme, this.slideContext(deck, slide)) };
      }),
    );
    return { deckId: deck.id, revision: deck.revision, ok: slides.every((s) => s.ok), slides };
  }

  validateSlide(deckId: string, slideId: string, locale?: LocaleTag, revision?: number) {
    const deck = revision === undefined ? this.get(deckId) : this.getRevision(deckId, revision);
    const slide = deck.slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    const lang = locale ?? deck.sourceLocale ?? 'en-US';
    const localized = localizedSlide(deck, slide, lang);
    const scene = compileSlide(localized, undefined, lang, deck.theme, this.slideContext(deck, slide));
    const quality = validateSlideQuality(localized, scene);
    const chartIssues = chartCritiqueIssues(localized);
    const critique = critiqueSlideDesign(localized, scene, [...localizationAuditIssues(deck, slide, lang), ...chartIssues], lang);
    return {
      deckId, slideId, revision: deck.revision, locale: lang,
      ok: quality.ok && chartIssues.length === 0,
      diagnostics: [...quality.diagnostics, ...chartIssues.map(({ code, message }) => ({ code, message }))],
      critique,
    };
  }

  critiqueSlide(deckId: string, slideId: string, locale?: LocaleTag) {
    return this.validateSlide(deckId, slideId, locale).critique;
  }

  preflightDeck(deckId: string, revision?: number, locale?: LocaleTag) {
    const deck = revision === undefined ? this.get(deckId) : this.getRevision(deckId, revision);
    const lang = locale ?? deck.sourceLocale ?? 'en-US';
    const compiled = deck.slides
      .filter((s) => !s.trashed && !s.hidden)
      .map((slide) => {
        const localized = localizedSlide(deck, slide, lang);
        return {
          slide: localized,
          scene: compileSlide(localized, undefined, lang, deck.theme, this.slideContext(deck, slide)),
          issues: [...localizationAuditIssues(deck, slide, lang), ...chartCritiqueIssues(localized)],
        };
      });
    return auditDeckPreflight(deck, compiled, lang);
  }

  resolveArtDirection(genre: PresentationGenre) {
    const dir = artDirectionForGenre(genre);
    const theme = resolveSlideTheme({ id: dir.themeId });
    return { ...dir, themeName: theme.name };
  }

  evaluateDraftSlide(
    slide: Slide,
    locale: LocaleTag,
    deckTheme?: Deck['theme'],
    context?: CompileContext,
  ): {
    ok: boolean;
    issue?: string;
    renderSha256?: string;
    blockingCount: number;
    warningCount: number;
    visualWeight: CompositionFingerprint['visualWeight'];
    contentCoverage: number;
    whitespaceRatio: number;
    bottomVoidRatio: number;
    candidateScore: number;
  } {
    const [dataIssue] = [...validateChartData(slide), ...validateTimelineData(slide)];
    if (dataIssue) {
      return {
        ok: false,
        issue: dataIssue.code,
        blockingCount: 1,
        warningCount: 0,
        visualWeight: 'text-dominant',
        contentCoverage: 0,
        whitespaceRatio: 1,
        bottomVoidRatio: 1,
        candidateScore: -1000,
      };
    }
    const theme = resolveSlideTheme(deckTheme);
    const plan = planSlide(slide, theme.displayFont);
    const scene = compileSlide(slide, plan, locale, deckTheme, context);
    const textOverflows = inspectTextGeometry(scene);
    const hasTruncated = scene.marks.some((mark) => mark.kind === 'text' && mark.truncated);
    const critique = critiqueSlideDesign(slide, scene, chartCritiqueIssues(slide), locale);
    const fingerprint = buildFingerprint(slide, scene);
    const geometry = measureSceneGeometry(scene);

    let blockingCount = critique.issues.filter((d) => d.severity === 'error').length;
    let issue: string | undefined;
    if (!plan.canFit || textOverflows.length > 0) {
      blockingCount = Math.max(blockingCount, 1);
      issue = 'LAYOUT_OVERFLOW';
    } else if (hasTruncated) {
      blockingCount = Math.max(blockingCount, 1);
      issue = 'TRUNCATED_VISUAL_TEXT';
    } else if (blockingCount > 0) {
      issue = critique.issues.find((d) => d.severity === 'error')?.code;
    }

    const warningCount = critique.issues.filter((d) => d.severity === 'warning').length;
    const cov = geometry.contentCoverage;
    const coverageTerm = cov < 0.25
      ? -(0.25 - cov) * 40
      : cov > 0.72
        ? -(cov - 0.72) * 35
        : 6 - Math.abs(cov - 0.45) * 12;
    const tplId = slide.template?.id ?? 'standard';
    const sparseAllowed = tplId === 'title' || tplId === 'cover' || tplId === 'section' || tplId === 'headline2' || slide.layout === 'manifesto';
    const bottomVoidPenalty = sparseAllowed ? 0 : Math.max(0, geometry.bottomVoidRatio - 0.42) * 20;

    if (blockingCount > 0) {
      return {
        ok: false,
        issue,
        blockingCount,
        warningCount,
        visualWeight: fingerprint.visualWeight,
        contentCoverage: geometry.contentCoverage,
        whitespaceRatio: geometry.whitespaceRatio,
        bottomVoidRatio: geometry.bottomVoidRatio,
        candidateScore: Number((-1000 * blockingCount - warningCount * 12 + coverageTerm - bottomVoidPenalty).toFixed(2)),
      };
    }

    const renderSha256 = createHash('sha256').update(renderSvg(scene)).digest('hex');
    const candidateScore = Number((100 - warningCount * 12 + coverageTerm - bottomVoidPenalty).toFixed(2));
    return {
      ok: true,
      renderSha256,
      blockingCount: 0,
      warningCount,
      visualWeight: fingerprint.visualWeight,
      contentCoverage: geometry.contentCoverage,
      whitespaceRatio: geometry.whitespaceRatio,
      bottomVoidRatio: geometry.bottomVoidRatio,
      candidateScore,
    };
  }

  checkDraftSlide(slide: Slide, locale: LocaleTag, deckTheme?: Deck['theme']): { renderSha256?: string; issue?: string } {
    const [chartIssue] = [...validateChartData(slide), ...validateTimelineData(slide)];
    if (chartIssue) return { issue: chartIssue.code };
    const theme = resolveSlideTheme(deckTheme);
    const plan = planSlide(slide, theme.displayFont);
    const scene = compileSlide(slide, plan, locale, deckTheme);
    if (!plan.canFit || inspectTextGeometry(scene).length > 0) return { issue: 'LAYOUT_OVERFLOW' };
    if (scene.marks.some((mark) => mark.kind === 'text' && mark.truncated)) return { issue: 'TRUNCATED_VISUAL_TEXT' };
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
      if (deck.slides.some((slide) => !this.checkDraftSlide(slide, deck.sourceLocale ?? 'en-US', deck.theme).renderSha256)) {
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

  async createBackupArtifact(deckId: string, revision?: number): Promise<LocalExport> {
    const deck = revision === undefined ? this.get(deckId) : this.getRevision(deckId, revision);
    const bytes = await encodeNativeDeck(deck, (deck.assets ?? []).map((asset) => this.store.asset(asset)));
    return {
      bytes,
      extension: 'slideforge',
      mimeType: 'application/vnd.slideforge+zip',
      fidelity: {
        format: 'slideforge',
        revision: deck.revision,
        locale: deck.sourceLocale ?? 'en-US',
        slides: deck.slides.map((s) => ({ id: s.id, frames: 1 })),
        notesIncluded: true,
        diagnostics: [],
      },
    };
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
    for (const source of deck.reportSources ?? []) {
      if (deck.acknowledgedReportClaims?.includes(source.id) || !included.some(({ id }) => id === source.claim?.slideId)) continue;
      const claim = evaluateReportClaim(source);
      if (claim && claim.status !== 'consistent') throw new StudioError('conflict', 'Review the linked report conclusion before exporting this revision.');
    }
    const descriptor = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    const resolve = (hash: string) => {
      const matched = descriptor.get(hash);
      return matched ? this.store.asset(matched) : undefined;
    };
    const resolveImage = (sha256: string) => {
      const matched = descriptor.get(sha256) ?? this.findWorkspaceAsset(sha256);
      if (!matched) return undefined;
      const { bytes } = this.store.asset(matched);
      return { mime: matched.mime, base64: Buffer.from(bytes).toString('base64') };
    };
    const views = included.map((source, index) => {
      const slide = localizedSlide(deck, source, locale);
      const scene = compileSlide(slide, undefined, locale, deck.theme, this.slideContext(deck, source));
      const svg = this.render(deck, slide, undefined, locale, scene);
      const stages = slide.motion?.stages.filter(({ trigger }) => trigger === 'onClick').length ?? 0;
      const frames = options.format === 'html' && slide.motion
        ? Array.from({ length: stages + 1 }, (_, index) => this.renderPresentationStage(deck, slide, index, locale, true))
        : [];
      const interactiveSvg = options.format === 'html' && slide.motion
        ? renderInteractiveSvg(scene, resolveImage)
        : undefined;
      const waapi = options.format === 'html' && slide.motion
        ? this.buildWaapiSpec(slide)
        : undefined;
      const transition = options.format === 'html' && index > 0 ? transitionPlayback(slide.transition) : undefined;
      const before = included[index - 1];
      const sharedTransition = transition && before && slide.transition?.type === 'morph' && !slide.motion && !before.motion
        ? renderSharedTransitionSvg(
          compileSlide(localizedSlide(deck, before, locale), undefined, locale, deck.theme, this.slideContext(deck, before)),
          scene, slide.transition.sharedKeys ?? [], transition, resolveImage,
        )
        : undefined;
      return {
        slide, scene, svg, frames,
        ...(interactiveSvg ? { interactiveSvg } : {}),
        ...(waapi ? { waapi } : {}),
        ...(transition ? { transitionPlayback: transition } : {}),
        ...(sharedTransition ? { sharedTransition } : {}),
      };
    });
    return exportScenes(deck, views, options, resolve);
  }

  private buildWaapiSpec(slide: Slide) {
    if (!slide.motion?.tracks.length) return undefined;
    const supported = new Set([
      'opacity', 'translateX', 'translateY', 'scaleX', 'scaleY', 'rotationDeg',
      'strokeProgress', 'clipProgress', 'progress',
    ]);
    if (!slide.motion.tracks.every((t) => supported.has(t.property) || Boolean(t.pathPoints && t.pathPoints.length >= 2))) {
      return undefined;
    }
    const plan = this.validateMotion(slide.motion, slide);
    const toCssEasing = (e: Slide['motion'] extends infer M ? M extends { tracks: Array<{ easing: infer E }> } ? E : never : never) =>
      typeof e === 'string' ? e : `cubic-bezier(${e.x1},${e.y1},${e.x2},${e.y2})`;
    const isVerticalGrow = slide.template?.id === 'chart_column' || slide.template?.id === 'compare_vertical_bars';
    const clipCss = (val: number) => {
      const pct = Number(((1 - Math.max(0, Math.min(1, val))) * 100).toFixed(2));
      return isVerticalGrow ? `inset(${pct}% 0 0 0)` : `inset(0 ${pct}% 0 0)`;
    };
    const packetTargets = new Set(slide.motion.tracks.filter((t) => t.pathPoints?.length && t.targetId.startsWith('diagram:packet:')).map((t) => t.targetId));
    const clipTargets = new Set(slide.motion.tracks.filter((t) => t.property === 'clipProgress' || (t.property === 'progress' && !t.pathPoints?.length)).map((t) => t.targetId));
    const strokeTargets = new Set(slide.motion.tracks.filter((t) => t.property === 'strokeProgress').map((t) => t.targetId));

    const toStyles = (values: ReturnType<typeof evaluateTimeline>) => {
      const out: Record<string, { opacity?: number; transform?: string; clipPath?: string; strokeDashoffset?: number }> = {};
      for (const [targetId, v] of values.entries()) {
        const hasTransform = v.translateX !== undefined || v.translateY !== undefined
          || v.scaleX !== undefined || v.scaleY !== undefined || v.rotationDeg !== undefined;
        const clipVal = v.clipProgress ?? (clipTargets.has(targetId) ? v.progress : undefined);
        const packetHidden = packetTargets.has(targetId);
        out[targetId] = {
          ...(packetHidden ? { opacity: 0 } : v.opacity !== undefined ? { opacity: Number(v.opacity.toFixed(4)) } : {}),
          ...(hasTransform ? {
            transform: `translate(${v.translateX ?? 0}px,${v.translateY ?? 0}px) rotate(${v.rotationDeg ?? 0}deg) scale(${v.scaleX ?? 1},${v.scaleY ?? 1})`,
          } : {}),
          ...(clipVal !== undefined ? { clipPath: clipCss(clipVal) } : {}),
          ...(strokeTargets.has(targetId) && v.strokeProgress !== undefined
            ? { strokeDashoffset: Number((1 - Math.max(0, Math.min(1, v.strokeProgress))).toFixed(4)) }
            : {}),
        };
      }
      return out;
    };
    const initialStyles = toStyles(evaluateTimeline(plan, -0.001, new Map(), 'full'));
    const clickStageIds = slide.motion.stages.filter((s) => s.trigger === 'onClick').map((s) => s.id);
    const stageEndStyles = Array.from({ length: clickStageIds.length + 1 }, (_, count) => {
      const { end, clickStarts } = presentationStage(plan, slide.motion!, count);
      return toStyles(evaluateTimeline(plan, end, clickStarts, 'reduced'));
    });

    type RawItem = {
      targetId: string; stageId: string; trigger: 'onEnter' | 'atTime' | 'onClick';
      startMs: number; durationMs: number; repeat: number; fill: 'both' | 'forwards' | 'backwards' | 'none';
      easing: string; property: string; keyframes: Array<{ offset: number; value: number }>;
      pathPoints?: Array<{ x: number; y: number }>;
    };
    const specialTracks: Array<{
      targetId: string; stageId: string; trigger: 'onEnter' | 'atTime' | 'onClick'; kind?: 'stroke';
      startMs: number; durationMs: number; repeat: number; fill: 'both' | 'forwards' | 'backwards' | 'none';
      easing: string; keyframes: Array<{ offset: number; opacity?: number; transform?: string; clipPath?: string; strokeDashoffset?: number }>;
    }> = [];
    const grouped = new Map<string, RawItem[]>();

    for (const item of plan) {
      const startMs = (item.anchor.trigger === 'atTime' ? item.anchor.timeMs ?? 0 : 0) + item.offset;
      const fill = item.track.fill ?? 'both';
      const easing = toCssEasing(item.track.easing);
      const repeat = item.track.repeat ?? 1;
      if (item.track.pathPoints && item.track.pathPoints.length >= 2) {
        const pts = item.track.pathPoints;
        const origin = pts[0]!;
        const isPacket = item.track.targetId.startsWith('diagram:packet:');
        const steps = [0, 0.08, 0.25, 0.5, 0.75, 0.9, 1];
        const keyframes = steps.map((offset) => {
          const p = pathPoint(pts, offset);
          const dx = Number((p.x - origin.x).toFixed(2));
          const dy = Number((p.y - origin.y).toFixed(2));
          const op = isPacket ? (offset === 0 ? 0 : offset <= 0.1 ? 1 : offset < 0.9 ? 1 : 0) : undefined;
          return {
            offset,
            ...(op !== undefined ? { opacity: op } : {}),
            transform: `translate(${dx}px,${dy}px)`,
          };
        });
        specialTracks.push({ targetId: item.track.targetId, stageId: item.anchor.id, trigger: item.anchor.trigger, startMs, durationMs: item.track.durationMs, repeat, fill, easing, keyframes });
        continue;
      }
      if (item.track.property === 'strokeProgress') {
        const keyframes = item.track.keyframes.map((k) => ({
          offset: k.offset,
          strokeDashoffset: Number((1 - Math.max(0, Math.min(1, k.value))).toFixed(4)),
        }));
        specialTracks.push({ targetId: item.track.targetId, stageId: item.anchor.id, trigger: item.anchor.trigger, kind: 'stroke', startMs, durationMs: item.track.durationMs, repeat, fill, easing, keyframes });
        continue;
      }
      if (item.track.property === 'clipProgress' || item.track.property === 'progress') {
        const keyframes = item.track.keyframes.map((k) => ({ offset: k.offset, clipPath: clipCss(k.value) }));
        specialTracks.push({ targetId: item.track.targetId, stageId: item.anchor.id, trigger: item.anchor.trigger, startMs, durationMs: item.track.durationMs, repeat, fill, easing, keyframes });
        continue;
      }
      const key = `${item.anchor.id}::${item.track.targetId}::${startMs}::${item.track.durationMs}::${easing}::${repeat}::${fill}`;
      const list = grouped.get(key) ?? [];
      list.push({
        targetId: item.track.targetId,
        stageId: item.anchor.id,
        trigger: item.anchor.trigger,
        startMs,
        durationMs: item.track.durationMs,
        repeat,
        fill,
        easing,
        property: item.track.property,
        keyframes: item.track.keyframes,
      });
      grouped.set(key, list);
    }

    const tracks = [...specialTracks, ...[...grouped.values()].map((group) => {
      const head = group[0]!;
      const offsets = [...new Set(group.flatMap((g) => g.keyframes.map((k) => k.offset)))].sort((a, b) => a - b);
      const sampleProp = (prop: string, offset: number): number | undefined => {
        const g = group.find((item) => item.property === prop);
        if (!g) return undefined;
        const exact = g.keyframes.find((k) => k.offset === offset);
        if (exact) return exact.value;
        const rightIdx = g.keyframes.findIndex((k) => k.offset > offset);
        if (rightIdx <= 0) return g.keyframes[0]?.value;
        const left = g.keyframes[rightIdx - 1]!;
        const right = g.keyframes[rightIdx]!;
        const ratio = (offset - left.offset) / Math.max(1e-6, right.offset - left.offset);
        return left.value + (right.value - left.value) * ratio;
      };
      const keyframes = offsets.map((offset) => {
        const opacity = sampleProp('opacity', offset);
        const tx = sampleProp('translateX', offset);
        const ty = sampleProp('translateY', offset);
        const sx = sampleProp('scaleX', offset);
        const sy = sampleProp('scaleY', offset);
        const rot = sampleProp('rotationDeg', offset);
        const hasTransform = tx !== undefined || ty !== undefined || sx !== undefined || sy !== undefined || rot !== undefined;
        return {
          offset,
          ...(opacity !== undefined ? { opacity: Number(opacity.toFixed(4)) } : {}),
          ...(hasTransform ? {
            transform: `translate(${tx ?? 0}px,${ty ?? 0}px) rotate(${rot ?? 0}deg) scale(${sx ?? 1},${sy ?? 1})`,
          } : {}),
        };
      });
      return {
        targetId: head.targetId,
        stageId: head.stageId,
        trigger: head.trigger,
        startMs: head.startMs,
        durationMs: head.durationMs,
        repeat: head.repeat,
        fill: head.fill,
        easing: head.easing,
        keyframes,
      };
    })];
    return { initialStyles, stageEndStyles, clickStageIds, tracks };
  }

  private prepareImport(deck: Deck, options?: { importAsCopy?: boolean; title?: string }): Deck {
    if (!options?.importAsCopy) return deck;
    return {
      ...deck,
      id: randomUUID(),
      revision: 1,
      ...(options.title ? { title: options.title } : {}),
    };
  }

  async importNative(bytes: Buffer, options: { importAsCopy?: boolean; title?: string } = {}) {
    const { deck, assets } = await readNativeBundle(bytes);
    const prepared = this.prepareImport(deck, options);
    const fingerprint = options.importAsCopy
      ? `copy-${randomUUID()}`
      : 'native-' + createHash('sha256').update(bytes).digest('hex');
    return this.commitImport(prepared, assets, fingerprint);
  }

  async importRaw(bytes: Buffer, options: { mode?: RawImportMode; importAsCopy?: boolean; title?: string } = {}) {
    const mode = options.mode ?? 'preserve-design';
    const { deck, assets, report } = await readRawDeck(bytes, { mode });
    const prepared = this.prepareImport(deck, options);
    const fingerprint = options.importAsCopy
      ? `copy-${randomUUID()}`
      : `raw-${mode}-` + createHash('sha256').update(bytes).digest('hex');
    return { deck: this.commitImport(prepared, assets, fingerprint), report };
  }

  async importPptx(bytes: Buffer, options: { importAsCopy?: boolean; title?: string } = {}) {
    const { deck, assets, report } = await readPptxDeck(bytes);
    const prepared = this.prepareImport(deck, options);
    const fingerprint = options.importAsCopy
      ? `copy-${randomUUID()}`
      : 'pptx-' + createHash('sha256').update(bytes).digest('hex');
    return { deck: this.commitImport(prepared, assets, fingerprint), report };
  }

  private commitImport(deck: Deck, assets: readonly AssetBlob[], fingerprint: string) {
    for (const slide of deck.slides) if (slide.motion) this.validateMotion(slide.motion, slide);
    return this.store.transaction(() => {
      const existing = this.store.receipt(fingerprint);
      if (existing?.fingerprint === fingerprint) return existing.deck;
      if (this.store.get(deck.id)) {
        throw new StudioError(
          'conflict',
          `A deck with id ${deck.id} already exists. Edit it directly via get_deck/batch_commands or pass importAsCopy: true to import a separate copy.`,
        );
      }
      if (existing) throw new StudioError('conflict', 'A deck with this identity already exists.');
      this.store.saveAssets(assets);
      this.store.append(deck, fingerprint, fingerprint, { cursor: deck.revision, parent: null, redo: null });
      return deck;
    });
  }

  private validateMotion(motion: unknown, slide: Slide) {
    try {
      const targets = new Set(motionTargets);
      targets.add('diagram:container');
      targets.add('chart:container');
      for (const item of slide.items ?? []) {
        targets.add('item:' + item.id);
        targets.add('diagram:node:' + item.id);
      }
      for (const shape of slide.shapes ?? []) targets.add('shape:' + shape.id);
      const diagramNodes = slide.visualData?.diagram?.nodes ?? [];
      if (diagramNodes.length) {
        const hub = diagramNodes.find((n) => n.role === 'hub') ?? diagramNodes[0]!;
        for (const node of diagramNodes) {
          targets.add('diagram:node:' + node.id);
          if (node !== hub) {
            targets.add(`diagram:edge:${hub.id}_${node.id}`);
            targets.add(`diagram:packet:${hub.id}_${node.id}`);
          }
        }
      } else if ((slide.items?.length ?? 0) >= 2) {
        const hub = slide.items![0]!;
        for (const item of slide.items!.slice(1)) {
          targets.add(`diagram:edge:${hub.id}_${item.id}`);
          targets.add(`diagram:packet:${hub.id}_${item.id}`);
        }
      }
      for (const edge of slide.visualData?.diagram?.edges ?? []) {
        const route = slide.template?.id === 'flow_chart' ? flowchartRouteTarget(edge) : undefined;
        if (route) targets.add(route);
        targets.add(`diagram:edge:${edge.from}_${edge.to}`);
        targets.add(`diagram:packet:${edge.from}_${edge.to}`);
        targets.add(`diagram:edge:${edge.to}_${edge.from}`);
        targets.add(`diagram:packet:${edge.to}_${edge.from}`);
      }
      const cycleCount = Math.max(3, slide.items?.length ?? 0);
      for (let i = 0; i < cycleCount; i += 1) {
        targets.add(`diagram:edge:${i}`);
        targets.add(`diagram:packet:${i}`);
      }
      const barCount = Math.max(slide.rows.length, slide.visualData?.categories?.length ?? 0);
      for (let i = 0; i < barCount; i += 1) targets.add(`chart:bar:${i}`);
      return planTimeline(motion, targets);
    } catch (error) {
      if (!(error instanceof MotionError)) throw error;
      throw new StudioError('invalid', error.message);
    }
  }

  startPresentation(input: unknown) {
    const request = presentationRequestSchema.safeParse(input);
    if (!request.success) throw new StudioError('invalid', 'Invalid presentation request.');
    const { deckId, expectedRevision, slideId, locale } = request.data;
    const deck = this.get(deckId);
    if (deck.revision !== expectedRevision) throw new StudioError('conflict', 'Reopen the editor to present its current revision.');
    return this.presentations.create(deck, slideId, locale);
  }

  presentationSvg(token: string, play = false) {
    const { deck, slide, stage, screen, previous, locale, rewind } = this.presentations.audienceFrame(token);
    if (screen !== 'slide') {
      return renderSvg({ width: 1920, height: 1080, background: screen === 'black' ? '#000000' : '#ffffff', title: '', marks: [] });
    }
    const lang = locale ?? deck.sourceLocale ?? 'en-US';
    const localized = localizedSlide(deck, slide, lang);
    const transition = play && previous && transitionPlayback(slide.transition);
    if (transition && !rewind && slide.transition?.type === 'morph' && !slide.motion && !previous.slide.motion) {
      const before = localizedSlide(deck, previous.slide, lang);
      const shared = renderSharedTransitionSvg(
        compileSlide(before, undefined, lang, deck.theme, this.slideContext(deck, previous.slide)),
        compileSlide(localized, undefined, lang, deck.theme, this.slideContext(deck, slide)),
        slide.transition.sharedKeys ?? [], transition, this.imageResolver(deck),
      );
      if (shared) return shared;
    }
    const current = this.renderPresentationStage(deck, localized, stage, lang, play && !rewind);
    return transition
      ? renderTransitionSvg(this.renderPresentationStage(deck, localizedSlide(deck, previous.slide, lang), previous.stage, lang), current, transition)
      : current;
  }

  presenterPreview(session: string, id: string) {
    const { deck, slide, stage, locale } = this.presentations.hostFrame(session, id);
    return this.renderPresentationStage(deck, localizedSlide(deck, slide, locale), stage, locale);
  }

  private renderPresentationStage(deck: Deck, slide: Slide, count: number, locale?: LocaleTag, play = false) {
    if (!slide.motion) return this.render(deck, slide, undefined, locale);
    const plan = this.validateMotion(slide.motion, slide);
    const { start, end, clickStarts } = presentationStage(plan, slide.motion, count);
    const durationMs = end - start;
    const samples = Math.min(120, Math.max(2, Math.ceil(durationMs * 0.03) + 1));
    const playback = play && durationMs > 0 ? {
      durationMs,
      frames: Array.from({ length: samples }, (_, index) =>
        evaluateTimeline(plan, start + index * durationMs / (samples - 1), clickStarts)),
    } : undefined;
    return this.render(deck, slide, evaluateTimeline(plan, end, clickStarts), locale, undefined, playback);
  }

  choreographSlide(
    deckId: string,
    slideId: string,
    options: { style?: ChoreographyStyle; trigger?: 'onEnter' | 'onClick'; staggerMs?: number; packetRepeat?: number } = {},
  ) {
    const deck = this.get(deckId);
    const slide = deck.slides.find(({ id }) => id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    const locale = deck.sourceLocale ?? 'en-US';
    return choreographSlideScene(slide, deck.theme, locale, this.slideContext(deck, slide), options);
  }

  choreographDraftSlide(
    slide: Slide,
    locale: LocaleTag,
    theme?: Deck['theme'],
    context: CompileContext = {},
    options: { style?: ChoreographyStyle; trigger?: 'onEnter' | 'onClick'; staggerMs?: number; packetRepeat?: number } = {},
  ) {
    const motion = choreographSlideScene(slide, theme, locale, context, options);
    this.validateMotion(motion, slide);
    return motion;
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

  private render(
    deck: Deck,
    slide: Slide,
    animated?: ReturnType<typeof evaluateTimeline>,
    locale?: LocaleTag,
    scene = compileSlide(slide, undefined, locale ?? deck.sourceLocale, deck.theme, this.slideContext(deck, slide)),
    playback?: SvgPlayback,
  ) {
    return renderSvg(scene, this.imageResolver(deck), animated, playback);
  }

  private findWorkspaceAsset(sha256: string): AssetBlob['descriptor'] | undefined {
    const cached = this.localAssets.get(sha256);
    if (cached) return cached;
    for (const { id } of this.store.list()) {
      const match = this.store.get(id)?.assets?.find((asset) => asset.sha256 === sha256);
      if (match) {
        this.localAssets.set(sha256, match);
        return match;
      }
    }
    return undefined;
  }

  private imageResolver(deck: Deck) {
    const images = new Map((deck.assets ?? []).map((asset) => [asset.sha256, asset]));
    return (sha256: string) => {
      const descriptor = images.get(sha256) ?? this.findWorkspaceAsset(sha256);
      if (!descriptor) return;
      const { bytes } = this.store.asset(descriptor);
      return { mime: descriptor.mime, base64: Buffer.from(bytes).toString('base64') };
    };
  }

  close() {
    this.store.close();
  }
}
