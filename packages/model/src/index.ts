import { createHash } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';
import type { Deck, LocaleTag, Slide, SlideCommand } from '@slideforge/contracts';
import { applyElementCommand } from './elements.js';
import { addSlide, duplicateSlide, reorderSlides } from './slides.js';
import { applyReportRefresh, guardReportProjection, reviewReportClaim } from './report-source.js';

export { prepareReportRefresh } from './report-source.js';

export function blankSlide(id: string): Slide {
  return { id, title: '', body: '', rows: [] };
}

export function newDeck(id: string, slideId: string, title: string, locale?: LocaleTag): Deck {
  return { version: 1, id, revision: 1, title, slides: [blankSlide(slideId)], ...(locale ? { sourceLocale: locale } : {}) };
}

function stableHash(slide: Slide) {
  return createHash('sha256').update(JSON.stringify([slide.title, slide.body])).digest('hex');
}

function pruneOrphanedMotionTracks(slide: Slide) {
  if (!slide.motion?.tracks.length) return;
  const validItems = new Set((slide.items ?? []).map((item) => 'item:' + item.id));
  const validDiagramNodes = new Set([
    ...(slide.visualData?.diagram?.nodes ?? []).map((n) => 'diagram:node:' + n.id),
    ...(slide.items ?? []).map((item) => 'diagram:node:' + item.id),
  ]);
  const removedTrackIds = new Set<string>();
  const keptTracks = slide.motion.tracks.filter((track) => {
    const isOrphanedItem = track.targetId.startsWith('item:') && !validItems.has(track.targetId);
    const isOrphanedNode = track.targetId.startsWith('diagram:node:') && !validDiagramNodes.has(track.targetId);
    if (isOrphanedItem || isOrphanedNode) {
      removedTrackIds.add(track.id);
      return false;
    }
    return true;
  });
  if (!removedTrackIds.size) return;
  for (const track of keptTracks) {
    if (track.dependsOn && removedTrackIds.has(track.dependsOn)) delete track.dependsOn;
  }
  const activeStageIds = new Set(keptTracks.map((track) => track.stageId));
  const keptStages = slide.motion.stages.filter((stage) => activeStageIds.has(stage.id));
  if (keptTracks.length === 0) {
    delete slide.motion;
  } else {
    slide.motion = { stages: keptStages, tracks: keptTracks };
  }
}

function applyDeckOrSectionCommand(draft: Deck, command: SlideCommand): boolean {
  switch (command.operation) {
    case 'updateReportSource':
      applyReportRefresh(draft, command.source);
      return true;
    case 'reviewReportClaim':
      reviewReportClaim(draft, command);
      return true;
    case 'renameDeck':
      draft.title = command.title;
      return true;
    case 'moveDeck':
      draft.folder = command.folder;
      return true;
    case 'trashDeck':
      draft.trashed = true;
      return true;
    case 'restoreDeck':
      draft.trashed = false;
      return true;
    case 'updateDeckTags':
      draft.tags = command.tags;
      return true;
    case 'createSection':
      if (draft.sections?.some((s) => s.id === command.sectionId)) throw new StudioError('conflict', 'Section already exists.');
      draft.sections = [...(draft.sections ?? []), { id: command.sectionId, title: command.title, slideIds: command.slideIds }];
      return true;
    case 'renameSection': {
      const sec = draft.sections?.find((s) => s.id === command.sectionId);
      if (!sec) throw new StudioError('missing', 'Section not found.');
      sec.title = command.title;
      return true;
    }
    case 'reorderSections': {
      const sections = draft.sections ?? [];
      const byId = new Map(sections.map((s) => [s.id, s]));
      if (command.order.length !== sections.length || new Set(command.order).size !== sections.length || command.order.some((id) => !byId.has(id))) {
        throw new StudioError('invalid', 'Section order must include every section once.');
      }
      draft.sections = command.order.map((id) => byId.get(id)!);
      return true;
    }
    case 'removeSection':
      if (!draft.sections?.some((s) => s.id === command.sectionId)) throw new StudioError('missing', 'Section not found.');
      draft.sections = draft.sections.filter((s) => s.id !== command.sectionId);
      return true;
    case 'createTheme':
    case 'updateTheme':
      draft.theme = command.theme;
      return true;
    case 'applyTheme': {
      const { brand, master } = draft.theme ?? {};
      draft.theme = { ...(brand && { brand }), ...(master && { master }), ...command.theme };
      return true;
    }
    case 'upsertSource': {
      const existing = draft.sources ?? [];
      const index = existing.findIndex((s) => s.id === command.source.id);
      if (index >= 0) existing[index] = command.source;
      else existing.push(command.source);
      draft.sources = existing;
      return true;
    }
    case 'addSlide': {
      const candidate = blankSlide(command.slideId);
      if (command.template) candidate.template = command.template;
      addSlide(draft, candidate, command.afterId);
      return true;
    }
    case 'reorderSlides':
      reorderSlides(draft, command.order);
      return true;
    default:
      return false;
  }
}

