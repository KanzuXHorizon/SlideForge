import type { TemplateChoice } from '@slideforge/contracts';
import { extensionTemplates, legacyTemplates, referenceTemplates, type TemplateArchetype, type TemplateDefinition } from './catalog.js';

export type { TemplateArchetype, TemplateDefinition, TemplateRole } from './catalog.js';
export { extensionTemplates, legacyTemplates, referenceTemplates } from './catalog.js';
export { sampleSlideForTemplate } from './fixtures.js';

export const templateRegistry: ReadonlyArray<TemplateDefinition> = [
  ...legacyTemplates,
  ...referenceTemplates,
  ...extensionTemplates,
];

const archetypeGuidance: Record<TemplateArchetype, Pick<TemplateDefinition, 'whenToUse' | 'avoidWhen' | 'supportedLayouts' | 'dataFields'>> = {
  cover: {
    whenToUse: 'Opening deck cover with title, subtitle, optional cover details (items), and optional cover artwork (reference.images).',
    avoidWhen: 'Body content slides, dense charts, or multi-step diagrams.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'reference.images', 'visualData.footer'],
  },
  divider: {
    whenToUse: 'Major section transitions between distinct chapters of a presentation.',
    avoidWhen: 'Short 4-5 slide talks that do not need chapter dividers.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'visualData.sectionNumber'],
  },
  statement: {
    whenToUse: 'High-impact closing takeaways, key theses, or attributed quotations (`headline2` supports `layout: "light"` or dark cover, plus optional `visualData.subtitle` eyebrow and anchor `items`).',
    avoidWhen: 'Quantitative analysis or dense multi-item comparisons.',
    supportedLayouts: ['default', 'light'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.sourceLabel', 'visualData.footer'],
  },
  text: {
    whenToUse: 'Narrative prose or structured paragraphs (`text` with accent-ruled item blocks; `standard` for simple title+body+optional bar chart).',
    avoidWhen: 'Sequential workflows or comparative metrics better served by diagrams or charts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'rows', 'visualData.subtitle', 'visualData.footer'],
  },
  list: {
    whenToUse: 'Ordered agendas or scannable 1–3 column bullet/numbered/check lists (`textlist`, `list`, `agenda`).',
    avoidWhen: 'Concepts that benefit from spatial relationships, icons, or quantitative charts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
  },
  cards: {
    whenToUse: 'Parallel non-sequential themes or highlights (`textBoxGrid`, `cards`), optionally with `icon`, `badge`, and `state`.',
    avoidWhen: 'Using 3-card grids on every consecutive slide or forcing sequential steps into unordered cards.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
  },
  'icon-grid': {
    whenToUse: '2–6 distinct narrative beats or pillars paired with semantic Lucide icons (`textgrid_vertical_icons`, `icon-grid`).',
    avoidWhen: 'Decorative icon clutter or items lacking meaningful visual concepts.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
  },
  process: {
    whenToUse: 'Sequential multi-step workflows (`step_chevrons`, `step_boxes`, `process`) with 3–6 clear phases and optional Lucide icons.',
    avoidWhen: 'Unordered items or branching conditional logic (use `flow_chart` for branching).',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'visualData.subtitle', 'visualData.footer'],
  },
  dashboard: {
    whenToUse: 'Combined summary pairing 2–3 concise cards (`items`) with quantitative `rows`.',
    avoidWhen: 'Non-quantitative narrative talks (do not fabricate metrics to fill a dashboard).',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'items', 'rows', 'visualData.subtitle', 'visualData.footer'],
  },
  kpi: {
    whenToUse: 'High-priority measured outcomes (`big-numbers`, `action-number`) with `visualData.metrics` and explicit units/deltas.',
    avoidWhen: 'Fabricated numbers or unverified estimates.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.metrics', 'visualData.subtitle', 'visualData.footer'],
  },
  chart: {
    whenToUse: 'Verified quantitative comparisons, trends, distributions, or cumulative bridges (`chart_column`, `chart_bar`, `chart_line`, `chart_area`, `chart_waterfall`, `chart_pie`, `xygraph`, `heatmap`, `radar`, `boxplot`, `histogram`).',
    avoidWhen: 'Qualitative ideas or slides without real numeric data.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'rows', 'visualData.categories', 'visualData.series', 'visualData.waterfall', 'visualData.points', 'visualData.bins', 'visualData.boxes', 'chartStyle', 'visualData.sourceLabel'],
  },
  diagram: {
    whenToUse: 'Conceptual or structural relationships: `stackDiagram` (`before-after`, `compare-neutral`), `flow_chart` (`icon-above` + `status` or branching `decision`), `architecture`, `timeline`, `vennDiagram`, `hub_and_spoke`, `orgchart`, `pyramid`, `funnel`, `swot_diagram`.',
    avoidWhen: 'Forcing unrelated ideas into arbitrary boxes and arrows.',
    supportedLayouts: ['default', 'split-left', 'split-right', 'before-after', 'compare-neutral'],
    dataFields: ['title', 'body', 'items', 'visualData.diagram', 'visualData.venn', 'visualData.subtitle', 'visualData.footer'],
  },
  table: {
    whenToUse: 'Exact multi-column structured comparisons (`table-v2`) with explicit alignment and optional heatmap shading.',
    avoidWhen: 'Raw unformatted spreadsheet dumps exceeding readable projection density.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.table', 'visualData.sourceLabel'],
  },
  planning: {
    whenToUse: 'Schedules, roadmaps, sprints, and task tracks (`gantt_chart`, `kanban`, `calendar-month`, `calendar-week`, `horizontal-task-list`).',
    avoidWhen: 'Abstract concepts without dates, lanes, or milestones.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.diagram', 'visualData.kanban', 'visualData.calendar'],
  },
  media: {
    whenToUse: 'Image-led narratives, screenshots, team profiles, or collages (`image`, `textgrid_photos`, `collage`, `product_laptop`) backed by local assets.',
    avoidWhen: 'Inserting irrelevant decorative stock placeholders.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'items', 'reference.images', 'visualData.mediaMeta'],
  },
  academic: {
    whenToUse: 'Scholarly slides: `math`, `code`, `research-method`, `citation-list`, `bilingual`, `academic-poster`.',
    avoidWhen: 'General keynotes where formal citation/equation density hurts audience pacing.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'items', 'visualData.equation', 'visualData.codeBlock', 'visualData.research', 'visualData.citations', 'visualData.bilingual'],
  },
  widget: {
    whenToUse: 'Progress gauges (`thermometer`), timers (`countdown`, `timer`), ROI formulas (`roi_calculator`), or offline web cards (`web-view`).',
    avoidWhen: 'Static decorative gauges without meaningful numbers.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
    dataFields: ['title', 'body', 'visualData.metrics', 'visualData.countdown', 'visualData.calculator'],
  },
  lifecycle: {
    whenToUse: 'Explicit draft/pending placeholder (`slidePlaceholder`) during iterative deck construction.',
    avoidWhen: 'Finalized presentations ready for delivery.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'visualData.placeholder'],
  },
  classic: {
    whenToUse: 'Freeform element canvas (`authoring`) only when semantic templates cannot express an art-directed composition.',
    avoidWhen: 'Reusable structured slides where layout constraints prevent overlap and overflow.',
    supportedLayouts: ['default'],
    dataFields: ['title', 'body', 'shapes'],
  },
};

