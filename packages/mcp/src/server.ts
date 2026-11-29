import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { batchCommandSchema, createDeckCommandSchema, exportRequestSchema, generationRequestSchema, motionTimelineSchema } from '@slideforge/contracts';
import { generateOffline } from '@slideforge/agent';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

const read = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const change = { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true };
const deckInput = z.strictObject({ deckId: z.uuid(), revision: z.number().int().positive().optional() });
const slideInput = deckInput.extend({ slideId: z.uuid() });
const motionInput = batchCommandSchema.omit({ operation: true, commands: true }).extend({
  slideId: z.uuid(),
  timeline: motionTimelineSchema,
});
const frameInput = slideInput.extend({ timeMs: z.number().int().min(0).max(120_000).optional() });
type ToolResult = {
  [field: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent: Record<string, unknown>;
  isError?: boolean;
};

function result(summary: string, data: Record<string, unknown>): ToolResult {
  return { content: [{ type: 'text', text: summary }], structuredContent: data };
}

export function createMcpServer(studio: Studio) {
  const server = new McpServer({ name: 'slideforge', version: '0.1.0' });
  const available: string[] = [];
  function tool<S extends z.ZodObject>(
    name: string, description: string, inputSchema: S, annotations: typeof read | typeof change,
    run: (input: z.output<S>) => ToolResult | Promise<ToolResult>,
  ) {
    available.push(name);
    const protocolSchema: z.ZodObject = inputSchema;
    server.registerTool(name, { description, inputSchema: protocolSchema, annotations }, async (input) => {
      try {
        return await run(inputSchema.parse(input));
      } catch (error) {
        const known = error instanceof StudioError;
        const message = known ? error.message : 'Local operation failed.';
        return { ...result(message, { code: known ? error.code : 'local_failure', message }), isError: true };
      }
    });
  }
  const deck = ({ deckId, revision }: z.output<typeof deckInput>) =>
    revision === undefined ? studio.get(deckId) : studio.getRevision(deckId, revision);
  const slide = (input: z.output<typeof slideInput>) => {
    const found = deck(input).slides.find(({ id }) => id === input.slideId);
    if (!found) throw new StudioError('missing', 'Slide not found.');
    return found;
  };
  tool('list_decks', 'List presentations in the local workspace.', z.strictObject({ search: z.string().max(100).optional() }), read, ({ search }) =>
    result('Local presentations.', { decks: studio.list().filter(({ title }) => !search || title.toLocaleLowerCase().includes(search.toLocaleLowerCase())) }));
  tool('get_deck', 'Read an editable presentation snapshot.', deckInput, read, (input) =>
    result('Presentation snapshot.', { deck: deck(input) }));
  tool('get_slide', 'Read a slide in an editable presentation snapshot.', slideInput, read, (input) =>
    result('Slide snapshot.', { slide: slide(input) }));
  tool('list_templates', 'List the installed semantic templates.', z.strictObject({}), read, () =>
    result('Installed templates.', { templates: studio.listTemplates() }));
  tool('get_revision_history', 'Read the current undo and redo availability.', z.strictObject({ deckId: z.uuid() }), read, ({ deckId }) =>
    result('Revision controls.', { history: studio.history(deckId) }));
  tool('get_motion', 'Read a slide timeline and transition.', slideInput, read, (input) => {
    const { motion, transition } = slide(input);
    return result('Slide motion.', { motion: motion ?? null, transition: transition ?? null });
  });
  tool('get_translation_status', 'Read the draft, approval or stale state of a slide translation.',
    z.strictObject({ deckId: z.uuid(), slideId: z.uuid() }), read, ({ deckId, slideId }) =>
      result('Translation status.', { translation: studio.translation(deckId, slideId) }));
  tool('create_deck', 'Create a local presentation with a blank slide.', createDeckCommandSchema.omit({ operation: true }), change, (input) =>
    result('Presentation created.', { deck: studio.execute({ operation: 'createDeck', ...input }) }));
  tool('batch_commands', 'Apply supported typed edits atomically against a known revision.', batchCommandSchema.omit({ operation: true }),
    { ...change, destructiveHint: true }, (input) =>
      result('Presentation updated.', { deck: studio.execute({ operation: 'batch_commands', ...input }) }));
  tool('update_motion', 'Replace a slide timeline, with revision and request guards.', motionInput, change, ({ slideId, timeline, ...guard }) =>
    result('Timeline updated.', { deck: studio.execute({
      operation: 'batch_commands', ...guard, commands: [{ operation: 'updateMotion', slideId, motion: timeline }],
    }) }));
  tool('generate_deck', 'Build a reviewed local deck from an explicit outline using the deterministic offline planner.', generationRequestSchema, change, (input) => {
    const output = generateOffline(studio, input);
    return output.status === 'created'
      ? result('Deck created from the outline.', output)
      : { ...result('The outline exceeded the supported layout.', output), isError: true };
  });
  tool('render_slide', 'Return a resource URI for a canonical SVG frame.', frameInput, read, (input) => {
    const current = deck(input);
    if (!current.slides.some(({ id }) => id === input.slideId)) throw new StudioError('missing', 'Slide not found.');
    const index = input.timeMs ?? 'static';
    const uri = `slideforge://decks/${input.deckId}/slides/${input.slideId}/revisions/${current.revision}/frames/${index}`;
    return result('Slide frame available as an SVG resource.', { uri, revision: current.revision, mimeType: 'image/svg+xml' });
  });
  tool('export_deck', 'Export a presentation snapshot with a local fidelity report and resource handle.',
    exportRequestSchema, { ...change, idempotentHint: false }, async (input) =>
      result('Export is available as a local artifact.', { artifact: studio.artifacts.add(await studio.exportDeck(input)) }));
  tool('get_artifact', 'Read export artifact metadata.', z.strictObject({ artifactId: z.uuid() }), read, ({ artifactId }) =>
    result('Export artifact.', { artifact: studio.artifacts.info(artifactId) }));
  tool('list_capabilities', 'Describe the currently implemented surfaces.', z.strictObject({}), read, () =>
    result('Installed SlideForge capabilities.', { tools: available.slice(), transports: ['stdio', 'streamable-http'], nativeFormat: 'slideforge' }));

  server.registerResource('slide-frame',
    new ResourceTemplate('slideforge://decks/{deckId}/slides/{slideId}/revisions/{revision}/frames/{frame}', { list: undefined }),
    { description: 'Immutable revision-bound SlideForge scene.', mimeType: 'image/svg+xml' },
    (uri, match) => {
      const parsed = slideInput.safeParse({ deckId: match.deckId, slideId: match.slideId, revision: Number(match.revision) });
      const time = match.frame === 'static' ? undefined : z.number().int().min(0).max(120_000).safeParse(Number(match.frame));
      if (!parsed.success || (time && !time.success)) throw new Error('Invalid slide resource.');
      const content = studio.revisionSvg(deck(parsed.data), parsed.data.slideId, time ? { timeMs: time.data, reduced: false } : undefined);
      return { contents: [{ uri: uri.href, mimeType: 'image/svg+xml', text: content }] };
    });
  server.registerResource('export-artifact',
    new ResourceTemplate('slideforge://artifacts/{id}', { list: undefined }),
    { description: 'Bounded local output from an explicit export request.' },
    (uri, match) => {
      const id = z.uuid().parse(match.id);
      const artifact = studio.artifacts.get(id);
      return { contents: [{ uri: uri.href, mimeType: artifact.mimeType, blob: Buffer.from(artifact.bytes).toString('base64') }] };
    });
  server.registerPrompt('review-slide', {
    description: 'Review a rendered SlideForge slide against academic design criteria.',
    argsSchema: slideInput,
  }, ({ deckId, slideId, revision }) => ({
    messages: [{
      role: 'user',
      content: { type: 'text', text: `Review slide ${slideId} in deck ${deckId}${revision ? ` at revision ${revision}` : ''}. Read its editable content and inspect its rendered frame. Check wording, legibility, alignment, chart units, sources and speaker-note privacy. Describe specific issues with evidence before editing.` },
    }],
  }));
  return server;
}