export function editDeck(deck: Deck, commands: ReadonlyArray<SlideCommand>): Deck {
  const draft = structuredClone(deck);
  for (const command of commands) {
    if (applyDeckOrSectionCommand(draft, command)) continue;
    if (!('slideId' in command)) {
      throw new StudioError('invalid', `Command ${command.operation} must be handled at workspace level.`);
    }
    const slide = draft.slides.find(({ id }) => id === command.slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found.');
    if (slide.trashed && command.operation !== 'restoreSlide') throw new StudioError('conflict', 'Restore the slide before editing it.');
    guardReportProjection(draft, slide, command);
    if ((command.operation === 'updateSlide' || command.operation === 'updateText') &&
      command.title !== undefined && command.title !== slide.title &&
      draft.reportSources?.some(({ claim }) => claim?.slideId === slide.id)) {
      throw new StudioError('conflict', 'Edit the linked title in the report conclusion review.');
    }
    if (applyElementCommand(slide, command)) continue;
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
      case 'setSlideLayout':
        slide.layout = command.layout;
        break;
      case 'switchTemplate':
        slide.template = command.template;
        break;
      case 'convertToClassic':
        slide.template = { id: 'authoring' };
        break;
      case 'updateSlide':
        if (command.title !== undefined) slide.title = command.title;
        if (command.body !== undefined) slide.body = command.body;
        if (command.notes !== undefined) slide.notes = command.notes;
        if (command.layout !== undefined) slide.layout = command.layout;
        break;
      case 'updateText':
        slide.title = command.title;
        slide.body = command.body;
        break;
      case 'createDataset':
      case 'updateDataset':
        slide.rows = command.rows;
        break;
      case 'linkStatistic': {
        const stats = slide.linkedStats ?? [];
        const existing = stats.findIndex(({ id }) => id === command.statId);
        if (existing < 0 && stats.length >= 12) throw new StudioError('conflict', 'This slide has reached its linked KPI limit.');
        const stat = { id: command.statId, label: command.label, rowIndex: command.rowIndex, mode: command.mode,
          ...(command.source && { source: command.source }) };
        slide.linkedStats = existing < 0 ? [...stats, stat] : stats.map((item, index) => index === existing ? stat : item);
        break;
      }
      case 'unlinkStatistic':
        slide.linkedStats = slide.linkedStats?.filter(({ id }) => id !== command.statId);
        break;
      case 'updateChartStyle':
        slide.chartStyle = { ...slide.chartStyle, ...command.style };
        break;
      case 'updateTable':
        slide.visualData = { ...slide.visualData, table: command.table };
        break;
      case 'updateDiagram':
        slide.visualData = { ...slide.visualData, diagram: command.diagram };
        pruneOrphanedMotionTracks(slide);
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
      case 'addMotionTrack': {
        const current = slide.motion ?? { stages: [], tracks: [] };
        const hasStage = current.stages.some((s) => s.id === command.track.stageId);
        const stages = hasStage ? current.stages : [...current.stages, { id: command.track.stageId, trigger: command.stageTrigger }];
        slide.motion = { stages, tracks: [...current.tracks, command.track] };
        break;
      }
      case 'updateKeyframes': {
        if (!slide.motion) throw new StudioError('missing', 'Motion timeline not found.');
        const track = slide.motion.tracks.find((t) => t.id === command.trackId);
        if (!track) throw new StudioError('missing', 'Motion track not found.');
        track.keyframes = command.keyframes;
        break;
      }
      case 'removeMotionTrack': {
        if (!slide.motion) throw new StudioError('missing', 'Motion timeline not found.');
        if (!slide.motion.tracks.some((t) => t.id === command.trackId)) throw new StudioError('missing', 'Motion track not found.');
        if (slide.motion.tracks.some((t) => t.dependsOn === command.trackId)) {
          throw new StudioError('conflict', 'Remove dependent motion tracks first.');
        }
        slide.motion.tracks = slide.motion.tracks.filter((t) => t.id !== command.trackId);
        break;
      }
      case 'updateSmartItems':
        slide.items = command.items;
        pruneOrphanedMotionTracks(slide);
        break;
      case 'updateVisualData':
        slide.visualData = command.visualData;
        break;
      case 'requestTranslation': {
        const sourceHash = stableHash(slide);
        slide.translations = {
          ...slide.translations,
          [command.locale]: {
            title: command.draftTitle ?? slide.title,
            body: command.draftBody ?? slide.body,
            sourceHash,
            status: 'draft',
            provenance: 'manual',
          },
        };
        break;
      }
      case 'reviewTranslation':
        slide.translations = { ...slide.translations, [command.locale]: command.translation };
        break;
    }
  }
  return draft;
}
