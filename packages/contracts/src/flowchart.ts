import type { Slide } from './index.js';
import type { VisualData } from './visuals.js';

export function flowchartRouteTarget(edge: { id?: string; emphasis?: 'primary' }) {
  return edge.id && edge.emphasis === 'primary' ? `diagram:route:${edge.id}` : undefined;
}

export function flowchartDiagram(slide: Pick<Slide, 'visualData' | 'items'>): NonNullable<VisualData['diagram']> {
  if (slide.visualData?.diagram) return slide.visualData.diagram;
  const nodes = (slide.items ?? []).map(({ id, title, body }) => ({ id, label: title, sublabel: body }));
  return { nodes, edges: nodes.slice(1).map(({ id }, index) => ({ from: nodes[index]!.id, to: id })) };
}
