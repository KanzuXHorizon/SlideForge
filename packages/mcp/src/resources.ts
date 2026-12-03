import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { localeTagSchema, templateChoiceSchema } from '@slideforge/contracts';
import type { Studio } from '@slideforge/service';
import { deckInput, getDeck, slideInput } from './helpers.js';

const legacySkills: Record<string, string> = {
  'academic-deck': 'Structure an academic presentation with explicit questions, methods, sample counts, limitations and sources.',
  'slide-review': 'Inspect 1080p SVG frames for typography floors, contrast ratios, zero unintended overlap and speaker-note privacy.',
  'motion-timeline': 'Use deterministic onEnter/onClick stages, bounded durations and reduced-motion fallbacks.',
};

const skillGuides = new Set([
  'quick-reference', 'presentation-planning', 'copywriting', 'design-principles', 'layout-selection', 'typography',
  'themes-and-colors', 'brand-and-masters', 'slide-editing', 'component-catalog', 'diagrams-and-flows', 'icons', 'charts',
  'images-and-assets', 'speaker-notes', 'visual-quality', 'export-fidelity', 'anti-patterns',
]);

function skillDir(): string {
  const fromDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../../skills/slideforge/slide-authoring');
  if (existsSync(fromDist)) return fromDist;
  return resolve(process.cwd(), 'skills/slideforge/slide-authoring');
}

function readSkillResource(name: string): { mimeType: string; text: string } | undefined {
  const dir = skillDir();
  if (name === 'slide-authoring') {
    const file = join(dir, 'SKILL.md');
    if (existsSync(file)) return { mimeType: 'text/markdown', text: readFileSync(file, 'utf8') };
  }
  if (skillGuides.has(name)) {
    const file = join(dir, `${name}.md`);
    if (existsSync(file)) return { mimeType: 'text/markdown', text: readFileSync(file, 'utf8') };
  }
  if (name === 'examples') {
    const file = join(dir, 'examples', 'README.md');
    if (existsSync(file)) return { mimeType: 'text/markdown', text: readFileSync(file, 'utf8') };
  }
  if (name.startsWith('example-') && /^example-[a-z0-9-]+$/u.test(name)) {
    const slug = name.slice('example-'.length);
    const file = join(dir, 'examples', `${slug}.json`);
    if (existsSync(file)) return { mimeType: 'application/json', text: readFileSync(file, 'utf8') };
  }
  if (name in legacySkills) {
    return { mimeType: 'text/plain', text: legacySkills[name]! };
  }
  return undefined;
}

