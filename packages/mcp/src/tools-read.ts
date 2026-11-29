import { z } from 'zod';
import { batchCommandSchema, localeTagSchema, templateChoiceSchema } from '@slideforge/contracts';
import type { Studio } from '@slideforge/service';
import { createToolRegistrar, deckInput, getDeck, getSlide, ok, readHints, slideInput } from './helpers.js';

export function registerReadTools(
  tool: ReturnType<typeof createToolRegistrar>,
  studio: Studio,
  available: string[],
) {
  tool('get_context', 'Read workspace configuration, locales, themes and active capabilities.', z.strictObject({}), readHints, () =>
    ok('Workspace context.', {
      locales: ['en-US', 'vi-VN'],
      aspectRatio: '16:9',
      themes: studio.listThemes(),
      templateCount: studio.listTemplates().length,
      offlineMode: true,
    }));

  tool('list_decks', 'List presentations in the local workspace.',
    z.strictObject({ search: z.string().max(100).optional(), folder: z.string().max(80).optional(), includeTrashed: z.boolean().optional() }),
    readHints, (input) => ok('Local presentations.', { decks: studio.list(input) }));

  tool('get_deck', 'Read an editable presentation snapshot.', deckInput, readHints, (input) =>
    ok('Presentation snapshot.', { deck: getDeck(studio, input) }));

  tool('get_slide', 'Read a slide in an editable presentation snapshot.', slideInput, readHints, (input) =>
    ok('Slide snapshot.', { slide: getSlide(studio, input) }));

  tool('list_templates', 'List the installed semantic templates.',
    z.strictObject({ role: z.enum(['visual', 'lifecycle', 'classic', 'extension']).optional() }), readHints, ({ role }) =>
      ok('Installed templates.', { templates: studio.listTemplates().filter((t) => !role || t.role === role) }));

  tool('get_template', 'Inspect metadata for a registered semantic template.',
    z.strictObject({ templateId: templateChoiceSchema.options[0].shape.id.or(z.enum(['list', 'textlist'])) }), readHints, ({ templateId }) =>
      ok('Template metadata.', { template: studio.getTemplate(templateId) }));

  tool('get_template_examples', 'Render a sample slide and SVG preview for a template.',
    z.strictObject({
      templateId: templateChoiceSchema.options[0].shape.id.or(z.enum(['list', 'textlist'])),
      locale: localeTagSchema.optional(),
    }), readHints, ({ templateId, locale }) =>
      ok('Template example.', studio.getTemplateExamples(templateId, locale)));

  tool('list_themes', 'List built-in and deck themes.',
    z.strictObject({ deckId: z.uuid().optional() }), readHints, ({ deckId }) =>
      ok('Available themes.', { themes: studio.listThemes(deckId) }));

  tool('list_assets', 'List stored image assets in the workspace or deck.',
    z.strictObject({ deckId: z.uuid().optional() }), readHints, ({ deckId }) =>
      ok('Stored assets.', { assets: studio.listAssets(deckId) }));

  tool('search_icons', 'Search built-in semantic icons.',
    z.strictObject({ query: z.string().max(64).optional(), limit: z.number().int().min(1).max(50).optional() }), readHints, ({ query, limit }) =>
      ok('Matching icons.', { icons: studio.searchIcons(query, limit) }));

  tool('render_slide', 'Return a resource URI for a canonical SVG frame.',
    slideInput.extend({
      timeMs: z.number().int().min(0).max(120_000).optional(),
      locale: localeTagSchema.optional(),
    }), readHints, (input) => {
      const current = getDeck(studio, input);
      if (!current.slides.some(({ id }) => id === input.slideId)) {
        return { ...ok('Slide not found.', { code: 'missing', message: 'Slide not found.' }), isError: true };
      }
      const index = input.timeMs ?? 'static';
      const uri = `slideforge://decks/${input.deckId}/slides/${input.slideId}/revisions/${current.revision}/frames/${index}`;
      return ok('Slide frame available as an SVG resource.', { uri, revision: current.revision, mimeType: 'image/svg+xml' });
    });

  tool('validate_slide', 'Validate layout, typography, contrast and collisions for a slide.',
    slideInput.extend({ locale: localeTagSchema.optional() }), readHints, (input) => {
      const d = getDeck(studio, input);
      const s = getSlide(studio, input);
      return ok('Slide validation result.', studio.inspectQuality(s, input.locale ?? d.sourceLocale ?? 'en-US'));
    });

  tool('validate_deck', 'Validate all active slides in a presentation across locales.',
    deckInput.extend({ locales: z.array(localeTagSchema).max(2).optional() }), readHints, ({ deckId, revision, locales }) =>
      ok('Deck validation result.', studio.validateDeck(deckId, revision, locales)));

  tool('preview_commands', 'Dry-run a typed command batch against a deck revision without persisting.',
    batchCommandSchema.omit({ operation: true }), readHints, (input) =>
      ok('Dry-run preview.', studio.previewCommands({ operation: 'batch_commands', ...input })));

  tool('get_job', 'Read background or export/generation job status.',
    z.strictObject({ jobId: z.uuid() }), readHints, ({ jobId }) =>
      ok('Job state.', { job: studio.jobs.get(jobId) }));

  tool('get_artifact', 'Read export artifact metadata.',
    z.strictObject({ artifactId: z.uuid() }), readHints, ({ artifactId }) =>
      ok('Export artifact.', { artifact: studio.artifacts.info(artifactId) }));

  tool('get_revision_history', 'Read the current undo and redo availability.',
    z.strictObject({ deckId: z.uuid() }), readHints, ({ deckId }) =>
      ok('Revision controls.', { history: studio.history(deckId) }));

  tool('get_translation_status', 'Read draft, approval or stale state for slide translations.',
    z.strictObject({ deckId: z.uuid(), slideId: z.uuid().optional(), targetLocale: localeTagSchema.optional() }), readHints, ({ deckId, slideId }) => {
      if (slideId) return ok('Translation status.', { translation: studio.translation(deckId, slideId) });
      const d = studio.get(deckId);
      return ok('Deck translation statuses.', {
        translations: d.slides.filter((s) => !s.trashed).map((s) => ({ slideId: s.id, ...studio.translation(deckId, s.id) })),
      });
    });

  tool('get_motion', 'Read a slide timeline and transition.', slideInput, readHints, (input) => {
    const { motion, transition } = getSlide(studio, input);
    return ok('Slide motion.', { motion: motion ?? null, transition: transition ?? null });
  });

  tool('get_sources', 'Read cited sources attached to a presentation.',
    z.strictObject({ deckId: z.uuid() }), readHints, ({ deckId }) =>
      ok('Presentation sources.', { sources: studio.get(deckId).sources ?? [] }));

  tool('list_session_state', 'Read active presenter session state (with private notes).',
    z.strictObject({ sessionId: z.uuid() }), readHints, ({ sessionId }) =>
      ok('Presenter session state.', { state: studio.presentations.presenter(sessionId) }));

  tool('list_capabilities', 'Describe the currently implemented surfaces.', z.strictObject({}), readHints, () =>
    ok('Installed SlideForge capabilities.', {
      tools: available.slice(),
      transports: ['stdio', 'streamable-http'],
      nativeFormat: 'slideforge',
      resourceCount: 6,
      promptCount: 5,
    }));
}
