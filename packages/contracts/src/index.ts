import { z } from 'zod';
import { motionTimelineSchema, transitionSchema } from './motion.js';
export { easingSchema, motionTimelineSchema, transitionSchema } from './motion.js';
export type { Easing, MotionTimeline, MotionTrack, MotionProperty, Transition } from './motion.js';
export { presentationActionSchema, presentationRequestSchema } from './presentation.js';
export type { AudienceSnapshot, PresentationAction, PresenterSnapshot, Screen } from './presentation.js';

const entityId = z.uuid();
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const assetDescriptorSchema = z.strictObject({
  sha256, mime: z.enum(['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp']),
  width: z.number().int().positive().max(16384), height: z.number().int().positive().max(16384),
  byteLength: z.number().int().positive().max(20 * 1024 * 1024),
  provenance: z.enum(['user-local', 'private-reference']),
}).refine(({ width, height }) => width * height <= 50_000_000, 'Image pixel limit exceeded.');
export type AssetDescriptor = z.infer<typeof assetDescriptorSchema>;
export type AssetBlob = { descriptor: AssetDescriptor; bytes: Uint8Array };

const assetExtensions = { 'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const;
export function assetArchivePath(asset: AssetDescriptor) {
  return `assets/${asset.sha256}.${assetExtensions[asset.mime]}`;
}
const requestId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
// eslint-disable-next-line no-control-regex -- XML 1.0 permits tab, LF and CR in text.
const displayText = z.string().regex(/^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u, 'Contains an unsupported control character.');
const deckTitle = displayText.trim().min(1).max(100);
const slideTitle = displayText.max(100);
const slideBody = displayText.max(320);
const rows = z.array(z.strictObject({
  label: displayText.trim().min(1).max(24).regex(/^[^\t\r\n]+$/u, 'Use a single-line category.'),
  value: z.number().min(-1e9).max(1e9),
})).max(6);

const importedText = displayText.max(16000);
const sourceSeries = z.strictObject({
  name: displayText.max(200),
  values: z.array(z.number().nullable()).max(2000),
});
const sourceChart = z.strictObject({
  categories: z.array(displayText.max(200)).max(2000),
  series: z.array(sourceSeries).max(32),
});
const referenceContent = z.strictObject({
  template: z.string().regex(/^[A-Za-z0-9_-]+$/).max(128),
  items: z.array(importedText).max(150),
  charts: z.array(sourceChart).max(32),
  images: z.array(sha256).max(100).optional(),
});
const referenceTheme = z.strictObject({
  palette: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/), z.string().regex(/^#[\da-f]{3,8}$/i)),
  titleFont: displayText.max(150).optional(),
  bodyFont: displayText.max(150).optional(),
});
const notes = displayText.max(65000);

export const templateChoiceSchema = z.discriminatedUnion('id', [
  z.strictObject({ id: z.enum(['standard', 'cover', 'cards', 'icon-grid', 'process', 'dashboard']) }),
  z.strictObject({ id: z.literal('list'), columns: z.number().int().min(1).max(3).default(1), marker: z.enum(['bullet', 'number', 'check']).default('bullet') }),
]);
const smartItems = z.array(z.strictObject({
  id: entityId, title: displayText.max(100), body: displayText.max(240),
  icon: z.enum(['circle', 'check', 'diamond']).optional(),
})).max(8).refine((items) => new Set(items.map(({ id }) => id)).size === items.length, 'Item identities must be unique.');
export type TemplateChoice = z.infer<typeof templateChoiceSchema>;
export type TemplateListing = { id: TemplateChoice['id']; label: string; maxItems: number };
export type SmartItem = z.infer<typeof smartItems>[number];

const slideSchema = z.strictObject({
  id: entityId,
  title: slideTitle,
  body: slideBody,
  rows,
  notes: notes.optional(),
  reference: referenceContent.optional(),
  motion: motionTimelineSchema.optional(),
  transition: transitionSchema.optional(),
  template: templateChoiceSchema.optional(),
  items: smartItems.optional(),
  hidden: z.boolean().optional(),
  trashed: z.boolean().optional(),
});

export const deckSchema = z.strictObject({
  version: z.literal(1),
  id: entityId,
  revision: z.number().int().positive(),
  title: deckTitle,
  slides: z.array(slideSchema).min(1).max(200),
  referenceTheme: referenceTheme.optional(),
  assets: z.array(assetDescriptorSchema).max(300).optional(),
}).superRefine(({ slides, assets }, ctx) => {
  if (new Set(slides.map(({ id }) => id)).size !== slides.length) {
    ctx.addIssue({ code: 'custom', path: ['slides'], message: 'Slide identities must be unique.' });
  }
  if (slides.every(({ trashed }) => trashed)) {
    ctx.addIssue({ code: 'custom', path: ['slides'], message: 'Keep at least one slide outside the trash.' });
  }
  const available = new Set(assets?.map(({ sha256 }) => sha256));
  if (available.size !== (assets?.length ?? 0) ||
      slides.some(({ reference }) => reference?.images?.some((key) => !available.has(key)))) {
    ctx.addIssue({ code: 'custom', path: ['assets'], message: 'Asset descriptors and references must match.' });
  }
});

export const nativeManifestSchema = z.strictObject({
  format: z.literal('slideforge'), version: z.literal(1), deckSha256: sha256, provenanceSha256: sha256,
});
export const nativeProvenanceSchema = z.strictObject({ version: z.literal(1), generator: z.literal('SlideForge') });
export type NativeManifest = z.infer<typeof nativeManifestSchema>;

const slideCommand = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('addSlide'), slideId: entityId, afterId: entityId.optional(), template: templateChoiceSchema.optional() }),
  z.strictObject({ operation: z.literal('duplicateSlide'), slideId: entityId, newSlideId: entityId }),
  z.strictObject({ operation: z.literal('reorderSlides'), order: z.array(entityId).min(1).max(200) }),
  z.strictObject({ operation: z.literal('setSlideHidden'), slideId: entityId, hidden: z.boolean() }),
  z.strictObject({ operation: z.enum(['trashSlide', 'restoreSlide']), slideId: entityId }),
  z.strictObject({ operation: z.literal('updateText'), slideId: entityId, title: slideTitle, body: slideBody }),
  z.strictObject({ operation: z.literal('updateDataset'), slideId: entityId, rows }),
  z.strictObject({ operation: z.literal('updateNotes'), slideId: entityId, notes }),
  z.strictObject({ operation: z.literal('updateMotion'), slideId: entityId, motion: motionTimelineSchema }),
  z.strictObject({ operation: z.literal('setTransition'), slideId: entityId, transition: transitionSchema }),
  z.strictObject({ operation: z.literal('switchTemplate'), slideId: entityId, template: templateChoiceSchema }),
  z.strictObject({ operation: z.literal('updateSmartItems'), slideId: entityId, items: smartItems }),
]);