export function registerResourcesAndPrompts(server: McpServer, studio: Studio) {
  server.registerResource('slide-frame',
    new ResourceTemplate('slideforge://decks/{deckId}/slides/{slideId}/revisions/{revision}/frames/{frame}', { list: undefined }),
    { description: 'Immutable revision-bound SlideForge scene. Use the URI returned by render_slide.', mimeType: 'image/svg+xml' },
    (uri, match) => {
      const parsed = slideInput.safeParse({ deckId: match.deckId, slideId: match.slideId, revision: Number(match.revision) });
      const parts = /^(static|0|[1-9]\d{0,5})(?:\.(en-US|vi-VN))?$/u.exec(String(match.frame));
      if (!parsed.success || !parts) throw new Error('Invalid slide resource.');
      const [, frame, requestedLocale] = parts;
      const time = frame === 'static' ? undefined : z.number().int().min(0).max(120_000).parse(Number(frame));
      const locale = localeTagSchema.optional().parse(requestedLocale);
      const content = studio.revisionSvg(getDeck(studio, parsed.data), parsed.data.slideId,
        time === undefined ? undefined : { timeMs: time, reduced: false }, locale);
      return { contents: [{ uri: uri.href, mimeType: 'image/svg+xml', text: content }] };
    });

  server.registerResource('deck-snapshot',
    new ResourceTemplate('slideforge://decks/{id}', { list: undefined }),
    { description: 'Editable SlideForge presentation JSON snapshot.', mimeType: 'application/json' },
    (uri, match) => {
      const id = z.uuid().parse(match.id);
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(studio.get(id)) }] };
    });

  server.registerResource('slide-snapshot',
    new ResourceTemplate('slideforge://decks/{id}/slides/{slideId}', { list: undefined }),
    { description: 'Editable SlideForge slide JSON snapshot.', mimeType: 'application/json' },
    (uri, match) => {
      const parsed = slideInput.parse({ deckId: match.id, slideId: match.slideId });
      const found = studio.get(parsed.deckId).slides.find((s) => s.id === parsed.slideId);
      if (!found) throw new Error('Slide not found.');
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(found) }] };
    });

  server.registerResource('template-spec',
    new ResourceTemplate('slideforge://templates/{id}', { list: undefined }),
    { description: 'SlideForge semantic template metadata.', mimeType: 'application/json' },
    (uri, match) => {
      const id = templateChoiceSchema.options[0].shape.id.or(z.enum(['list', 'textlist'])).parse(match.id);
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(studio.getTemplate(id)) }] };
    });

  server.registerResource('export-artifact',
    new ResourceTemplate('slideforge://artifacts/{id}', { list: undefined }),
    { description: 'Bounded local output from an explicit export request.' },
    (uri, match) => {
      const id = z.uuid().parse(match.id);
      const artifact = studio.artifacts.get(id);
      return { contents: [{ uri: uri.href, mimeType: artifact.mimeType, blob: Buffer.from(artifact.bytes).toString('base64') }] };
    });

  server.registerResource('skill-guide',
    new ResourceTemplate('slideforge://skills/{name}', {
      list: () => ({
        resources: [
          {
            uri: 'slideforge://skills/slide-authoring',
            name: 'slide-authoring',
            description: 'Primary SlideForge authoring playbook and Author Mode boundary.',
            mimeType: 'text/markdown',
          },
          ...Array.from(skillGuides, (guide) => ({
            uri: `slideforge://skills/${guide}`,
            name: guide,
            description: `SlideForge authoring reference: ${guide}.`,
            mimeType: 'text/markdown',
          })),
          {
            uri: 'slideforge://skills/examples',
            name: 'examples',
            description: 'Index of executable SlideForge JSON slide recipes.',
            mimeType: 'text/markdown',
          },
        ],
      }),
    }),
    { description: 'SlideForge authoring and verification skill guidance (use slide-authoring or sub-guide names).', mimeType: 'text/markdown' },
    (uri, match) => {
      const name = String(match.name);
      const resource = readSkillResource(name);
      if (!resource) throw new Error('Skill not found.');
      return { contents: [{ uri: uri.href, mimeType: resource.mimeType, text: resource.text }] };
    });

  server.registerPrompt('create-academic-deck', {
    description: 'Research, plan, and author a structured academic presentation via MCP semantic tools and visual PNG inspection.',
    argsSchema: z.strictObject({ topic: z.string().min(1).max(200), locale: localeTagSchema.optional() }),
  }, ({ topic, locale }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Create a structured academic presentation on "${topic}" (${locale ?? 'en-US'}). Read slideforge://skills/slide-authoring first. Use deep thinking and research to design the narrative arc and bespoke slide copy—do NOT rely on generate_deck heuristic shortcuts. Compose directly with create_deck, batch_commands, and preview_commands, run validate_deck, visually inspect every slide with export_deck (format="png", inlinePreview=true), and refine before finalizing.` },
    }],
  }));

  server.registerPrompt('review-slide', {
    description: 'Visually inspect and critique a rendered SlideForge slide against design and communication criteria.',
    argsSchema: slideInput,
  }, ({ deckId, slideId, revision }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Review slide ${slideId} in deck ${deckId}${revision ? ` at revision ${revision}` : ''}. Read its editable content, run validate_slide, and visually inspect the rendered PNG via export_deck (format="png", slideIds=["${slideId}"], inlinePreview=true) plus render_slide. Check wording, legibility, hierarchy, whitespace, alignment, chart units, sources, and speaker-note privacy. Describe specific issues with evidence before editing.` },
    }],
  }));

  server.registerPrompt('repair-deck', {
    description: 'Diagnose and semantically repair layout, copy, or data issues across a deck while preserving locked elements and source text.',
    argsSchema: deckInput,
  }, ({ deckId, revision }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Run validate_deck on ${deckId}${revision ? ` (rev ${revision})` : ''} and visually inspect failing or weak slides via export_deck (format="png", inlinePreview=true). Diagnose root causes (copy density, archetype mismatch, contrast, overflow) and repair semantically using preview_commands, switch_template, update_slide, or update_diagram—do NOT rely solely on repair_slide heuristics. Preserve user facts, numeric rows, and locked elements.` },
    }],
  }));

  server.registerPrompt('translate-deck', {
    description: 'Translate slide titles and body text between en-US and vi-VN while preserving protected tokens.',
    argsSchema: z.strictObject({ deckId: z.uuid(), targetLocale: localeTagSchema }),
  }, ({ deckId, targetLocale }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Check get_translation_status for deck ${deckId}. Draft and review translations for ${targetLocale}, preserving all numeric metrics, URLs, and citation tokens, and verify layout fit via validate_deck.` },
    }],
  }));

  server.registerPrompt('motion-review', {
    description: 'Review slide motion timeline, click stages, and reduced-motion equivalence.',
    argsSchema: slideInput,
  }, ({ deckId, slideId }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Inspect get_motion for slide ${slideId} in deck ${deckId}. Render start, mid, and end frames via render_slide and confirm reduced-motion behavior.` },
    }],
  }));
}
