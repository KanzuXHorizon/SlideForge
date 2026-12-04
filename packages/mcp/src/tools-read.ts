import { z } from 'zod';
import { batchCommandSchema, localeTagSchema, templateChoiceSchema } from '@slideforge/contracts';
import type { Studio } from '@slideforge/service';
import { createToolRegistrar, deckInput, getDeck, getSlide, ok, readHints, slideInput } from './helpers.js';

export function registerReadTools(
  tool: ReturnType<typeof createToolRegistrar>,
  studio: Studio,
  available: string[],
  localExportFiles: boolean,
) {
  tool('get_context', 'Read workspace configuration, locales, themes, icons, layout modes, and skill entrypoints.', z.strictObject({}), readHints, () => {
    const catalog = studio.listTemplates();
    return ok('Workspace context.', {
      locales: ['en-US', 'vi-VN'],
      aspectRatio: '16:9',
      themes: studio.listThemes(),
      templateCount: catalog.length,
      iconCount: studio.iconCount(),
      layoutModes: [...new Set(catalog.flatMap(({ supportedLayouts }) => supportedLayouts))],
      skillEntrypoint: 'slideforge://skills/slide-authoring',
      availableSkills: [
        'slide-authoring', 'quick-reference', 'presentation-planning', 'copywriting', 'design-principles', 'layout-selection',
        'typography', 'themes-and-colors', 'brand-and-masters', 'slide-editing', 'component-catalog', 'diagrams-and-flows',
        'icons', 'charts', 'images-and-assets', 'speaker-notes',
        'visual-quality', 'export-fidelity', 'anti-patterns', 'examples',
      ],
      authoringContract: {
        mode: 'mcp-only',
        planningAuthority: 'ai-agent',
        requiresVisualInspection: true,
        primaryGuide: 'slideforge://skills/slide-authoring',
        quickReference: 'slideforge://skills/quick-reference',
        preferredWriteFlow: 'create_deck -> preview_commands(previewFormat="png") -> compare & refine -> batch_commands -> validate_deck -> export_deck',
        heuristicFallbackTools: ['generate_deck', 'repair_slide'],
        guidance: 'Use full AI reasoning, domain research, bespoke copywriting, and preview_commands to author and refine slides directly. Treat generate_deck and repair_slide strictly as deterministic offline fallbacks, not primary authoring paths.',
        visualInspection: 'Inspect proposals with preview_commands using renderSlideId and previewFormat="png". Inspect saved slides with export_deck using format="png", slideIds=[slideId], and inlinePreview=true.',
        localExportFiles,
      },
      offlineMode: false,
    });
  });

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
    }), readHints, ({ templateId, locale }) => {
      const example = studio.getTemplateExamples(templateId, locale);
      return ok('Template example.', example, {
        template: example.template,
        slide: example.slide,
        svgBytes: example.svg.length,
        svgNote: 'Full SVG is in structuredContent.svg; use render_slide or export_deck for visual inspection.',
      });
    });

  tool('list_themes', 'List built-in and deck themes.',
    z.strictObject({ deckId: z.uuid().optional() }), readHints, ({ deckId }) =>
      ok('Available themes.', { themes: studio.listThemes(deckId) }));

  tool('list_assets', 'List stored image assets in the workspace or deck.',
    z.strictObject({ deckId: z.uuid().optional() }), readHints, ({ deckId }) =>
      ok('Stored assets.', { assets: studio.listAssets(deckId) }));

  tool('search_icons', 'Search 2,151 built-in Lucide semantic icons (supports EN/VI queries).',
    z.strictObject({ query: z.string().max(64).optional(), limit: z.number().int().min(1).max(50).optional(), locale: localeTagSchema.optional() }), readHints, ({ query, limit, locale }) =>
      ok('Matching icons.', { icons: studio.searchIcons(query, limit, locale) }));

  tool('render_slide', 'Return a resource URI for a canonical 1920x1080 SVG frame. Always inspect rendered frames or PNG exports visually before delivering.',
    slideInput.extend({
      timeMs: z.number().int().min(0).max(120_000).optional(),
      locale: localeTagSchema.optional(),
    }), readHints, (input) => {
      const current = getDeck(studio, input);
      if (!current.slides.some(({ id }) => id === input.slideId)) {
        return { ...ok('Slide not found.', { code: 'missing', message: 'Slide not found.' }), isError: true };
      }
      const index = input.timeMs ?? 'static';
      const localeSuffix = input.locale ? `.${input.locale}` : '';
      const uri = `slideforge://decks/${input.deckId}/slides/${input.slideId}/revisions/${current.revision}/frames/${index}${localeSuffix}`;
      const result = ok('Slide frame available as an SVG resource. Use export_deck with inlinePreview for an inline PNG.', {
        uri, revision: current.revision, locale: input.locale ?? current.sourceLocale ?? 'en-US', mimeType: 'image/svg+xml',
      });
      result.content.push({ type: 'resource_link', uri, name: 'slide.svg', mimeType: 'image/svg+xml' });
      return result;
    });

  tool('validate_slide', 'Validate layout, typography, contrast, collisions, and communication critique for a slide.',
    slideInput.extend({ locale: localeTagSchema.optional() }), readHints, ({ deckId, slideId, locale, revision }) =>
      ok('Slide validation result.', studio.validateSlide(deckId, slideId, locale, revision)));

  tool('validate_deck', 'Validate all active slides in a presentation across locales and run deck-level preflight critique.',
    deckInput.extend({ locales: z.array(localeTagSchema).max(2).optional() }), readHints, ({ deckId, revision, locales }) =>
      ok('Deck validation result.', {
        ...studio.validateDeck(deckId, revision, locales),
        preflight: studio.preflightDeck(deckId, revision, locales?.[0]),
      }));

  tool('preview_commands', 'Dry-run a typed command batch without changing the deck. Use canonical command shapes; for template changes pass {operation:"switchTemplate",slideId,template:{id:"image"}}, then {operation:"setSlideLayout",slideId,layout:"photo-split-left"}. Supply renderSlideId and previewFormat="png" to inspect before committing.',
    batchCommandSchema.omit({ operation: true }).extend({
      renderSlideId: z.uuid().optional(),
      locale: localeTagSchema.optional(),
      previewFormat: z.enum(['svg', 'png']).optional(),
    }), readHints, async ({ renderSlideId, locale, previewFormat = 'svg', ...input }) => {
      const { renderedPreview, ...dryRun } = studio.previewCommands(
        { operation: 'batch_commands', ...input }, { renderSlideId, locale },
      );
      if (!renderedPreview) return ok('Dry-run preview.', dryRun);
      const png = previewFormat === 'png';
      const bytes = png ? await studio.rasterizePreview(renderedPreview.svg) : Buffer.from(renderedPreview.svg, 'utf8');
      const mimeType = png ? 'image/png' : 'image/svg+xml';
      const artifact = studio.artifacts.add({
        bytes, mimeType, extension: previewFormat,
        fidelity: {
          format: previewFormat, revision: dryRun.expectedRevision, locale: renderedPreview.locale,
          slides: [{ id: renderedPreview.slideId, frames: 1 }], notesIncluded: false,
          diagnostics: ['DRAFT_PREVIEW'],
        },
      });
      const inline = png && bytes.length <= 1024 * 1024;
      const result = ok('Draft slide preview ready.', { ...dryRun, artifact,
        ...(png && { preview: inline ? 'inline' : 'resource-only' }),
      });
      result.content.push({ type: 'resource_link', uri: artifact.uri, name: `preview.${previewFormat}`,
        mimeType: artifact.mimeType, size: artifact.byteLength });
      if (inline) result.content.push({ type: 'image', data: bytes.toString('base64'), mimeType: 'image/png' });
      return result;
    });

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
