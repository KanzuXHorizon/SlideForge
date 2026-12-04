import { z } from 'zod';
import { artDirectionSchema } from './presentation.js';
import { reportSourceSchema } from './report-source.js';
import { motionTimelineSchema, transitionSchema } from './motion.js';
import { imageMaskSchema, visualDataSchema } from './visuals.js';
export { imageMaskSchema };
export type { ImageMask } from './visuals.js';
import {
  chartStyleSchema,
  commandSchema,
  deckTitle,
  displayText,
  localeTagSchema,
  linkedStatisticModeSchema,
  linkedStatisticSourceSchema,
  localizedTextSchema,
  notesSchema,
  objectShapeSchema,
  rowsSchema,
  slideBody,
  slideCommandSchema,
  slideTitle,
  smartItemsSchema,
  sourceRecordSchema,
  templateChoiceSchema,
  themeSchema,
} from './commands.js';

export { easingSchema, motionPresetIdSchema, motionPresetIds, motionTimelineSchema, transitionSchema } from './motion.js';
export type { Easing, MotionPresetId, MotionTimeline, MotionTrack, MotionProperty, Transition, TransitionPlayback } from './motion.js';
export {
  artDirectionSchema,
  colorStrategySchema,
  densityModeSchema,
  presentationActionSchema,
  presentationGenreSchema,
  presentationRequestSchema,
} from './presentation.js';
export type {
  ArtDirection,
  AudienceSnapshot,
  ColorStrategy,
  DensityMode,
  PresentationAction,
  PresentationGenre,
  PresenterSnapshot,
  Screen,
} from './presentation.js';
export { exportRequestSchema } from './export.js';
export type { ExportFidelity, ExportRequest, ExportTrackFidelity, LocalExport } from './export.js';
export { diagramDataSchema, tableDataSchema, visualDataSchema } from './visuals.js';
export type { VisualData } from './visuals.js';
export { flowchartDiagram, flowchartRouteTarget } from './flowchart.js';
export { chartRowLimits, chartSeriesLimits, isChartCategory, namedChartData, supportsNamedChartSeries, usesLegacyRowsChart } from './chart-rows.js';
export type { NamedChartData } from './chart-rows.js';
export { resolveTableData, tableLimits } from './table-data.js';
export type { TableData } from './table-data.js';
export { chartKpiComposition, linkedStatisticModes, linkedStatisticValue, linkedStatisticValueKey, visibleLinkedStatisticLimit } from './linked-statistic.js';
export type { LinkedStatistic } from './linked-statistic.js';
export { evaluateReportClaim, parseReportRecords, reportClaimSuggestion, reportNumber } from './report-source.js';
export type { ReportClaim, ReportClaimReview, ReportRefresh, ReportSource } from './report-source.js';
export { validWaterfallOrder, waterfallStages, type WaterfallStages } from './waterfall.js';
export {
  batchCommandSchema,
  commandSchema,
  createDeckCommandSchema,
  extensionTemplateIds,
  legacyTemplateIds,
  localeTagSchema,
  referenceTemplateIds,
  repairSlideRequestSchema,
  rowsSchema,
  slideCommandSchema,
  sourceRecordSchema,
  templateChoiceSchema,
  themeSchema,
} from './commands.js';
export type { LocaleTag } from './commands.js';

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

export type LocalizedText = z.infer<typeof localizedTextSchema>;
export type TranslationStatus = {
  sourceLocale: z.infer<typeof localeTagSchema>;
  locale: z.infer<typeof localeTagSchema>;
  sourceHash: string;
  translation: LocalizedText | null;
  state: 'missing' | 'draft' | 'approved' | 'stale';
};

