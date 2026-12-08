import { stackItemRange, type TemplateChoice } from '@slideforge/contracts';
import { extensionTemplates, legacyTemplates, referenceTemplates, type TemplateArchetype, type TemplateDefinition } from './catalog.js';

export type { TemplateArchetype, TemplateDefinition, TemplateRole } from './catalog.js';
export { extensionTemplates, legacyTemplates, referenceTemplates } from './catalog.js';
export { sampleSlideForTemplate } from './fixtures.js';

export const templateRegistry: ReadonlyArray<TemplateDefinition> = [
  ...legacyTemplates,
  ...referenceTemplates,
  ...extensionTemplates,
];

const archetypeGuidance: Record<TemplateArchetype, Pick<TemplateDefinition, 'whenToUse' | 'avoidWhen' | 'supportedLayouts' | 'dataFields' | 'copyBudgets'>> = {
  cover: {
    whenToUse: 'Opening deck cover with title, subtitle, optional cover details (items), and optional cover artwork (reference.images).',
    avoidWhen: 'Body content slides, dense charts, or multi-step diagrams.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'reference.images', 'visualData.footer'],
    copyBudgets: { titleChars: 72, bodyChars: 140, itemTitleChars: 36, itemBodyChars: 72, maxWords: 55 },
  },
  divider: {
    whenToUse: 'Major section transitions between distinct chapters of a presentation.',
    avoidWhen: 'Short 4-5 slide talks that do not need chapter dividers.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'visualData.sectionNumber'],
    copyBudgets: { titleChars: 64, bodyChars: 120, maxWords: 35 },
  },
  statement: {
    whenToUse: 'High-impact closing takeaways, key theses, or attributed quotations (`headline2` supports `layout: "light"` or dark cover, plus optional `visualData.subtitle` eyebrow and anchor `items`).',
    avoidWhen: 'Quantitative analysis or dense multi-item comparisons.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.sourceLabel', 'visualData.footer'],
    copyBudgets: { titleChars: 72, bodyChars: 160, itemTitleChars: 44, itemBodyChars: 90, maxWords: 55 },
  },
  text: {
    whenToUse: 'Narrative prose or structured paragraphs (`text` with accent-ruled item blocks; `standard` for simple title+body+optional bar chart).',
    avoidWhen: 'Sequential workflows or comparative metrics better served by diagrams or charts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'rows', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 220, itemTitleChars: 56, itemBodyChars: 140, maxWords: 90 },
  },
  list: {
    whenToUse: 'Ordered agendas or scannable 1–3 column bullet/numbered/check lists (`textlist`, `list`, `agenda`).',
    avoidWhen: 'Concepts that benefit from spatial relationships, icons, or quantitative charts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 56, itemBodyChars: 110, maxWords: 90 },
  },
  cards: {
    whenToUse: 'Parallel non-sequential themes or highlights (`textBoxGrid`, `cards`), optionally with `icon`, `badge`, and `state`.',
    avoidWhen: 'Using 3-card grids on every consecutive slide or forcing sequential steps into unordered cards.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 48, itemBodyChars: 110, maxWords: 85 },
  },
  'icon-grid': {
    whenToUse: '2–6 distinct narrative beats or pillars paired with semantic Lucide icons (`textgrid_vertical_icons`, `icon-grid`).',
    avoidWhen: 'Decorative icon clutter or items lacking meaningful visual concepts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 42, itemBodyChars: 100, maxWords: 80 },
  },
  process: {
    whenToUse: 'Sequential multi-step workflows (`step_chevrons`, `step_boxes`, `process`) with 3–6 clear phases and optional Lucide icons.',
    avoidWhen: 'Unordered items or branching conditional logic (use `flow_chart` for branching).',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 40, itemBodyChars: 96, maxWords: 85 },
  },
  dashboard: {
    whenToUse: 'Combined summary pairing 2–3 concise cards (`items`) with quantitative `rows`.',
    avoidWhen: 'Non-quantitative narrative talks (do not fabricate metrics to fill a dashboard).',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'rows', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 80, bodyChars: 120, itemTitleChars: 40, itemBodyChars: 80, maxWords: 80 },
  },
  kpi: {
    whenToUse: 'High-priority measured outcomes (`big-numbers`, `action-number`) with `visualData.metrics` and explicit units/deltas.',
    avoidWhen: 'Fabricated numbers or unverified estimates.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.metrics', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 75 },
  },
  chart: {
    whenToUse: 'Verified quantitative comparisons, trends, distributions, or cumulative bridges (`chart_column`, `chart_bar`, `chart_line`, `chart_area`, `chart_waterfall`, `chart_pie`, `xygraph`, `heatmap`, `radar`, `boxplot`, `histogram`).',
    avoidWhen: 'Qualitative ideas or slides without real numeric data.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'rows', 'visualData.categories', 'visualData.series', 'visualData.waterfall', 'visualData.points', 'visualData.bins', 'visualData.boxes', 'chartStyle', 'visualData.sourceLabel'],
    copyBudgets: { titleChars: 76, bodyChars: 160, maxWords: 80 },
  },
  diagram: {
    whenToUse: 'Conceptual or structural relationships: `stackDiagram` (`before-after`, `compare-neutral`), `flow_chart` (`icon-above` + `status` or branching `decision`), `architecture`, `timeline`, `vennDiagram`, `hub_and_spoke`, `orgchart`, `pyramid`, `funnel`, `swot_diagram`.',
    avoidWhen: 'Forcing unrelated ideas into arbitrary boxes and arrows.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'items', 'visualData.diagram', 'visualData.venn', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 76, bodyChars: 140, itemTitleChars: 40, itemBodyChars: 96, maxWords: 80 },
  },
  table: {
    whenToUse: 'Exact multi-column structured comparisons (`table-v2`) with explicit alignment and optional heatmap shading.',
    avoidWhen: 'Raw unformatted spreadsheet dumps exceeding readable projection density.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.table', 'visualData.sourceLabel'],
    copyBudgets: { titleChars: 80, bodyChars: 140, maxWords: 90 },
  },
  planning: {
    whenToUse: 'Schedules, roadmaps, sprints, and task tracks (`gantt_chart`, `kanban`, `calendar-month`, `calendar-week`, `horizontal-task-list`).',
    avoidWhen: 'Abstract concepts without dates, lanes, or milestones.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.diagram', 'visualData.kanban', 'visualData.calendar'],
    copyBudgets: { titleChars: 80, bodyChars: 140, maxWords: 85 },
  },
  media: {
    whenToUse: 'Image-led narratives, screenshots, circular team portraits, or multi-image mosaics (`image`, `textgrid_photos`, `collage`, `team`, `product_laptop`) backed by local assets (`items[].imageAssetSha256`, `items[].imageMask`, or `reference.images`) and 7 geometric masks.',
    avoidWhen: 'Inserting irrelevant decorative stock placeholders.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'items', 'reference.images', 'visualData.mediaMeta'],
    copyBudgets: { titleChars: 72, bodyChars: 160, itemTitleChars: 40, itemBodyChars: 80, maxWords: 75 },
  },
  academic: {
    whenToUse: 'Scholarly slides: `math`, `code`, `research-method`, `citation-list`, `bilingual`, `academic-poster`.',
    avoidWhen: 'General keynotes where formal citation/equation density hurts audience pacing.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'items', 'visualData.equation', 'visualData.codeBlock', 'visualData.research', 'visualData.citations', 'visualData.bilingual'],
    copyBudgets: { titleChars: 80, bodyChars: 160, maxWords: 90 },
  },
  widget: {
    whenToUse: 'Progress gauges (`thermometer`), timers (`countdown`, `timer`), ROI formulas (`roi_calculator`), or offline web cards (`web-view`).',
    avoidWhen: 'Static decorative gauges without meaningful numbers.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.metrics', 'visualData.countdown', 'visualData.calculator'],
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 75 },
  },
  lifecycle: {
    whenToUse: 'Explicit draft/pending placeholder (`slidePlaceholder`) during iterative deck construction.',
    avoidWhen: 'Finalized presentations ready for delivery.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'visualData.placeholder'],
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 60 },
  },
  classic: {
    whenToUse: 'Freeform element canvas (`authoring`) only when semantic templates cannot express an art-directed composition.',
    avoidWhen: 'Reusable structured slides where layout constraints prevent overlap and overflow.',
    supportedLayouts: ['default', 'blank', 'freeform'],
    dataFields: ['title', 'body', 'shapes'],
    copyBudgets: { titleChars: 80, bodyChars: 180, maxWords: 90 },
  },
};

