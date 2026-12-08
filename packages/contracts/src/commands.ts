import { z } from 'zod';
import { motionTimelineSchema, transitionSchema } from './motion.js';
import { diagramDataSchema, imageMaskSchema, tableDataSchema, visualDataSchema } from './visuals.js';
import { chartCategoryPattern, chartRowLimits, displayTextPattern } from './chart-rows.js';
import { linkedStatisticModes } from './linked-statistic.js';
import { reportSourceSchema } from './report-source.js';

const entityId = z.uuid();
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const requestId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
export const localeTagSchema = z.enum(['en-US', 'vi-VN']);
export type LocaleTag = z.infer<typeof localeTagSchema>;

export const displayText = z.string().regex(displayTextPattern, 'Contains an unsupported control character.');
export const deckTitle = displayText.trim().min(1).max(100);
export const slideTitle = displayText.max(100);
export const slideBody = displayText.max(320);
export const notesSchema = displayText.max(65000);
const hexColor = z.string().regex(/^#[a-fA-F0-9]{6}$/u);
export const linkedStatisticModeSchema = z.enum(linkedStatisticModes);
const statisticSourceLabel = displayText.min(1).max(120);
export const linkedStatisticSourceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('rows'), category: statisticSourceLabel.optional() }),
  z.strictObject({ kind: z.literal('series'), name: statisticSourceLabel, category: statisticSourceLabel.optional() }),
]);

export const chartStyleSchema = z.strictObject({
  accent: hexColor.optional(),
  showLegend: z.boolean().optional(),
  mode: z.enum(['grouped', 'stacked', 'bar', 'column']).optional(),
  container: z.enum(['open', 'framed']).optional(),
  showEndLabels: z.boolean().optional(),
  focusSeriesIndex: z.number().int().min(0).max(11).nullable().optional(),
  referenceLine: z.strictObject({
    label: displayText.trim().min(1).max(80),
    value: z.number().min(-1e12).max(1e12),
  }).nullable().optional(),
});

export const rowsSchema = z.array(z.strictObject({
  label: displayText.trim().min(1).max(chartRowLimits.labelLength).regex(chartCategoryPattern, 'Use a single-line category.'),
  value: z.number().min(-chartRowLimits.absoluteValue).max(chartRowLimits.absoluteValue),
})).max(chartRowLimits.count);

export const localizedTextSchema = z.strictObject({
  title: slideTitle, body: slideBody, sourceHash: sha256,
  status: z.enum(['draft', 'approved']), provenance: z.literal('manual'),
});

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

export const smartItemsSchema = z.array(z.strictObject({
  id: entityId, title: displayText.max(100), body: displayText.max(240),
  icon: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
  badge: displayText.max(40).optional(),
  state: z.enum(['default', 'active', 'muted', 'before', 'after']).optional(),
  accentColor: hexColor.optional(),
  imageAssetSha256: sha256.optional(),
  imageMask: imageMaskSchema.optional(),
})).max(10).refine((items) => new Set(items.map(({ id }) => id)).size === items.length, 'Item identities must be unique.');

export const rectGeometrySchema = z.strictObject({
  x: z.number().min(-1920).max(3840), y: z.number().min(-1080).max(2160),
  width: z.number().positive().max(3840), height: z.number().positive().max(2160),
});

export const objectShapeSchema = z.strictObject({
  id: entityId, geometry: rectGeometrySchema,
  shape: z.enum(['rectangle', 'rounded', 'ellipse', 'text', 'image']),
  fill: hexColor,
  locked: z.boolean().optional(),
  groupId: entityId.optional(),
  rotationDeg: z.number().min(-360).max(360).optional(),
  assetSha256: sha256.optional(),
  alt: displayText.max(400).optional(),
  crop: z.strictObject({
    x: z.number().min(0).max(1), y: z.number().min(0).max(1),
    width: z.number().positive().max(1), height: z.number().positive().max(1),
  }).optional(),
  text: displayText.max(400).optional(),
});

export const brandKitSchema = z.strictObject({
  organization: displayText.max(80).optional(),
  primaryLogoSha256: sha256.optional(),
  darkLogoSha256: sha256.optional(),
  logoPlacement: z.enum(['top-right', 'bottom-right', 'bottom-left', 'none']).optional(),
  logoMaxHeight: z.number().min(24).max(96).optional(),
  secondaryAccent: hexColor.optional(),
});

export const slideMasterSchema = z.strictObject({
  header: z.strictObject({
    show: z.boolean().optional(),
    style: z.enum(['theme', 'minimal', 'none']).optional(),
    label: displayText.max(60).optional(),
    showProgress: z.boolean().optional(),
  }).optional(),
  footer: z.strictObject({
    left: displayText.max(120).optional(),
    center: displayText.max(120).optional(),
    right: displayText.max(120).optional(),
    showSlideNumber: z.boolean().optional(),
    showTotalSlides: z.boolean().optional(),
  }).optional(),
  suppressOn: z.array(z.enum(['cover', 'divider', 'statement', 'photo'])).max(4).optional(),
});

