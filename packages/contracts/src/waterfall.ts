import type { Slide } from './index.js';
import type { VisualData } from './visuals.js';

export type WaterfallStages = NonNullable<VisualData['waterfall']>;

export function validWaterfallOrder(stages: ReadonlyArray<{ kind: string }>): boolean {
  return stages.every(({ kind }, index) =>
    (kind !== 'opening' || index === 0) &&
    ((kind !== 'subtotal' && kind !== 'total') || index > 0) &&
    (kind !== 'total' || index === stages.length - 1));
}

export function waterfallStages(slide: Pick<Slide, 'visualData' | 'rows'>): WaterfallStages {
  return slide.visualData?.waterfall ?? slide.rows.map(({ label, value }, index) => ({
    kind: index === 0 ? 'opening' : 'change', label, value,
  }));
}
