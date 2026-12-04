import { z } from 'zod';
import { validWaterfallOrder } from './waterfall.js';
import { chartSeriesLimits } from './chart-rows.js';
import { tableLimits } from './table-data.js';

// eslint-disable-next-line no-control-regex -- XML 1.0 permits tab, LF and CR in text.
const safeText = z.string().regex(/^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u, 'Contains an unsupported control character.');
const shortLabel = safeText.max(120);
const chartLabel = safeText.max(chartSeriesLimits.labelLength);
const mediumText = safeText.max(400);
const stageLabel = shortLabel.trim().min(1);
const stageValue = z.number().min(-1e12).max(1e12);
const waterfallStagesSchema = z.array(z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('opening'), label: stageLabel, value: stageValue }),
  z.strictObject({ kind: z.literal('change'), label: stageLabel, value: stageValue }),
  z.strictObject({ kind: z.literal('subtotal'), label: stageLabel }),
  z.strictObject({ kind: z.literal('total'), label: stageLabel }),
])).max(12).refine(validWaterfallOrder,
  'An opening amount goes first, and a total goes last. A subtotal or total must follow a numeric stage.');

export const imageMaskSchema = z.enum(['none', 'rounded', 'circle', 'arch', 'pill', 'diamond', 'hexagon']);
export type ImageMask = z.infer<typeof imageMaskSchema>;

export const metricEntrySchema = z.strictObject({
  id: z.string().max(64).optional(),
  label: shortLabel,
  value: z.number().min(-1e12).max(1e12),
  unit: safeText.max(32).optional(),
  delta: safeText.max(40).optional(),
  context: mediumText.optional(),
  baselineValue: z.number().min(-1e12).max(1e12).optional(),
  baselineLabel: shortLabel.optional(),
  targetLabel: shortLabel.optional(),
  comparator: z.enum(['<=', '>=', '=', '<', '>', '≈']).optional(),
  kind: z.enum(['target', 'actual', 'baseline', 'estimate']).optional(),
  emphasis: z.enum(['hero', 'standard']).optional(),
});

export const visualSeriesSchema = z.strictObject({
  name: chartLabel,
  values: z.array(z.number().min(-chartSeriesLimits.absoluteValue).max(chartSeriesLimits.absoluteValue).nullable()).max(chartSeriesLimits.categories),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/u).optional(),
});

export const scatterPointSchema = z.strictObject({
  x: z.number().min(-1e9).max(1e9),
  y: z.number().min(-1e9).max(1e9),
  label: shortLabel.optional(),
  size: z.number().positive().max(1e9).optional(),
  group: shortLabel.optional(),
});

export const boxPlotGroupSchema = z.strictObject({
  label: shortLabel,
  min: z.number().min(-1e9).max(1e9),
  q1: z.number().min(-1e9).max(1e9),
  median: z.number().min(-1e9).max(1e9),
  q3: z.number().min(-1e9).max(1e9),
  max: z.number().min(-1e9).max(1e9),
}).refine((b) => b.min <= b.q1 && b.q1 <= b.median && b.median <= b.q3 && b.q3 <= b.max, 'Box plot quartiles must be non-decreasing.');

export const diagramNodeSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/),
  label: shortLabel,
  sublabel: mediumText.optional(),
  role: z.enum([
    'start', 'step', 'process', 'decision', 'hub', 'spoke', 'end', 'person', 'actor',
    'service', 'database', 'storage', 'api', 'server', 'queue', 'document', 'module',
    'component', 'state', 'milestone', 'external', 'input', 'output',
  ]).optional(),
  icon: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
  variant: z.enum([
    'default', 'minimal', 'icon-leading', 'icon-above', 'circle', 'filled',
    'outlined', 'editorial', 'service-card', 'database', 'decision', 'status',
  ]).optional(),
  parentId: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/).optional(),
  lane: shortLabel.optional(),
  start: z.number().min(0).max(1000).optional(),
  end: z.number().min(0).max(1000).optional(),
  date: shortLabel.optional(),
  status: z.enum(['planned', 'active', 'done', 'milestone']).optional(),
  ports: z.array(shortLabel).max(6).optional(),
});