export const themeSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  name: displayText.trim().min(1).max(80),
  accent: hexColor.optional(),
  background: hexColor.optional(),
  brand: brandKitSchema.optional(),
  master: slideMasterSchema.optional(),
});

export const sourceRecordSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  title: displayText.trim().min(1).max(200),
  url: displayText.max(300).optional(),
  citation: displayText.max(400).optional(),
});

const singleTrack = motionTimelineSchema.shape.tracks.element;

export const slideCommandSchema = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('renameDeck'), title: deckTitle }),
  z.strictObject({ operation: z.literal('duplicateDeck'), newDeckId: entityId, title: deckTitle.optional() }),
  z.strictObject({ operation: z.literal('moveDeck'), folder: displayText.max(80) }),
  z.strictObject({ operation: z.literal('trashDeck') }),
  z.strictObject({ operation: z.literal('restoreDeck') }),
  z.strictObject({ operation: z.literal('updateDeckTags'), tags: z.array(displayText.trim().min(1).max(32)).max(20) }),
  z.strictObject({ operation: z.literal('createSection'), sectionId: entityId, title: deckTitle, slideIds: z.array(entityId).max(200).default([]) }),
  z.strictObject({ operation: z.literal('renameSection'), sectionId: entityId, title: deckTitle }),
  z.strictObject({ operation: z.literal('reorderSections'), order: z.array(entityId).min(1).max(100) }),
  z.strictObject({ operation: z.literal('removeSection'), sectionId: entityId }),
  z.strictObject({ operation: z.literal('createTheme'), theme: themeSchema }),
  z.strictObject({ operation: z.literal('updateTheme'), theme: themeSchema }),
  z.strictObject({ operation: z.literal('applyTheme'), theme: themeSchema }),
  z.strictObject({
    operation: z.literal('copySlidesAcrossDecks'), sourceDeckId: entityId, sourceRevision: z.number().int().positive().optional(),
    slideIds: z.array(entityId).min(1).max(50), afterId: entityId.optional(),
  }),
  z.strictObject({ operation: z.literal('addSlide'), slideId: entityId, afterId: entityId.optional(), template: templateChoiceSchema.optional() }),
  z.strictObject({ operation: z.literal('duplicateSlide'), slideId: entityId, newSlideId: entityId }),
  z.strictObject({ operation: z.literal('reorderSlides'), order: z.array(entityId).min(1).max(200) }),
  z.strictObject({ operation: z.literal('setSlideHidden'), slideId: entityId, hidden: z.boolean() }),
  z.strictObject({ operation: z.enum(['trashSlide', 'restoreSlide']), slideId: entityId }),
  z.strictObject({ operation: z.literal('setSlideLayout'), slideId: entityId, layout: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) }),
  z.strictObject({ operation: z.literal('switchTemplate'), slideId: entityId, template: templateChoiceSchema }),
  z.strictObject({ operation: z.literal('convertToClassic'), slideId: entityId }),
  z.strictObject({ operation: z.literal('updateSlide'), slideId: entityId, title: slideTitle.optional(), body: slideBody.optional(), notes: notesSchema.optional(), layout: z.string().max(64).optional() }),
  z.strictObject({ operation: z.literal('updateText'), slideId: entityId, title: slideTitle, body: slideBody }),
  z.strictObject({ operation: z.literal('createDataset'), slideId: entityId, rows: rowsSchema }),
  z.strictObject({ operation: z.literal('updateDataset'), slideId: entityId, rows: rowsSchema }),
  z.strictObject({ operation: z.literal('updateReportSource'), source: reportSourceSchema }),
  z.strictObject({ operation: z.literal('reviewReportClaim'), sourceId: reportSourceSchema.shape.id, decision: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('keep') }),
    z.strictObject({ kind: z.literal('correct'), title: slideTitle.trim().min(1) }),
  ]) }),
  z.strictObject({ operation: z.literal('linkStatistic'), slideId: entityId, statId: z.string().max(64), label: displayText.max(80),
    rowIndex: z.number().int().min(0).max(5).default(0), mode: linkedStatisticModeSchema.default('value'), source: linkedStatisticSourceSchema.optional() }),
  z.strictObject({ operation: z.literal('unlinkStatistic'), slideId: entityId, statId: z.string().max(64) }),
  z.strictObject({ operation: z.literal('updateChartStyle'), slideId: entityId, style: chartStyleSchema }),
  z.strictObject({ operation: z.literal('updateTable'), slideId: entityId, table: tableDataSchema }),
  z.strictObject({ operation: z.literal('updateDiagram'), slideId: entityId, diagram: diagramDataSchema }),
  z.strictObject({ operation: z.literal('updateNotes'), slideId: entityId, notes: notesSchema }),
  z.strictObject({ operation: z.literal('updateMotion'), slideId: entityId, motion: motionTimelineSchema }),
  z.strictObject({
    operation: z.literal('autoChoreograph'),
    slideId: entityId,
    style: z.enum(['cinema', 'subtle', 'energetic']).optional(),
    preset: z.enum(['cinema', 'subtle', 'energetic']).optional(),
    trigger: z.enum(['onEnter', 'onClick']).optional(),
    staggerMs: z.number().int().min(40).max(500).optional(),
    packetRepeat: z.number().int().min(1).max(5).optional(),
    transition: transitionSchema.optional(),
  }),
  z.strictObject({ operation: z.literal('setTransition'), slideId: entityId, transition: transitionSchema }),
  z.strictObject({ operation: z.literal('addMotionTrack'), slideId: entityId, stageTrigger: z.enum(['onClick', 'onEnter', 'atTime']).default('onEnter'), track: singleTrack }),
  z.strictObject({ operation: z.literal('updateKeyframes'), slideId: entityId, trackId: z.string().max(160), keyframes: singleTrack.shape.keyframes }),
  z.strictObject({ operation: z.literal('removeMotionTrack'), slideId: entityId, trackId: z.string().max(160) }),
  z.strictObject({ operation: z.literal('updateSmartItems'), slideId: entityId, items: smartItemsSchema }),
  z.strictObject({ operation: z.literal('updateVisualData'), slideId: entityId, visualData: visualDataSchema }),
  z.strictObject({ operation: z.literal('insertElement'), slideId: entityId, element: objectShapeSchema }),
  z.strictObject({ operation: z.literal('duplicateElement'), slideId: entityId, elementId: entityId, newElementId: entityId }),
  z.strictObject({ operation: z.literal('updateTransform'), slideId: entityId, elementId: entityId, geometry: rectGeometrySchema, rotationDeg: z.number().min(-360).max(360).optional() }),
  z.strictObject({ operation: z.literal('updateStyle'), slideId: entityId, elementId: entityId, fill: hexColor.optional(), alt: displayText.max(400).optional(), text: displayText.max(400).optional() }),
  z.strictObject({ operation: z.literal('removeElement'), slideId: entityId, elementId: entityId }),
  z.strictObject({ operation: z.literal('groupElements'), slideId: entityId, groupId: entityId, elementIds: z.array(entityId).min(2).max(50) }),
  z.strictObject({ operation: z.literal('ungroupElements'), slideId: entityId, groupId: entityId }),
  z.strictObject({ operation: z.literal('reorderLayers'), slideId: entityId, order: z.array(entityId).min(1).max(100) }),
  z.strictObject({ operation: z.literal('alignElements'), slideId: entityId, elementIds: z.array(entityId).min(2).max(50), align: z.enum(['left', 'center', 'right', 'top', 'middle', 'bottom']) }),
  z.strictObject({ operation: z.literal('distributeElements'), slideId: entityId, elementIds: z.array(entityId).min(3).max(50), axis: z.enum(['horizontal', 'vertical']) }),
  z.strictObject({ operation: z.literal('setElementLock'), slideId: entityId, elementId: entityId, locked: z.boolean() }),
  z.strictObject({ operation: z.literal('updateImageCrop'), slideId: entityId, elementId: entityId, crop: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), width: z.number().positive().max(1), height: z.number().positive().max(1) }) }),
  z.strictObject({ operation: z.literal('replaceAsset'), slideId: entityId, elementId: entityId, assetSha256: sha256 }),
  z.strictObject({ operation: z.literal('upsertSource'), source: sourceRecordSchema }),
  z.strictObject({ operation: z.literal('requestTranslation'), slideId: entityId, locale: localeTagSchema, draftTitle: slideTitle.optional(), draftBody: slideBody.optional() }),
  z.strictObject({ operation: z.literal('reviewTranslation'), slideId: entityId, locale: localeTagSchema, translation: localizedTextSchema }),
]);

const revisionGuard = { deckId: entityId, expectedRevision: z.number().int().positive(), requestId };
const historyCommand = z.strictObject({ operation: z.enum(['undo', 'redo']) });

export const createDeckCommandSchema = z.strictObject({ operation: z.literal('createDeck'), title: deckTitle, requestId, locale: localeTagSchema.optional() });
export const batchCommandSchema = z.strictObject({
  operation: z.literal('batch_commands'),
  ...revisionGuard,
  commands: z.union([z.tuple([historyCommand]), z.array(slideCommandSchema).min(1).max(40)]),
});

export const repairSlideRequestSchema = z.strictObject({
  deckId: entityId,
  expectedRevision: z.number().int().positive(),
  slideId: entityId,
  requestId,
  dryRun: z.boolean().optional(),
  scope: z.enum(['auto', 'layout', 'template']).optional(),
});

export const commandSchema = z.discriminatedUnion('operation', [
  createDeckCommandSchema,
  z.strictObject({ operation: z.literal('restoreRevision'), ...revisionGuard, revision: z.number().int().positive() }),
  batchCommandSchema,
]);