export type TemplateChoice = z.infer<typeof templateChoiceSchema>;
export type TemplateListing = {
  id: TemplateChoice['id'];
  label: string;
  maxItems: number;
  supportedLayouts?: readonly string[];
  itemLimitsByLayout?: Readonly<Record<string, number>>;
  capability?: string;
  role?: 'visual' | 'lifecycle' | 'classic' | 'extension';
};
export type SmartItem = z.infer<typeof smartItemsSchema>[number];
export function stackItemRange(layout?: string): { min: number; max: number } {
  switch (layout) {
    case 'compare-neutral':
    case 'compare-clean':
    case 'before-after':
    case 'visual-before-after':
      return { min: 2, max: 2 };
    case 'priority-focus':
      return { min: 2, max: 5 };
    default:
      return { min: 0, max: 4 };
  }
}
export type EditableShape = z.infer<typeof objectShapeSchema>;

export const presentationModeSchema = z.enum(['live_talk', 'self_reading']);
export type PresentationMode = z.infer<typeof presentationModeSchema>;
export const exportTargetSchema = z.enum(['pptx', 'pdf', 'html', 'png', 'native']);
export type ExportTarget = z.infer<typeof exportTargetSchema>;
export const slidePurposeSchema = z.enum([
  'hook', 'context', 'thesis', 'evidence', 'comparison', 'process',
  'architecture', 'timeline', 'risk', 'decision', 'synthesis', 'closing',
]);
export type SlidePurpose = z.infer<typeof slidePurposeSchema>;
export const evidenceTypeSchema = z.enum([
  'metric', 'trend', 'comparison', 'process', 'topology', 'timeline', 'qualitative', 'missing',
]);
export type EvidenceType = z.infer<typeof evidenceTypeSchema>;
export const focalPointSchema = z.enum([
  'headline', 'number', 'chart', 'diagram', 'comparison', 'takeaway',
]);
export type FocalPoint = z.infer<typeof focalPointSchema>;
export const slideDensitySchema = z.enum(['sparse', 'balanced', 'dense']);
export type SlideDensity = z.infer<typeof slideDensitySchema>;
export const missingDataStrategySchema = z.enum([
  'none', 'qualitative_rephrase', 'mark_missing', 'target_placeholder',
]);
export type MissingDataStrategy = z.infer<typeof missingDataStrategySchema>;

export const rawBriefRequestSchema = z.strictObject({
  requestId,
  brief: z.string().trim().min(10).max(8000),
  locale: localeTagSchema.default('en-US'),
  presentationMode: presentationModeSchema.optional(),
  audience: z.string().max(120).optional(),
  slideCount: z.number().int().min(3).max(20).optional(),
  exportTarget: exportTargetSchema.optional(),
  theme: themeSchema.optional(),
  lockedTitles: z.array(deckTitle).max(20).optional(),
  data: z.strictObject({
    rows: rowsSchema.optional(),
    metrics: z.array(z.strictObject({
      label: displayText.max(80),
      value: displayText.max(40),
      baselineValue: displayText.max(40).optional(),
      delta: displayText.max(40).optional(),
      kind: z.enum(['achieved', 'target', 'baseline']).optional(),
      note: displayText.max(120).optional(),
    })).max(8).optional(),
  }).optional(),
});
export type RawBriefRequest = z.infer<typeof rawBriefRequestSchema>;

