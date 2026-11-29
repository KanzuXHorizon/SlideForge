import type { TemplateChoice } from '@slideforge/contracts';
import { extensionTemplates, legacyTemplates, referenceTemplates, type TemplateDefinition } from './catalog.js';

export type { TemplateArchetype, TemplateDefinition, TemplateRole } from './catalog.js';
export { extensionTemplates, legacyTemplates, referenceTemplates } from './catalog.js';
export { sampleSlideForTemplate } from './fixtures.js';

export const templateRegistry: ReadonlyArray<TemplateDefinition> = [
  ...legacyTemplates,
  ...referenceTemplates,
  ...extensionTemplates,
];

const byId = new Map<TemplateChoice['id'], TemplateDefinition>(templateRegistry.map((entry) => [entry.id, entry]));

export function describeTemplate(id: TemplateChoice['id']): TemplateDefinition {
  const found = byId.get(id);
  if (!found) throw new Error(`Missing registered template: ${id}`);
  return found;
}
