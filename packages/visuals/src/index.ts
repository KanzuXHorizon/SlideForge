import type { LocaleTag, Slide } from '@slideforge/contracts';
import type { Mark, Rect } from '@slideforge/scene';
import { compileChartTemplate, validateChartData } from './charts.js';
import { compileDiagramTemplate, validateDiagramGraph } from './diagrams.js';
import { compileTableOrPlanningTemplate } from './tables.js';
import { compileWidgetOrAcademicTemplate, evaluateCalculator } from './widgets.js';

export type { DataValidationIssue } from './charts.js';
export { evaluateCalculator, validateChartData, validateDiagramGraph };

export function compileVisualTemplate(slide: Slide, slot: Rect, locale: LocaleTag): Mark[] {
  return (
    compileChartTemplate(slide, slot, locale) ??
    compileDiagramTemplate(slide, slot) ??
    compileTableOrPlanningTemplate(slide, slot, locale) ??
    compileWidgetOrAcademicTemplate(slide, slot, locale) ??
    []
  );
}