export const generationRequestSchema = z.strictObject({
  requestId,
  title: deckTitle,
  subtitle: slideBody.default(''),
  locale: localeTagSchema.default('en-US'),
  includeCover: z.boolean().optional(),
  presentationMode: presentationModeSchema.optional(),
  exportTarget: exportTargetSchema.optional(),
  theme: themeSchema.optional(),
  artDirection: artDirectionSchema.optional(),
  slides: z.array(z.strictObject({
    title: deckTitle,
    body: slideBody.default(''),
    intent: z.enum(['auto', 'process', 'comparison', 'timeline', 'table', 'kpi', 'flowchart', 'statement', 'gantt', 'waterfall', 'cycle']).default('auto'),
    layout: z.string().max(64).optional(),
    purpose: slidePurposeSchema.optional(),
    evidenceType: evidenceTypeSchema.optional(),
    focalPoint: focalPointSchema.optional(),
    density: slideDensitySchema.optional(),
    relationToPrev: z.string().max(160).optional(),
    relationToNext: z.string().max(160).optional(),
    exactTitleLocked: z.boolean().optional(),
    missingDataStrategy: missingDataStrategySchema.optional(),
    rows: rowsSchema.default([]),
    notes: notesSchema.optional(),
    items: z.array(z.strictObject({ title: deckTitle, body: displayText.max(240).default('') })).max(8).default([]),
    visualData: visualDataSchema.optional(),
  })).min(1).max(20),
});
export type GenerationRequest = z.infer<typeof generationRequestSchema>;
export type GenerationCandidateInfo = { key: string; score: number; reason: string };
export type GenerationTrace = Array<{
  slide: number;
  attempts: string[];
  selected?: string;
  rationale?: string;
  candidates?: GenerationCandidateInfo[];
  renderSha256?: string;
}>;
export type GenerationResult =
  | { status: 'created'; deck: Deck; trace: GenerationTrace }
  | { status: 'quality-failed' | 'cancelled'; trace: GenerationTrace; issue?: string };

const slideSchema = z.strictObject({
  id: entityId,
  title: slideTitle,
  body: slideBody,
  rows: rowsSchema,
  notes: notesSchema.optional(),
  reference: referenceContent.optional(),
  motion: motionTimelineSchema.optional(),
  transition: transitionSchema.optional(),
  template: templateChoiceSchema.optional(),
  layout: z.string().max(64).optional(),
  items: smartItemsSchema.optional(),
  visualData: visualDataSchema.optional(),
  shapes: z.array(objectShapeSchema).max(100).optional(),
  lockedElements: z.array(entityId).max(100).optional(),
  groups: z.array(z.strictObject({ id: entityId, elementIds: z.array(entityId).max(50) })).max(50).optional(),
  linkedStats: z.array(z.strictObject({
    id: z.string().max(64), label: displayText.max(80), rowIndex: z.number().int().min(0).max(5),
    mode: linkedStatisticModeSchema, source: linkedStatisticSourceSchema.optional(),
  })).max(12).optional(),
  chartStyle: chartStyleSchema.optional(),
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
  folder: displayText.max(80).optional(),
  tags: z.array(displayText.max(32)).max(20).optional(),
  trashed: z.boolean().optional(),
  theme: themeSchema.optional(),
  artDirection: artDirectionSchema.optional(),
  sections: z.array(z.strictObject({ id: entityId, title: deckTitle, slideIds: z.array(entityId).max(200) })).max(100).optional(),
  sources: z.array(sourceRecordSchema).max(100).optional(),
  reportSources: z.array(reportSourceSchema).max(12).optional(),
  acknowledgedReportClaims: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u)).max(12).optional(),
  referenceTheme: referenceTheme.optional(),
  assets: z.array(assetDescriptorSchema).max(300).optional(),
  sourceLocale: localeTagSchema.optional(),
}).superRefine(({ slides, assets, reportSources }, ctx) => {
  if (new Set(reportSources?.map(({ id }) => id)).size !== (reportSources?.length ?? 0)) {
    ctx.addIssue({ code: 'custom', path: ['reportSources'], message: 'Report source identities must be unique.' });
  }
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

export type Deck = z.infer<typeof deckSchema>;
export type Slide = Deck['slides'][number];

export type Command = z.infer<typeof commandSchema>;
export type SlideCommand = z.infer<typeof slideCommandSchema>;
export type DeckSummary = Pick<Deck, 'id' | 'title' | 'revision'>;
export type HistoryState = { revision: number; canUndo: boolean; canRedo: boolean };

export class StudioError extends Error {
  constructor(readonly code: 'invalid' | 'missing' | 'conflict', message: string) {
    super(message);
  }
}