const revisionGuard = { deckId: entityId, expectedRevision: z.number().int().positive(), requestId };
const historyCommand = z.strictObject({ operation: z.enum(['undo', 'redo']) });

export const createDeckCommandSchema = z.strictObject({ operation: z.literal('createDeck'), title: deckTitle, requestId });
export const batchCommandSchema = z.strictObject({
  operation: z.literal('batch_commands'),
  ...revisionGuard,
  commands: z.union([z.tuple([historyCommand]), z.array(slideCommand).min(1).max(40)]),
});

export const commandSchema = z.discriminatedUnion('operation', [
  createDeckCommandSchema,
  z.strictObject({ operation: z.literal('restoreRevision'), ...revisionGuard, revision: z.number().int().positive() }),
  batchCommandSchema,
]);

export type Deck = z.infer<typeof deckSchema>;
export type Slide = Deck['slides'][number];
export type Command = z.infer<typeof commandSchema>;
export type SlideCommand = z.infer<typeof slideCommand>;
export type DeckSummary = Pick<Deck, 'id' | 'title' | 'revision'>;
export type HistoryState = { revision: number; canUndo: boolean; canRedo: boolean };

export class StudioError extends Error {
  constructor(readonly code: 'invalid' | 'missing' | 'conflict', message: string) {
    super(message);
  }
}