export const diagramEdgeSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/).optional(),
  emphasis: z.literal('primary').optional(),
  from: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/),
  to: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/),
  label: shortLabel.optional(),
}).refine((edge) => !edge.emphasis || Boolean(edge.id), { message: 'Emphasized edges require a stable id.', path: ['id'] });

export const tableDataSchema = z.strictObject({
  headers: z.array(shortLabel).min(1).max(tableLimits.columns),
  rows: z.array(z.array(z.union([shortLabel, z.number(), z.null()])).max(tableLimits.columns)).max(tableLimits.rows),
  align: z.array(z.enum(['left', 'right', 'center'])).max(tableLimits.columns).optional(),
  source: z.literal('chart').optional(),
  heatmap: z.boolean().optional(),
  highlightRow: z.number().int().min(0).max(23).optional(),
  summaryRow: z.boolean().optional(),
});

export const diagramRuleSchema = z.strictObject({
  condition: shortLabel,
  action: mediumText,
  icon: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
});

export const diagramDataSchema = z.strictObject({
  nodes: z.array(diagramNodeSchema).max(32),
  edges: z.array(diagramEdgeSchema).max(64).optional(),
  rules: z.array(diagramRuleSchema).max(6).optional(),
}).refine(({ edges }) => {
  const ids = edges?.flatMap(({ id }) => id ? [id] : []) ?? [];
  return new Set(ids).size === ids.length;
}, { message: 'Edge IDs must be unique within a diagram.', path: ['edges'] });

export const timelineSegmentSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/).optional(),
  label: shortLabel,
  detail: mediumText.optional(),
  duration: z.number().positive().max(1e6).optional(),
  kind: z.enum(['main', 'qa', 'buffer', 'milestone']).optional(),
  owner: shortLabel.optional(),
});

export const timelineDataSchema = z.strictObject({
  mode: z.enum(['proportional', 'sequence']).default('proportional'),
  unit: safeText.max(24).optional(),
  totalDuration: z.number().positive().max(1e6).optional(),
  segments: z.array(timelineSegmentSchema).min(1).max(10),
  sidePanel: z.strictObject({
    title: shortLabel,
    bullets: z.array(mediumText).min(1).max(8),
  }).optional(),
});

