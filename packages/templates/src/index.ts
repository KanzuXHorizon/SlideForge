import type { TemplateChoice } from '@slideforge/contracts';

export const templateRegistry = [
  { id: 'standard', label: 'Text and chart', maxItems: 0, tone: 'paper' },
  { id: 'cover', label: 'Cover', maxItems: 0, tone: 'navy' },
  { id: 'list', label: 'List', maxItems: 8, tone: 'paper' },
  { id: 'cards', label: 'Cards', maxItems: 8, tone: 'paper' },
  { id: 'icon-grid', label: 'Icon grid', maxItems: 6, tone: 'paper' },
  { id: 'process', label: 'Process', maxItems: 6, tone: 'paper' },
  { id: 'dashboard', label: 'Dashboard', maxItems: 3, tone: 'paper' },
] as const satisfies ReadonlyArray<{ id: TemplateChoice['id']; label: string; maxItems: number; tone: 'paper' | 'navy' }>;

export function describeTemplate(id: TemplateChoice['id']) {
  const found = templateRegistry.find((entry) => entry.id === id);
  if (!found) throw new Error('Missing registered template.');
  return found;
}