const templateOverrides: Partial<Record<TemplateChoice['id'], Partial<TemplateDefinition>>> = {
  title: {
    supportedLayouts: ['default', 'photo-full-bleed'],
  },
  image: {
    whenToUse: 'Hero photograph or editorial split composition (`photo-full-bleed` edge-to-edge gradient scrim, or `photo-split-left` / `photo-split-right` 50/50 split) using verified `visualData.mediaMeta.assetSha256`.',
    supportedLayouts: ['default', 'split-left', 'split-right', 'photo-full-bleed', 'photo-split-left', 'photo-split-right'],
  },
  textBoxGrid: {
    supportedLayouts: ['default', 'bento', 'split-left', 'split-right'],
  },
  textgrid_vertical_icons: {
    supportedLayouts: ['default', 'open-metaphor', 'bento', 'split-left', 'split-right'],
  },
  stackDiagram: {
    whenToUse: '2-column neutral A/B comparisons (`compare-neutral` / `compare-clean`), Before → After shifts (`before-after` / `visual-before-after`), 1-active focus vs calm set-aside (`priority-focus`), or 3-pillar emphasized comparisons.',
    avoidWhen: 'Multi-step sequential flows with >4 steps or conditional branches.',
    supportedLayouts: ['default', 'compare-neutral', 'compare-clean', 'before-after', 'visual-before-after', 'priority-focus', 'split-left', 'split-right'],
  },
  flow_chart: {
    whenToUse: 'Directed workflows, branching decision trees (`role: "decision"`), or focused single-task progressions (`variant: "icon-above"`, `status: "active" | "planned"`).',
    avoidWhen: 'Unconnected concepts with no sequential or causal relationship.',
    supportedLayouts: ['default', 'split-left', 'split-right'],
  },
  headline2: {
    whenToUse: 'Bold statement or closing takeaway slide; set `layout: "light"` for paper background, `"manifesto"` for ultra-high-scale editorial display + hairline rule, or omit for dark cover.',
    avoidWhen: 'Quantitative charts or multi-row content.',
    supportedLayouts: ['default', 'light', 'manifesto'],
  },
  compare_horizontal_bars: {
    whenToUse: '2-series Before/After or baseline-vs-target gap comparisons rendered as a horizontal Dumbbell Chart with delta labels (or single-series ranked bars).',
    supportedLayouts: ['default', 'split-left', 'split-right'],
  },
  chart_waterfall: {
    whenToUse: 'Step-by-step cumulative bridges with typed `opening`, `change`, `subtotal`, and `total` stages in `visualData.waterfall`.',
    avoidWhen: 'Unrelated categories that do not sum cumulatively.',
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
