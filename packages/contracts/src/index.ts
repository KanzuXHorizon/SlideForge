import { z } from 'zod';
import { motionTimelineSchema, transitionSchema } from './motion.js';
import { visualDataSchema } from './visuals.js';
export { easingSchema, motionPresetIdSchema, motionPresetIds, motionTimelineSchema, transitionSchema } from './motion.js';
export type { Easing, MotionPresetId, MotionTimeline, MotionTrack, MotionProperty, Transition } from './motion.js';
export { presentationActionSchema, presentationRequestSchema } from './presentation.js';
export type { AudienceSnapshot, PresentationAction, PresenterSnapshot, Screen } from './presentation.js';
export { exportRequestSchema } from './export.js';
export type { ExportFidelity, ExportRequest, LocalExport } from './export.js';
export { visualDataSchema } from './visuals.js';
export type { VisualData } from './visuals.js';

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
export const localeTagSchema = z.enum(['en-US', 'vi-VN']);
export type LocaleTag = z.infer<typeof localeTagSchema>;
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
const localizedTextSchema = z.strictObject({
  title: slideTitle, body: slideBody, sourceHash: sha256,
  status: z.enum(['draft', 'approved']), provenance: z.literal('manual'),
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;
export type TranslationStatus = {
  sourceLocale: LocaleTag;
  locale: LocaleTag;
  sourceHash: string;
  translation: LocalizedText | null;
  state: 'missing' | 'draft' | 'approved' | 'stale';
};

export const referenceTemplateIds = [
  'big-numbers', 'title', 'agenda', 'text', 'textlist', 'textBoxGrid', 'textgrid_vertical_icons',
  'textgrid_carousel', 'textgrid_photos', 'image', 'collage', 'headline2', 'section', 'wordCloud',
  'product_laptop', 'vennDiagram', 'xygraph', 'swot_diagram', 'thermometer', 'countdown', 'timer',
  'arrow_bars', 'radial_bar_chart', 'pyramid', 'funnel', 'target', 'visual_percentage', 'dashboard',
  'chart_line', 'chart_column', 'chart_bar', 'chart_waterfall', 'chart_area', 'chart_pie', 'gantt_chart',
  'compare_circles', 'compare_radial_bars', 'compare_vertical_bars', 'compare_horizontal_bars',
  'compare_vertical_pictograph', 'slicechart', 'step_chevrons', 'step_boxes', 'step_circular',
  'hub_and_spoke', 'flow_chart', 'timeline', 'cycle_diagram', 'connection_diagram', 'roi_calculator',
  'journey', 'contactus', 'long_bio', 'logogrid', 'team', 'orgchart', 'video', 'table-v2',
  'slidePlaceholder', 'stackDiagram', 'user_testimonial', 'calendar-month', 'calendar-week',
  'kanban', 'horizontal-task-list', 'authoring', 'web-view', 'action-number', 'world_map',
  'horizontal-funnel', 'sequence', 'gears', 'puzzle',
] as const;

export const extensionTemplateIds = [
  'math', 'code', 'research-method', 'citation-list', 'architecture',
  'heatmap', 'radar', 'boxplot', 'histogram', 'bilingual', 'academic-poster',
] as const;

export const legacyTemplateIds = [
  'standard', 'cover', 'cards', 'icon-grid', 'process',
] as const;

const singleOptionTemplateIds = [
  ...legacyTemplateIds,
  ...referenceTemplateIds.filter((id) => id !== 'textlist'),
  ...extensionTemplateIds,
] as const;

export const templateChoiceSchema = z.discriminatedUnion('id', [
  z.strictObject({ id: z.enum(singleOptionTemplateIds) }),
  z.strictObject({ id: z.literal('list'), columns: z.number().int().min(1).max(3).default(1), marker: z.enum(['bullet', 'number', 'check']).default('bullet') }),
  z.strictObject({ id: z.literal('textlist'), columns: z.number().int().min(1).max(3).default(1), marker: z.enum(['bullet', 'number', 'check']).default('bullet') }),
]);

const smartItems = z.array(z.strictObject({
  id: entityId, title: displayText.max(100), body: displayText.max(240),
  icon: z.enum(['circle', 'check', 'diamond']).optional(),
})).max(10).refine((items) => new Set(items.map(({ id }) => id)).size === items.length, 'Item identities must be unique.');
export type TemplateChoice = z.infer<typeof templateChoiceSchema>;
export type TemplateListing = {
  id: TemplateChoice['id'];
  label: string;
  maxItems: number;
  capability?: string;
  role?: 'visual' | 'lifecycle' | 'classic' | 'extension';
};
export type SmartItem = z.infer<typeof smartItems>[number];
const rectGeometry = z.strictObject({
  x: z.number().min(-1920).max(3840), y: z.number().min(-1080).max(2160),
  width: z.number().positive().max(3840), height: z.number().positive().max(2160),
});
const objectShape = z.strictObject({
  id: entityId, geometry: rectGeometry,
  shape: z.enum(['rectangle', 'rounded', 'ellipse']),
  fill: z.string().regex(/^#[a-fA-F0-9]{6}$/u),
});
export type EditableShape = z.infer<typeof objectShape>;

export const generationRequestSchema = z.strictObject({
  requestId, title: deckTitle, subtitle: slideBody.default(''), locale: localeTagSchema.default('en-US'),
  slides: z.array(z.strictObject({
    title: deckTitle, body: slideBody.default(''), intent: z.enum(['auto', 'process', 'comparison']).default('auto'),
    rows: rows.default([]), notes: notes.optional(),
    items: z.array(z.strictObject({ title: deckTitle, body: displayText.max(240).default('') })).max(8).default([]),
  })).min(1).max(19),
});
export type GenerationRequest = z.infer<typeof generationRequestSchema>;
export type GenerationTrace = Array<{ slide: number; attempts: string[]; renderSha256?: string }>;
export type GenerationResult =
  | { status: 'created'; deck: Deck; trace: GenerationTrace }
  | { status: 'quality-failed'; trace: GenerationTrace; issue?: string };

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
  visualData: visualDataSchema.optional(),
  shapes: z.array(objectShape).max(100).optional(),
  hidden: z.boolean().optional(),
  trashed: z.boolean().optional(),
  translations: z.partialRecord(localeTagSchema, localizedTextSchema).optional(),
});

export const deckSchema = z.strictObject({
  version: z.literal(1),
  id: entityId,
  revision: z.number().int().positive(),
  title: deckTitle,
  slides: z.array(slideSchema).min(1).max(200),
  referenceTheme: referenceTheme.optional(),
  assets: z.array(assetDescriptorSchema).max(300).optional(),
  sourceLocale: localeTagSchema.optional(),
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
  z.strictObject({ operation: z.literal('updateVisualData'), slideId: entityId, visualData: visualDataSchema }),
  z.strictObject({ operation: z.literal('insertElement'), slideId: entityId, element: objectShape }),
  z.strictObject({ operation: z.literal('updateTransform'), slideId: entityId, elementId: entityId, geometry: rectGeometry }),
  z.strictObject({ operation: z.literal('updateStyle'), slideId: entityId, elementId: entityId, fill: z.string().regex(/^#[a-fA-F0-9]{6}$/u) }),
  z.strictObject({ operation: z.literal('removeElement'), slideId: entityId, elementId: entityId }),
  z.strictObject({
    operation: z.literal('reviewTranslation'), slideId: entityId, locale: localeTagSchema,
    translation: localizedTextSchema,
  }),
]);

const revisionGuard = { deckId: entityId, expectedRevision: z.number().int().positive(), requestId };
const historyCommand = z.strictObject({ operation: z.enum(['undo', 'redo']) });

export const createDeckCommandSchema = z.strictObject({ operation: z.literal('createDeck'), title: deckTitle, requestId, locale: localeTagSchema.optional() });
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
