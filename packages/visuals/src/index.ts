import type { LocaleTag, Slide } from '@slideforge/contracts';
import { resolveSlideTheme, type SlideThemeSpec } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { compileChartTemplate, validateChartData } from './charts.js';
import { compileDiagramTemplate, validateDiagramGraph, validateTimelineData } from './diagrams.js';
import { compileTableOrPlanningTemplate } from './tables.js';
import { compileWidgetOrAcademicTemplate, evaluateCalculator } from './widgets.js';

export type { DataValidationIssue } from './charts.js';
export type { TimelineValidationIssue } from './diagrams.js';
export type { IconMetadata, IconRenderOptions } from './icons.js';
export { getIconMeta, iconCount, iconMarks, resolveRoleIcon, searchIcons } from './icons.js';
export { contrastTextFor, formatMeasure } from './shared.js';
export { evaluateCalculator, validateChartData, validateDiagramGraph, validateTimelineData };

export function compileVisualTemplate(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec = resolveSlideTheme(),
  sharedKpiValueKey?: string,
): Mark[] {
  return (
    compileChartTemplate(slide, slot, locale, theme) ??
    compileDiagramTemplate(slide, slot, locale, theme) ??
    compileTableOrPlanningTemplate(slide, slot, locale, theme) ??
    compileWidgetOrAcademicTemplate(slide, slot, locale, theme, sharedKpiValueKey) ??
    []
  );
}
