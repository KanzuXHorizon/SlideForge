import type { TemplateChoice } from '@slideforge/contracts';

export type TemplateRole = 'visual' | 'lifecycle' | 'classic' | 'extension';
export type TemplateArchetype =
  | 'cover' | 'divider' | 'statement' | 'text' | 'list' | 'cards' | 'icon-grid'
  | 'process' | 'dashboard' | 'kpi' | 'chart' | 'diagram' | 'table' | 'planning'
  | 'media' | 'academic' | 'widget' | 'lifecycle' | 'classic';

export type TemplateDefinition = {
  id: TemplateChoice['id'];
  referenceId?: string;
  extensionId?: string;
  label: string;
  capability: string;
  role: TemplateRole;
  archetype: TemplateArchetype;
  maxItems: number;
  tone: 'paper' | 'navy';
  whenToUse?: string;
  avoidWhen?: string;
  supportedLayouts?: readonly string[];
  dataFields?: readonly string[];
  itemLimitsByLayout?: Readonly<Record<string, { min: number; max: number }>>;
  copyBudgets?: {
    titleChars: number;
    bodyChars?: number;
    itemTitleChars?: number;
    itemBodyChars?: number;
    maxWords?: number;
  };
  engineNotes?: readonly string[];
};

export const referenceTemplates: ReadonlyArray<TemplateDefinition> = [
  { id: 'big-numbers', referenceId: 'big-numbers', label: 'KPI Grid', capability: 'KPI grid', role: 'visual', archetype: 'kpi', maxItems: 6, tone: 'paper' },
  { id: 'title', referenceId: 'title', label: 'Title Cover', capability: 'cover', role: 'visual', archetype: 'cover', maxItems: 4, tone: 'navy' },
  { id: 'agenda', referenceId: 'agenda', label: 'Agenda', capability: 'agenda', role: 'visual', archetype: 'list', maxItems: 8, tone: 'paper' },
  { id: 'text', referenceId: 'text', label: 'Rich Text', capability: 'rich text', role: 'visual', archetype: 'text', maxItems: 6, tone: 'paper' },
  { id: 'textlist', referenceId: 'textlist', label: 'Bullet List', capability: 'bullet list', role: 'visual', archetype: 'list', maxItems: 8, tone: 'paper' },
  { id: 'textBoxGrid', referenceId: 'textBoxGrid', label: 'Card Grid', capability: 'cards', role: 'visual', archetype: 'cards', maxItems: 8, tone: 'paper' },
  { id: 'textgrid_vertical_icons', referenceId: 'textgrid_vertical_icons', label: 'Vertical Icon Grid', capability: 'icon grid', role: 'visual', archetype: 'icon-grid', maxItems: 6, tone: 'paper' },
  { id: 'textgrid_carousel', referenceId: 'textgrid_carousel', label: 'Media Carousel', capability: 'media carousel', role: 'visual', archetype: 'media', maxItems: 8, tone: 'paper' },
  { id: 'textgrid_photos', referenceId: 'textgrid_photos', label: 'Image + Text Grid', capability: 'image+text grid', role: 'visual', archetype: 'media', maxItems: 6, tone: 'paper' },
  { id: 'image', referenceId: 'image', label: 'Hero Image', capability: 'hero image', role: 'visual', archetype: 'media', maxItems: 4, tone: 'paper' },
  { id: 'collage', referenceId: 'collage', label: 'Photo Collage', capability: 'collage', role: 'visual', archetype: 'media', maxItems: 9, tone: 'paper' },
  { id: 'headline2', referenceId: 'headline2', label: 'Statement', capability: 'statement', role: 'visual', archetype: 'statement', maxItems: 2, tone: 'navy' },
  { id: 'section', referenceId: 'section', label: 'Section Divider', capability: 'divider', role: 'visual', archetype: 'divider', maxItems: 2, tone: 'navy' },
  { id: 'wordCloud', referenceId: 'wordCloud', label: 'Word Cloud', capability: 'word cloud', role: 'visual', archetype: 'chart', maxItems: 8, tone: 'paper' },
  { id: 'product_laptop', referenceId: 'product_laptop', label: 'Device Mockup', capability: 'device mockup', role: 'visual', archetype: 'media', maxItems: 4, tone: 'paper' },
  { id: 'vennDiagram', referenceId: 'vennDiagram', label: 'Venn Diagram', capability: 'Venn', role: 'visual', archetype: 'diagram', maxItems: 4, tone: 'paper' },
  { id: 'xygraph', referenceId: 'xygraph', label: 'Scatter / Quadrant', capability: 'scatter/quadrant', role: 'visual', archetype: 'chart', maxItems: 8, tone: 'paper' },
  { id: 'swot_diagram', referenceId: 'swot_diagram', label: 'SWOT Analysis', capability: 'SWOT', role: 'visual', archetype: 'diagram', maxItems: 4, tone: 'paper' },
  { id: 'thermometer', referenceId: 'thermometer', label: 'Progress Gauge', capability: 'progress', role: 'visual', archetype: 'widget', maxItems: 4, tone: 'paper' },
  { id: 'countdown', referenceId: 'countdown', label: 'Countdown', capability: 'countdown', role: 'visual', archetype: 'widget', maxItems: 4, tone: 'navy' },
  { id: 'timer', referenceId: 'timer', label: 'Session Timer', capability: 'timer', role: 'visual', archetype: 'widget', maxItems: 4, tone: 'paper' },
  { id: 'arrow_bars', referenceId: 'arrow_bars', label: 'Ranked Arrow Bars', capability: 'ranked bars', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'radial_bar_chart', referenceId: 'radial_bar_chart', label: 'Polar Radial Chart', capability: 'polar chart', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'pyramid', referenceId: 'pyramid', label: 'Hierarchy Pyramid', capability: 'hierarchy', role: 'visual', archetype: 'diagram', maxItems: 6, tone: 'paper' },
  { id: 'funnel', referenceId: 'funnel', label: 'Vertical Funnel', capability: 'funnel', role: 'visual', archetype: 'diagram', maxItems: 6, tone: 'paper' },
  { id: 'target', referenceId: 'target', label: 'Concentric Target', capability: 'concentric rings', role: 'visual', archetype: 'diagram', maxItems: 5, tone: 'paper' },
  { id: 'visual_percentage', referenceId: 'visual_percentage', label: 'Pictogram Percentage', capability: 'pictogram', role: 'visual', archetype: 'chart', maxItems: 4, tone: 'paper' },
  { id: 'dashboard', referenceId: 'dashboard', label: 'Dashboard', capability: 'dashboard', role: 'visual', archetype: 'dashboard', maxItems: 3, tone: 'paper' },
  { id: 'chart_line', referenceId: 'chart_line', label: 'Line Chart', capability: 'line', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'chart_column', referenceId: 'chart_column', label: 'Column Chart', capability: 'column', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'chart_bar', referenceId: 'chart_bar', label: 'Horizontal Bar Chart', capability: 'horizontal bar', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'chart_waterfall', referenceId: 'chart_waterfall', label: 'Waterfall Chart', capability: 'waterfall', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'chart_area', referenceId: 'chart_area', label: 'Area Chart', capability: 'area', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'chart_pie', referenceId: 'chart_pie', label: 'Pie / Donut Chart', capability: 'pie/donut', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'gantt_chart', referenceId: 'gantt_chart', label: 'Gantt Schedule', capability: 'Gantt', role: 'visual', archetype: 'planning', maxItems: 8, tone: 'paper' },
  { id: 'compare_circles', referenceId: 'compare_circles', label: 'Proportional Circles', capability: 'proportional circles', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'compare_radial_bars', referenceId: 'compare_radial_bars', label: 'Radial Comparison', capability: 'radial comparison', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'compare_vertical_bars', referenceId: 'compare_vertical_bars', label: 'Vertical Comparison', capability: 'vertical comparison', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'compare_horizontal_bars', referenceId: 'compare_horizontal_bars', label: 'Horizontal Comparison', capability: 'horizontal comparison', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'compare_vertical_pictograph', referenceId: 'compare_vertical_pictograph', label: 'Icon Comparison', capability: 'icon comparison', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'slicechart', referenceId: 'slicechart', label: 'Segmented Ring', capability: 'segmented ring', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'step_chevrons', referenceId: 'step_chevrons', label: 'Chevron Steps', capability: 'chevrons', role: 'visual', archetype: 'process', maxItems: 10, tone: 'paper' },
  { id: 'step_boxes', referenceId: 'step_boxes', label: 'Process Cards', capability: 'process cards', role: 'visual', archetype: 'process', maxItems: 10, tone: 'paper' },
  { id: 'step_circular', referenceId: 'step_circular', label: 'Circular Steps', capability: 'circular steps', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'hub_and_spoke', referenceId: 'hub_and_spoke', label: 'Hub & Spoke', capability: 'hub/spoke', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'flow_chart', referenceId: 'flow_chart', label: 'Flowchart', capability: 'flowchart', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'timeline', referenceId: 'timeline', label: 'Timeline', capability: 'timeline', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'cycle_diagram', referenceId: 'cycle_diagram', label: 'Cycle Diagram', capability: 'cycle', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'connection_diagram', referenceId: 'connection_diagram', label: 'Many-to-One Diagram', capability: 'many-to-one', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'roi_calculator', referenceId: 'roi_calculator', label: 'ROI Calculator', capability: 'calculator', role: 'visual', archetype: 'widget', maxItems: 6, tone: 'paper' },
  { id: 'journey', referenceId: 'journey', label: 'Journey Map', capability: 'journey map', role: 'visual', archetype: 'diagram', maxItems: 6, tone: 'paper' },
  { id: 'contactus', referenceId: 'contactus', label: 'Contact Slide', capability: 'contact', role: 'visual', archetype: 'media', maxItems: 4, tone: 'paper' },
  { id: 'long_bio', referenceId: 'long_bio', label: 'Profile Bio', capability: 'profile', role: 'visual', archetype: 'media', maxItems: 4, tone: 'paper' },
  { id: 'logogrid', referenceId: 'logogrid', label: 'Logo Grid', capability: 'logo grid', role: 'visual', archetype: 'media', maxItems: 8, tone: 'paper' },
  { id: 'team', referenceId: 'team', label: 'Team Grid', capability: 'team', role: 'visual', archetype: 'media', maxItems: 8, tone: 'paper' },
  { id: 'orgchart', referenceId: 'orgchart', label: 'Organization Chart', capability: 'hierarchy graph', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'video', referenceId: 'video', label: 'Video Poster', capability: 'video', role: 'visual', archetype: 'media', maxItems: 4, tone: 'paper' },
  { id: 'table-v2', referenceId: 'table-v2', label: 'Data Table', capability: 'table', role: 'visual', archetype: 'table', maxItems: 8, tone: 'paper' },
  { id: 'slidePlaceholder', referenceId: 'slidePlaceholder', label: 'Draft Placeholder', capability: 'draft status', role: 'lifecycle', archetype: 'lifecycle', maxItems: 4, tone: 'paper' },
  { id: 'stackDiagram', referenceId: 'stackDiagram', label: 'Comparison Pillars', capability: 'comparison pillars', role: 'visual', archetype: 'diagram', maxItems: 4, tone: 'paper' },
  { id: 'user_testimonial', referenceId: 'user_testimonial', label: 'Quote & Attribution', capability: 'quote', role: 'visual', archetype: 'statement', maxItems: 3, tone: 'paper' },
  { id: 'calendar-month', referenceId: 'calendar-month', label: 'Monthly Calendar', capability: 'monthly calendar', role: 'visual', archetype: 'planning', maxItems: 6, tone: 'paper' },
  { id: 'calendar-week', referenceId: 'calendar-week', label: 'Weekly Calendar', capability: 'weekly calendar', role: 'visual', archetype: 'planning', maxItems: 6, tone: 'paper' },
  { id: 'kanban', referenceId: 'kanban', label: 'Kanban Board', capability: 'kanban', role: 'visual', archetype: 'planning', maxItems: 6, tone: 'paper' },
  { id: 'horizontal-task-list', referenceId: 'horizontal-task-list', label: 'Task List', capability: 'tasks', role: 'visual', archetype: 'planning', maxItems: 8, tone: 'paper' },
  { id: 'authoring', referenceId: 'authoring', label: 'Classic Freeform Canvas', capability: 'classic editor', role: 'classic', archetype: 'classic', maxItems: 8, tone: 'paper' },
  { id: 'web-view', referenceId: 'web-view', label: 'Web Reference', capability: 'web reference', role: 'visual', archetype: 'widget', maxItems: 4, tone: 'paper' },
  { id: 'action-number', referenceId: 'action-number', label: 'Single Action Metric', capability: 'single metric', role: 'visual', archetype: 'kpi', maxItems: 4, tone: 'paper' },
  { id: 'world_map', referenceId: 'world_map', label: 'Geographic Map', capability: 'geographic map', role: 'visual', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'horizontal-funnel', referenceId: 'horizontal-funnel', label: 'Horizontal Funnel', capability: 'horizontal funnel', role: 'visual', archetype: 'diagram', maxItems: 6, tone: 'paper' },
  { id: 'sequence', referenceId: 'sequence', label: 'Ordered Sequence', capability: 'sequence', role: 'visual', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'gears', referenceId: 'gears', label: 'Interlocking Gears', capability: 'interlocking concepts', role: 'visual', archetype: 'diagram', maxItems: 6, tone: 'paper' },
  { id: 'puzzle', referenceId: 'puzzle', label: 'Complementary Puzzle', capability: 'complementary parts', role: 'visual', archetype: 'diagram', maxItems: 4, tone: 'paper' },
];