const stackLayouts = [
  'default', 'compare-neutral', 'compare-clean', 'before-after',
  'visual-before-after', 'priority-focus', 'split-left', 'split-right',
] as const;

const cartesianChartFields = ['title', 'body', 'rows', 'visualData.categories', 'visualData.series', 'chartStyle', 'visualData.sourceLabel'] as const;
const proportionChartFields = ['title', 'body', 'rows', 'visualData.chartMode', 'visualData.valueUnit', 'visualData.sourceLabel'] as const;
const diagramGraphFields = ['title', 'body', 'visualData.diagram', 'visualData.subtitle', 'visualData.footer'] as const;

const templateOverrides: Partial<Record<TemplateChoice['id'], Partial<TemplateDefinition>>> = {
  title: {
    supportedLayouts: ['default', 'light'],
    copyBudgets: { titleChars: 72, bodyChars: 140, itemTitleChars: 36, itemBodyChars: 72, maxWords: 55 },
    engineNotes: [
      'Ignores visualData.subtitle; place the cover subtitle in slide.body.',
      'Supports 0-4 cover detail items and 0-4 reference.images; slide.rows must stay empty.',
    ],
  },
  image: {
    whenToUse: 'Hero photograph or editorial split composition (`photo-full-bleed` edge-to-edge gradient scrim, or `photo-split-left` / `photo-split-right` 50/50 split) using verified `visualData.mediaMeta.assetSha256`.',
    supportedLayouts: ['default', 'split-left', 'split-right', 'photo-full-bleed', 'photo-split-left', 'photo-split-right'],
    copyBudgets: { titleChars: 68, bodyChars: 160, maxWords: 65 },
    engineNotes: [
      'Requires a verified visualData.mediaMeta.assetSha256 (or reference.images) imported via import_asset.',
      'Supports 7 masks (`none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`) on `photo-split-left` / `photo-split-right`.',
      'Never reuse the same non-logo image across slides in a deck (DUPLICATE_NON_LOGO_IMAGE).',
    ],
  },
  textgrid_photos: {
    engineNotes: [
      'Supports 2-6 example/use-case items with per-item `items[].imageAssetSha256` and `items[].imageMask` (`none`, `rounded`, `circle`, `arch`, `pill`, `diamond`, `hexagon`).',
    ],
  },
  collage: {
    engineNotes: [
      '3 or 4 items automatically compose an asymmetric magazine mosaic; 2, 5, or 6 items compose a balanced multi-image grid.',
    ],
  },
  team: {
    engineNotes: [
      'Defaults to circular portrait masks (`circle`) when `items[].imageAssetSha256` or `reference.images[]` are supplied.',
    ],
  },
  textBoxGrid: {
    supportedLayouts: ['default', 'bento'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 48, itemBodyChars: 110, maxWords: 85 },
    engineNotes: [
      'layout: "bento" activates asymmetric hero spans for 2 to 5 items (item 0 is the hero span).',
    ],
  },
  authoring: {
    engineNotes: [
      'Omits the default canvas placeholder automatically whenever shapes, items, or images are authored, or when layout is "blank" or "freeform".',
    ],
  },
  textgrid_vertical_icons: {
    supportedLayouts: ['default', 'open-metaphor', 'bento'],
    copyBudgets: { titleChars: 80, bodyChars: 140, itemTitleChars: 40, itemBodyChars: 100, maxWords: 80 },
    engineNotes: [
      'layout: "open-metaphor" supports <= 4 unboxed items with soft icon halos.',
      'layout: "bento" supports 2 to 5 items with asymmetric hero spans.',
    ],
  },
  stackDiagram: {
    whenToUse: '2-column neutral A/B comparisons (`compare-neutral` / `compare-clean`), Before → After shifts (`before-after` / `visual-before-after`), 1-active focus vs calm set-aside (`priority-focus`), or 3-pillar emphasized comparisons.',
    avoidWhen: 'Multi-step sequential flows with >4 steps or conditional branches.',
    supportedLayouts: [...stackLayouts],
    dataFields: ['title', 'body', 'items', 'visualData.visualComparison', 'visualData.subtitle', 'visualData.footer'],
    itemLimitsByLayout: Object.fromEntries(stackLayouts.map((layout) => [layout, stackItemRange(layout)])),
    copyBudgets: { titleChars: 76, bodyChars: 140, itemTitleChars: 40, itemBodyChars: 90, maxWords: 75 },
    engineNotes: [
      'compare-neutral, compare-clean, before-after, and visual-before-after require exactly 2 populated items.',
      'priority-focus requires 2-5 items (mark 1 with state: "active"; keep set-aside item body <= 48 chars).',
      'Avoid layout: "default" on 2-item question slides (triggers BIASED_COMPARISON_ACCENT); use compare-neutral instead.',
    ],
  },
  flow_chart: {
    whenToUse: 'Directed workflows, branching decision trees (`role: "decision"`), or focused single-task progressions (`variant: "icon-above"`, `status: "active" | "planned"`).',
    avoidWhen: 'Unconnected concepts with no sequential or causal relationship.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: diagramGraphFields,
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 75 },
    engineNotes: [
      'Every node with role: "decision" must have >= 2 distinct, labeled outgoing edges (INCOMPLETE_DECISION_BRANCHES).',
      'For clean conceptual focus flows (<= 5 nodes), use variant: "icon-above" and status: "active" | "planned".',
    ],
  },
  architecture: { dataFields: diagramGraphFields },
  orgchart: { dataFields: diagramGraphFields },
  hub_and_spoke: { dataFields: diagramGraphFields },
  connection_diagram: { dataFields: diagramGraphFields },
  vennDiagram: {
    dataFields: ['title', 'body', 'items', 'visualData.venn', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 76, bodyChars: 140, itemTitleChars: 36, itemBodyChars: 80, maxWords: 75 },
    engineNotes: [
      'Every setId in visualData.venn.intersections must reference an existing items[].id (INVALID_SET_REFERENCE).',
    ],
  },
  timeline: {
    dataFields: ['title', 'body', 'items', 'visualData.timeline', 'visualData.diagram', 'visualData.subtitle', 'visualData.footer'],
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 80 },
    engineNotes: [
      'Proportional mode (visualData.timeline.mode: "proportional") requires positive numeric durations on main segments and matching totalDuration (TIMELINE_DURATION_MISMATCH / TIMELINE_SCALE_MISMATCH).',
      'Unscaled timelines without durations automatically disclose not-to-time-scale.',
    ],
  },
  headline2: {
    whenToUse: 'Bold statement or closing takeaway slide; set `layout: "light"` for paper background, `"manifesto"` for ultra-high-scale editorial display + hairline rule, or omit for dark cover.',
    avoidWhen: 'Quantitative charts or multi-row content.',
    supportedLayouts: ['default', 'light', 'manifesto'],
    copyBudgets: { titleChars: 72, bodyChars: 160, itemTitleChars: 44, itemBodyChars: 90, maxWords: 55 },
    engineNotes: [
      'layout: "default" uses dark cover surface, "light" uses paper surface, and "manifesto" renders ultra-large editorial display + hairline rule.',
      'visualData.subtitle renders as an uppercase eyebrow; supports at most 2 anchor items.',
    ],
  },
  chart_column: { dataFields: cartesianChartFields },
  chart_bar: { dataFields: cartesianChartFields },
  chart_line: {
    supportedLayouts: ['default', 'split-left', 'split-right', 'chart-kpi-lead', 'chart-kpi-endpoint'],
    dataFields: [...cartesianChartFields, 'visualData.valueUnit', 'linkedStats'],
  },
  chart_area: { dataFields: cartesianChartFields },
  compare_vertical_bars: { dataFields: cartesianChartFields },
  arrow_bars: { dataFields: cartesianChartFields },
  compare_horizontal_bars: {
    whenToUse: '2-series Before/After or baseline-vs-target gap comparisons rendered as a horizontal Dumbbell Chart with delta labels (or single-series ranked bars).',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: cartesianChartFields,
    engineNotes: [
      'Supplying 2 series in visualData.series + visualData.categories auto-renders a horizontal Dumbbell chart with delta labels.',
    ],
  },
  chart_pie: { dataFields: proportionChartFields },
  slicechart: { dataFields: proportionChartFields },
  compare_circles: { dataFields: proportionChartFields },
  visual_percentage: { dataFields: proportionChartFields },
  compare_vertical_pictograph: { dataFields: proportionChartFields },
  radial_bar_chart: { dataFields: proportionChartFields },
  compare_radial_bars: { dataFields: proportionChartFields },
  chart_waterfall: {
    whenToUse: 'Step-by-step cumulative bridges with typed `opening`, `change`, `subtotal`, and `total` stages in `visualData.waterfall`.',
    avoidWhen: 'Unrelated categories that do not sum cumulatively.',
    dataFields: ['title', 'body', 'visualData.waterfall', 'visualData.sourceLabel'],
    engineNotes: [
      'visualData.waterfall must start with kind: "opening", end with kind: "total", and omit value on subtotal/total stages.',
    ],
  },
  wordCloud: { dataFields: ['title', 'body', 'items', 'rows'] },
  xygraph: { dataFields: ['title', 'body', 'visualData.points', 'visualData.chartMode', 'visualData.sourceLabel'] },
  boxplot: { dataFields: ['title', 'body', 'visualData.boxes', 'visualData.sourceLabel'] },
  histogram: { dataFields: ['title', 'body', 'visualData.bins', 'visualData.sourceLabel'] },
  heatmap: { dataFields: ['title', 'body', 'visualData.categories', 'visualData.series', 'visualData.sourceLabel'] },
  radar: { dataFields: ['title', 'body', 'visualData.categories', 'visualData.series', 'visualData.sourceLabel'] },
  world_map: { dataFields: ['title', 'body', 'visualData.regions', 'visualData.sourceLabel'] },
  'big-numbers': {
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 75 },
    engineNotes: [
      'Use visualData.metrics with explicit value, unit, delta, and optional baselineValue, comparator, kind, or emphasis.',
    ],
  },
  thermometer: { dataFields: ['title', 'body', 'visualData.metrics'] },
  countdown: { dataFields: ['title', 'body', 'visualData.countdown'] },
  timer: { dataFields: ['title', 'body', 'visualData.countdown'] },
  roi_calculator: { dataFields: ['title', 'body', 'visualData.calculator'] },
  'web-view': { dataFields: ['title', 'body', 'visualData.mediaMeta'] },
  gantt_chart: { dataFields: ['title', 'body', 'visualData.diagram'] },
  'calendar-month': { dataFields: ['title', 'body', 'visualData.calendar'] },
  'calendar-week': { dataFields: ['title', 'body', 'visualData.calendar'] },
  kanban: { dataFields: ['title', 'body', 'visualData.kanban'] },
  'horizontal-task-list': { dataFields: ['title', 'body', 'visualData.kanban'] },
  math: { dataFields: ['title', 'body', 'visualData.equation'] },
  code: { dataFields: ['title', 'body', 'visualData.codeBlock'] },
  'research-method': { dataFields: ['title', 'body', 'visualData.research'] },
  'citation-list': { dataFields: ['title', 'body', 'visualData.citations'] },
  bilingual: {
    dataFields: ['title', 'body', 'visualData.bilingual'],
    copyBudgets: { titleChars: 80, bodyChars: 160, maxWords: 90 },
    engineNotes: [
      'Requires visualData.bilingual with primaryLocale !== secondaryLocale and populated title/body in both locales (INCOMPLETE_BILINGUAL_COPY).',
    ],
  },
  'academic-poster': { dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'] },
  'table-v2': {
    dataFields: ['title', 'body', 'rows', 'visualData.table', 'visualData.sourceLabel'],
    copyBudgets: { titleChars: 80, bodyChars: 140, maxWords: 90 },
    engineNotes: [
      'Provide headers and rows in visualData.table; setting source: "chart" binds table rows live from slide.rows.',
    ],
  },
  slidePlaceholder: {
    copyBudgets: { titleChars: 76, bodyChars: 140, maxWords: 60 },
    engineNotes: [
      'Draft-only template; replace via switch_template or move to trash before delivery (UNRESOLVED_PLACEHOLDER_SLIDE).',
    ],
  },
};

const byId = new Map<TemplateChoice['id'], TemplateDefinition>(templateRegistry.map((entry) => [entry.id, entry]));

export function describeTemplate(id: TemplateChoice['id']): TemplateDefinition {
  const found = byId.get(id);
  if (!found) throw new Error(`Missing registered template: ${id}`);
  const guide = archetypeGuidance[found.archetype];
  const extra = templateOverrides[id];
  return { ...guide, ...found, ...extra };
}
