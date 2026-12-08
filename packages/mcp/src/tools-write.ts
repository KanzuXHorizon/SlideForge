import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { z } from 'zod';
import {
  batchCommandSchema,
  createDeckCommandSchema,
  diagramDataSchema,
  exportRequestSchema,
  generationRequestSchema,
  localeTagSchema,
  motionTimelineSchema,
  presentationActionSchema,
  rowsSchema,
  sourceRecordSchema,
  templateChoiceSchema,
  themeSchema,
  transitionSchema,
} from '@slideforge/contracts';
import { generateOffline, repairSlideOffline, repairSlideRequestSchema } from '@slideforge/agent';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';
import type { LocalExport } from '@slideforge/contracts';
import { changeHints, createToolRegistrar, destructiveHints, ok, readLocalImportFile, reqId, revisionWrite, validateLocalOutputPath } from './helpers.js';

export function registerWriteTools(
  tool: ReturnType<typeof createToolRegistrar>,
  studio: Studio,
  exportDirectory?: string,
  allowLocalOutputPaths = true,
) {
  const exec = (deckId: string, expectedRevision: number, requestId: string, commands: unknown[]) =>
    studio.execute({ operation: 'batch_commands', deckId, expectedRevision, requestId, commands });

  async function deliver(output: LocalExport, deckId: string, inlinePreview = false, resolvedOutputPath?: string) {
    let artifact;
    if (resolvedOutputPath) {
      const actualExt = `.${output.extension.toLowerCase()}`;
      if (extname(resolvedOutputPath).toLowerCase() !== actualExt) {
        throw new StudioError(
          'invalid',
          `Export produced a ${actualExt} file, which does not match outputPath extension (${extname(resolvedOutputPath)}).`,
        );
      }
      artifact = await studio.artifacts.deliverToPath(output, resolvedOutputPath);
    } else if (exportDirectory && !inlinePreview) {
      artifact = await studio.artifacts.deliver(output, exportDirectory, studio.getRevision(deckId, output.fidelity.revision).title);
    } else {
      artifact = studio.artifacts.add(output);
    }
    const inline = inlinePreview && output.bytes.length <= 1024 * 1024;
    const summary = artifact.localPath ? 'File saved locally. Use localPath to share it.'
      : 'Read the linked artifact during this server session.';
    const result = ok(summary, { artifact, ...(inlinePreview ? { preview: inline ? 'inline' : 'resource-only' } : {}) });
    if ('uri' in artifact) result.content.push({ type: 'resource_link', uri: artifact.uri,
      name: `slideforge.${artifact.extension}`, mimeType: artifact.mimeType, size: artifact.byteLength });
    if (inline) result.content.push({ type: 'image', mimeType: 'image/png', data: Buffer.from(output.bytes).toString('base64') });
    return result;
  }

  tool('create_deck', 'Create a local presentation with a blank slide.',
    createDeckCommandSchema.omit({ operation: true }), changeHints, (input) =>
      ok('Presentation created.', { deck: studio.execute({ operation: 'createDeck', ...input }) }));

  tool('trash_deck', 'Move a presentation to the local workspace trash.',
    z.strictObject({ ...revisionWrite }), destructiveHints,
    ({ deckId, expectedRevision, requestId }) =>
      ok('Presentation moved to trash.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'trashDeck' }]) }));

  tool('restore_deck', 'Restore a trashed presentation.',
    z.strictObject({ ...revisionWrite }), changeHints,
    ({ deckId, expectedRevision, requestId }) =>
      ok('Presentation restored.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'restoreDeck' }]) }));

  tool('purge_deck', 'Permanently delete a trashed presentation and its revision history.',
    z.strictObject({ deckId: z.uuid(), expectedRevision: z.number().int().positive(), requestId: reqId }),
    { ...destructiveHints, idempotentHint: false },
    ({ deckId, expectedRevision }) =>
      ok('Presentation permanently deleted.', studio.purgeDeck(deckId, expectedRevision)));

  tool('create_slide', 'Insert a new slide into a presentation.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid().optional(), afterId: z.uuid().optional(), template: templateChoiceSchema.optional() }),
    changeHints, ({ deckId, expectedRevision, requestId, slideId, afterId, template }) =>
      ok('Slide created.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'addSlide', slideId: slideId ?? randomUUID(), afterId, template }]) }));

  tool('update_slide', 'Update slide title, body, notes or layout.',
    z.strictObject({
      ...revisionWrite, slideId: z.uuid(), title: z.string().max(100).optional(),
      body: z.string().max(320).optional(), notes: z.string().max(65000).optional(), layout: z.string().max(64).optional(),
    }),
    changeHints, ({ deckId, expectedRevision, requestId, ...rest }) =>
      ok('Slide updated.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'updateSlide', ...rest }]) }));

  tool('batch_commands', 'Apply supported typed edits atomically against a known revision.',
    batchCommandSchema.omit({ operation: true }), destructiveHints, (input) =>
      ok('Presentation updated.', { deck: studio.execute({ operation: 'batch_commands', ...input }) }));

  tool('reorder_slides', 'Reorder active slides in a presentation.',
    z.strictObject({ ...revisionWrite, slideOrder: z.array(z.uuid()).min(1).max(200) }), changeHints,
    ({ deckId, expectedRevision, requestId, slideOrder }) =>
      ok('Slides reordered.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'reorderSlides', order: slideOrder }]) }));

  tool('duplicate_slide', 'Duplicate an existing slide with deterministic element remapping.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), newSlideId: z.uuid().optional() }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId, newSlideId }) =>
      ok('Slide duplicated.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'duplicateSlide', slideId, newSlideId: newSlideId ?? randomUUID() }]) }));

  tool('trash_slide', 'Move a slide to the presentation trash.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid() }), destructiveHints,
    ({ deckId, expectedRevision, requestId, slideId }) =>
      ok('Slide moved to trash.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'trashSlide', slideId }]) }));

  tool('restore_slide', 'Restore a trashed slide.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid() }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId }) =>
      ok('Slide restored.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'restoreSlide', slideId }]) }));

  tool('apply_theme', 'Apply a theme to the presentation.',
    z.strictObject({ ...revisionWrite, theme: themeSchema }), changeHints,
    ({ deckId, expectedRevision, requestId, theme }) =>
      ok('Theme applied.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'applyTheme', theme }]) }));

  tool('switch_template', 'Switch a slide to another registered semantic template.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), template: templateChoiceSchema }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId, template }) =>
      ok('Template switched.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'switchTemplate', slideId, template }]) }));

  tool('import_asset', 'Validate, sanitize and store a local image asset (from filePath or bytesBase64).',
    z.strictObject({
      bytesBase64: z.string().min(4).max(28_000_000).optional(),
      filePath: z.string().min(1).max(1024).optional(),
      requestId: reqId,
    }), changeHints,
    ({ bytesBase64, filePath }) => {
      if ((bytesBase64 === undefined) === (filePath === undefined)) {
        throw new StudioError('invalid', 'Provide exactly one of bytesBase64 or filePath.');
      }
      const bytes = filePath !== undefined
        ? readLocalImportFile(filePath, 20 * 1024 * 1024, ['.png', '.jpg', '.jpeg', '.webp', '.svg'])
        : Buffer.from(bytesBase64!, 'base64');
      return ok('Asset stored.', { asset: studio.importLocalAsset(bytes) });
    });

  tool('import_deck', 'Safely import a native, PPTX or RAW presentation archive (from filePath or bytesBase64).',
    z.strictObject({
      bytesBase64: z.string().min(4).max(40_000_000).optional(),
      filePath: z.string().min(1).max(1024).optional(),
      format: z.enum(['native', 'pptx', 'raw']),
      importAsCopy: z.boolean().optional(),
      title: z.string().trim().min(1).max(100).optional(),
      requestId: reqId,
    }),
    changeHints, async ({ bytesBase64, filePath, format, importAsCopy, title }) => {
      if ((bytesBase64 === undefined) === (filePath === undefined)) {
        throw new StudioError('invalid', 'Provide exactly one of bytesBase64 or filePath.');
      }
      const allowedExt = format === 'native'
        ? ['.slideforge', '.zip']
        : format === 'pptx'
          ? ['.pptx']
          : ['.zip', '.pptx', '.slideforge'];
      const bytes = filePath !== undefined
        ? readLocalImportFile(filePath, 30 * 1024 * 1024, allowedExt)
        : Buffer.from(bytesBase64!, 'base64');
      const opts = { importAsCopy, title };
      if (format === 'native') return ok('Native deck imported.', { deck: await studio.importNative(bytes, opts), report: null });
      if (format === 'pptx') return ok('PPTX deck imported.', await studio.importPptx(bytes, opts));
      return ok('RAW deck imported.', await studio.importRaw(bytes, opts));
    });

  tool('update_dataset', 'Update chart/data rows on a slide.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), rows: rowsSchema }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId, rows }) =>
      ok('Dataset updated.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'updateDataset', slideId, rows }]) }));

  tool('update_diagram', 'Update diagram nodes and edges on a slide.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), diagram: diagramDataSchema }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId, diagram }) =>
      ok('Diagram updated.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'updateDiagram', slideId, diagram }]) }));

  tool('update_motion', 'Replace a slide timeline (or auto-choreograph one) and optional transition.',
    z.strictObject({
      ...revisionWrite,
      slideId: z.uuid(),
      timeline: motionTimelineSchema.optional(),
      autoChoreograph: z.enum(['cinema', 'subtle', 'energetic']).optional(),
      trigger: z.enum(['onEnter', 'onClick']).optional(),
      packetRepeat: z.number().int().min(1).max(5).optional(),
      transition: transitionSchema.optional(),
    }),
    changeHints, ({ deckId, expectedRevision, requestId, slideId, timeline, autoChoreograph, trigger, packetRepeat, transition }) => {
      if (!timeline && !autoChoreograph && !transition) {
        throw new StudioError('invalid', 'Provide timeline, autoChoreograph, or transition.');
      }
      const cmds: unknown[] = [];
      if (timeline) {
        cmds.push({ operation: 'updateMotion', slideId, motion: timeline });
        if (transition) cmds.push({ operation: 'setTransition', slideId, transition });
      } else if (autoChoreograph) {
        cmds.push({
          operation: 'autoChoreograph',
          slideId,
          style: autoChoreograph,
          ...(trigger ? { trigger } : {}),
          ...(packetRepeat !== undefined ? { packetRepeat } : {}),
          ...(transition ? { transition } : {}),
        });
      } else if (transition) {
        cmds.push({ operation: 'setTransition', slideId, transition });
      }
      return ok('Timeline updated.', { deck: exec(deckId, expectedRevision, requestId, cmds) });
    });

  tool('update_notes', 'Update private speaker notes for a slide.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), notes: z.string().max(65000) }), changeHints,
    ({ deckId, expectedRevision, requestId, slideId, notes }) =>
      ok('Notes updated.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'updateNotes', slideId, notes }]) }));

  tool('upsert_source', 'Add or update a bibliographic source record on a presentation.',
    z.strictObject({ ...revisionWrite, source: sourceRecordSchema }), changeHints,
    ({ deckId, expectedRevision, requestId, source }) =>
      ok('Source saved.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'upsertSource', source }]) }));

  tool('request_translation', 'Create a manual draft translation record for a slide.',
    z.strictObject({ ...revisionWrite, slideId: z.uuid(), locale: localeTagSchema, draftTitle: z.string().max(100).optional(), draftBody: z.string().max(320).optional() }),
    changeHints, ({ deckId, expectedRevision, requestId, ...rest }) =>
      ok('Translation draft created.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'requestTranslation', ...rest }]) }));

  tool('review_translation', 'Save or approve a reviewed translation for a slide.',
    z.strictObject({
      ...revisionWrite, slideId: z.uuid(), locale: localeTagSchema,
      translation: z.strictObject({
        title: z.string().max(100), body: z.string().max(320),
        sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
        status: z.enum(['draft', 'approved']), provenance: z.literal('manual'),
      }),
    }),
    changeHints, ({ deckId, expectedRevision, requestId, ...rest }) =>
      ok('Translation reviewed.', { deck: exec(deckId, expectedRevision, requestId, [{ operation: 'reviewTranslation', ...rest }]) }));

  tool('generate_deck', 'Deterministic offline fallback planner from an explicit outline. AI agents should prefer create_deck + batch_commands + preview_commands for bespoke, visually inspected slides.',
    generationRequestSchema, changeHints, (input) => {
      const job = studio.jobs.create('generate_deck', input.requestId);
      const output = generateOffline(studio, input, {
        signal: {
          get cancelled() {
            return studio.jobs.isCancelled(job.id);
          },
        },
        onProgress: (progress) => {
          studio.jobs.updateProgress(job.id, progress);
        },
      });
      if (output.status === 'created') {
        studio.jobs.complete(job.id, { deckId: output.deck.id });
        return ok('Deck created from the outline.', { ...output, jobId: job.id });
      }
      if (output.status === 'cancelled') {
        studio.jobs.cancel(job.id);
        return { ...ok('Deck generation was cancelled.', { ...output, jobId: job.id }), isError: true };
      }
      studio.jobs.fail(job.id, output.issue ?? 'QUALITY_FAILED');
      return { ...ok('The outline exceeded the supported layout.', { ...output, jobId: job.id }), isError: true };
    });

  tool('repair_slide', 'Deterministic layout-only fallback repair while preserving source content and locks. AI agents should prefer diagnosing rendered PNGs and applying semantic repairs via preview_commands, switch_template, or update_slide.',
    repairSlideRequestSchema, changeHints, (input) => {
      const res = repairSlideOffline(studio, input);
      return res.status === 'quality-failed'
        ? { ...ok('Slide could not be repaired automatically.', res), isError: true }
        : ok('Slide checked/repaired.', res);
    });

  tool('cancel_job', 'Cancel an active or queued local job.',
    z.strictObject({ jobId: z.uuid(), requestId: reqId }), changeHints, ({ jobId }) =>
      ok('Job cancelled.', { job: studio.jobs.cancel(jobId) }));

  tool('export_deck', 'Export a revision with fidelity metadata. Writes directly to outputPath when provided, saves to the configured folder, or returns a temporary resource. Use inlinePreview with PNG and exactly one slide ID for visual review.',
    exportRequestSchema.extend({
      inlinePreview: z.boolean().optional(),
      outputPath: z.string().min(1).max(1024).optional(),
    }), { ...changeHints, idempotentHint: false },
    async ({ inlinePreview, outputPath, ...input }) => {
      if (inlinePreview && (input.format !== 'png' || input.slideIds?.length !== 1)) {
        throw new StudioError('invalid', 'Inline preview requires PNG and exactly one slide ID.');
      }
      let resolvedOutputPath: string | undefined;
      if (outputPath !== undefined) {
        if (!allowLocalOutputPaths) {
          throw new StudioError('invalid', 'Direct outputPath writes are disabled over HTTP. Read the returned artifact resource instead.');
        }
        const allowedExt = (input.format === 'png' || input.format === 'svg') && input.slideIds?.length !== 1
          ? [`.${input.format}`, '.zip']
          : [`.${input.format}`];
        resolvedOutputPath = validateLocalOutputPath(outputPath, allowedExt);
      }
      return deliver(await studio.exportDeck(input), input.deckId, inlinePreview, resolvedOutputPath);
    });

  tool('restore_revision', 'Restore a presentation to an earlier immutable revision.',
    z.strictObject({ ...revisionWrite, targetRevision: z.number().int().positive() }), destructiveHints,
    ({ deckId, expectedRevision, requestId, targetRevision }) =>
      ok('Revision restored.', { deck: studio.execute({ operation: 'restoreRevision', deckId, expectedRevision, requestId, revision: targetRevision }) }));

  tool('create_backup', 'Create a portable native .slideforge backup artifact for a presentation (writes to outputPath when provided).',
    z.strictObject({
      deckId: z.uuid(),
      revision: z.number().int().positive().optional(),
      outputPath: z.string().min(1).max(1024).optional(),
      requestId: reqId,
    }),
    { ...changeHints, idempotentHint: false }, async ({ deckId, revision, outputPath }) => {
      let resolvedOutputPath: string | undefined;
      if (outputPath !== undefined) {
        if (!allowLocalOutputPaths) {
          throw new StudioError('invalid', 'Direct outputPath writes are disabled over HTTP. Read the returned artifact resource instead.');
        }
        resolvedOutputPath = validateLocalOutputPath(outputPath, ['.slideforge']);
      }
      return deliver(await studio.createBackupArtifact(deckId, revision), deckId, false, resolvedOutputPath);
    });

  tool('open_presentation', 'Start a revision-pinned presenter session with an isolated audience token.',
    z.strictObject({ deckId: z.uuid(), expectedRevision: z.number().int().positive(), slideId: z.uuid().optional(), requestId: reqId }),
    changeHints, ({ deckId, expectedRevision, slideId }) => {
      const session = studio.startPresentation({ deckId, expectedRevision, slideId });
      return ok('Presentation session started.', { session, audiencePath: `/audience/${session.audienceToken}` });
    });

  tool('control_presenter', 'Advance, jump, pause, reset timer or blackout an active presenter session.',
    z.strictObject({ sessionId: z.uuid(), command: presentationActionSchema, requestId: reqId }),
    changeHints, ({ sessionId, command }) => {
      if (!studio.presentations.presenter(sessionId)) throw new StudioError('missing', 'Presentation session not found.');
      return ok('Presenter updated.', { state: studio.presentations.dispatch(sessionId, command) });
    });
}