export const extensionTemplates: ReadonlyArray<TemplateDefinition> = [
  { id: 'math', extensionId: 'math', label: 'Mathematical Equation', capability: 'equation', role: 'extension', archetype: 'academic', maxItems: 4, tone: 'paper' },
  { id: 'code', extensionId: 'code', label: 'Code Listing', capability: 'code', role: 'extension', archetype: 'academic', maxItems: 4, tone: 'paper' },
  { id: 'research-method', extensionId: 'research-method', label: 'Research Method', capability: 'research method', role: 'extension', archetype: 'academic', maxItems: 6, tone: 'paper' },
  { id: 'citation-list', extensionId: 'citation-list', label: 'Citation List', capability: 'citations', role: 'extension', archetype: 'academic', maxItems: 8, tone: 'paper' },
  { id: 'architecture', extensionId: 'architecture', label: 'System Architecture', capability: 'architecture', role: 'extension', archetype: 'diagram', maxItems: 8, tone: 'paper' },
  { id: 'heatmap', extensionId: 'heatmap', label: 'Data Heatmap', capability: 'heatmap', role: 'extension', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'radar', extensionId: 'radar', label: 'Radar Chart', capability: 'radar', role: 'extension', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'boxplot', extensionId: 'boxplot', label: 'Box Plot', capability: 'boxplot', role: 'extension', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'histogram', extensionId: 'histogram', label: 'Histogram', capability: 'histogram', role: 'extension', archetype: 'chart', maxItems: 6, tone: 'paper' },
  { id: 'bilingual', extensionId: 'bilingual', label: 'Bilingual Comparison', capability: 'bilingual', role: 'extension', archetype: 'academic', maxItems: 4, tone: 'paper' },
  { id: 'academic-poster', extensionId: 'academic-poster', label: 'Academic Poster Grid', capability: 'academic poster', role: 'extension', archetype: 'academic', maxItems: 6, tone: 'paper' },
];

export const legacyTemplates: ReadonlyArray<TemplateDefinition> = [
  { id: 'standard', label: 'Text and chart', capability: 'standard', role: 'visual', archetype: 'text', maxItems: 0, tone: 'paper' },
  { id: 'cover', label: 'Cover', capability: 'cover', role: 'visual', archetype: 'cover', maxItems: 0, tone: 'navy' },
  { id: 'list', label: 'List', capability: 'bullet list', role: 'visual', archetype: 'list', maxItems: 8, tone: 'paper' },
  { id: 'cards', label: 'Cards', capability: 'cards', role: 'visual', archetype: 'cards', maxItems: 8, tone: 'paper' },
  { id: 'icon-grid', label: 'Icon grid', capability: 'icon grid', role: 'visual', archetype: 'icon-grid', maxItems: 6, tone: 'paper' },
  { id: 'process', label: 'Process', capability: 'process', role: 'visual', archetype: 'process', maxItems: 6, tone: 'paper' },
];