export const visualDataSchema = z.strictObject({
  subtitle: mediumText.optional(),
  footer: shortLabel.optional(),
  sourceLabel: mediumText.optional(),
  sectionNumber: shortLabel.optional(),
  metrics: z.array(metricEntrySchema).max(12).optional(),
  categories: z.array(chartLabel).max(chartSeriesLimits.categories).optional(),
  series: z.array(visualSeriesSchema).max(chartSeriesLimits.count).optional(),
  chartMode: z.enum(['grouped', 'stacked', 'donut', 'pie', 'heatmap', 'quadrant']).optional(),
  valueUnit: safeText.max(32).optional(),
  waterfall: waterfallStagesSchema.optional(),
  points: z.array(scatterPointSchema).max(120).optional(),
  bins: z.array(z.strictObject({ label: shortLabel, count: z.number().int().min(0).max(1e9) })).max(32).optional(),
  boxes: z.array(boxPlotGroupSchema).max(12).optional(),
  table: tableDataSchema.optional(),
  diagram: diagramDataSchema.optional(),
  timeline: timelineDataSchema.optional(),
  venn: z.strictObject({
    intersections: z.array(z.strictObject({
      setIds: z.array(z.uuid()).min(2).max(4)
        .refine((ids) => new Set(ids).size === ids.length, 'An intersection must reference distinct sets.'),
      label: shortLabel.refine((label) => Boolean(label.trim()), 'An intersection needs a label.'),
    })).max(12),
  }).optional(),
  equation: z.strictObject({
    latex: safeText.max(600),
    caption: mediumText.optional(),
    variables: z.array(z.strictObject({ symbol: shortLabel, description: mediumText })).max(12).optional(),
  }).optional(),
  codeBlock: z.strictObject({
    language: safeText.max(32),
    code: safeText.max(4000),
    highlightLines: z.array(z.number().int().positive().max(200)).max(50).optional(),
  }).optional(),
  citations: z.array(z.strictObject({
    key: shortLabel,
    authors: shortLabel,
    year: z.number().int().min(1400).max(2100),
    title: mediumText,
    venue: shortLabel,
  })).max(20).optional(),
  research: z.strictObject({
    question: mediumText,
    method: mediumText,
    sample: mediumText,
    results: mediumText,
    limitation: mediumText,
    source: mediumText,
  }).optional(),
  calendar: z.strictObject({
    monthLabel: shortLabel.optional(),
    timezone: shortLabel.optional(),
    days: z.array(z.strictObject({
      day: z.number().int().min(1).max(31),
      label: shortLabel.optional(),
      events: z.array(shortLabel).max(4).optional(),
    })).max(31).optional(),
    weekEvents: z.array(z.strictObject({
      day: shortLabel,
      startHour: z.number().min(0).max(24),
      endHour: z.number().min(0).max(24),
      title: shortLabel,
    })).max(24).optional(),
  }).optional(),
  kanban: z.array(z.strictObject({
    lane: shortLabel,
    cards: z.array(z.strictObject({
      title: shortLabel,
      tag: shortLabel.optional(),
      done: z.boolean().optional(),
      percent: z.number().min(0).max(100).optional(),
    })).max(8),
  })).max(6).optional(),
  calculator: z.strictObject({
    label: shortLabel,
    inputs: z.array(z.strictObject({ name: shortLabel, value: z.number().min(-1e12).max(1e12), unit: safeText.max(24).optional() })).min(2).max(6),
    formula: z.enum(['roi', 'margin', 'growth']),
    resultUnit: safeText.max(24).optional(),
  }).optional(),
  regions: z.array(z.strictObject({
    iso: z.enum(['NA', 'SA', 'EU', 'AF', 'AS', 'OC']),
    name: shortLabel,
    value: z.number().min(-1e9).max(1e9),
  })).max(12).optional(),
  countdown: z.strictObject({
    targetLabel: shortLabel,
    remaining: shortLabel,
    timezone: shortLabel,
    frozen: z.boolean(),
  }).optional(),
  mediaMeta: z.strictObject({
    url: shortLabel.optional(),
    assetSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    caption: mediumText.optional(),
    alt: mediumText.optional(),
    durationSec: z.number().min(0).max(86400).optional(),
    mime: safeText.max(64).optional(),
    crop: z.strictObject({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      width: z.number().positive().max(1),
      height: z.number().positive().max(1),
    }).optional(),
    fit: z.enum(['contain', 'cover']).optional(),
    overlay: z.enum(['none', 'dark-scrim', 'gradient-bottom', 'gradient-left']).optional(),
    mask: imageMaskSchema.optional(),
  }).optional(),
  masterOverride: z.strictObject({
    hideHeader: z.boolean().optional(),
    hideFooter: z.boolean().optional(),
    hideLogo: z.boolean().optional(),
    headerStyle: z.enum(['theme', 'minimal', 'none']).optional(),
  }).optional(),
  visualComparison: z.strictObject({
    beforeLines: z.number().int().min(4).max(14).optional(),
    afterHeadline: shortLabel.optional(),
    afterIcon: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
  }).optional(),
  placeholder: z.strictObject({
    state: z.enum(['draft', 'generating', 'failed']),
    message: mediumText,
    canRetry: z.boolean(),
  }).optional(),
  bilingual: z.strictObject({
    primaryLocale: z.enum(['en-US', 'vi-VN']),
    secondaryLocale: z.enum(['en-US', 'vi-VN']),
    primaryTitle: shortLabel,
    primaryBody: mediumText,
    secondaryTitle: shortLabel,
    secondaryBody: mediumText,
  }).optional(),
});

export type VisualData = z.infer<typeof visualDataSchema>;
