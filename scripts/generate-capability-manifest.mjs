import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stackItemRange } from '../packages/contracts/dist/index.js';
import { slideThemeList } from '../packages/design-tokens/dist/index.js';
import { describeTemplate, templateRegistry } from '../packages/templates/dist/index.js';
import { iconCount } from '../packages/visuals/dist/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = resolve(root, 'skills/slideforge/slide-authoring');
const agentSkillDir = resolve(root, '.agents/skills/slide-authoring');

const escCell = (text) => String(text ?? '').replace(/\|/gu, '\\|').replace(/\r?\n/gu, ' ').trim();

function buildQuickReference() {
  const lines = [
    '# SlideForge Quick Reference (Auto-Generated)',
    '',
    'Generated directly from SlideForge contracts, design tokens, and template registry. Use alongside `SKILL.md` in Author Mode without reading source files.',
    '',
    '## 1. Hard Schema & Projection Budgets',
    '',
    '| Field / Constraint | Hard Limit | Recommended Projection Budget |',
    '|---|---|---|',
    '| `slide.title` | `<= 100` chars (warning >110) | `<= 76-80` chars (6-12 high-signal words) |',
    '| `slide.body` | `<= 320` chars | `<= 140-160` chars (distinct context, never echo title) |',
    '| `items[].title` / `items[].body` | `<= 100` / `<= 240` chars (`<= 10` items) | `<= 40-48` / `<= 90-110` chars (set-aside `<= 48`) |',
    '| `items[].badge` | `<= 40` chars | `<= 20` chars (e.g. `A`, `B`, `BEFORE`, `AFTER`, `01`) |',
    '| `rows` (chart dataset) | `<= 6` rows; `label <= 24` chars | `2-6` concise rows with unit in title/subtitle |',
    '| `slide.notes` | `<= 65,000` chars | Spoken prose + pacing cues (never leaked to audience) |',
    '| `visualData.diagram` | `<= 32` nodes, `<= 64` edges | `<= 8` nodes (`icon-above` `<= 5`), `sublabel` 2-6 words |',
    '| `visualData.timeline.segments` | `1-10` segments | Sum of durations must match `totalDuration` |',
    '| Slide projection words | Warning `> 90` words | `<= 75-90` total words across title, body, and items |',
    '',
    '- **ID Formats**: `slideId`, `items[].id`, `sectionId`, and `venn.intersections[].setIds[]` must be RFC 4122 UUIDs; `diagram.nodes[].id`, `timeline.segments[].id`, and `theme.id` are slugs (`^[A-Za-z0-9:_-]{1,64}$`); `requestId` is `^[A-Za-z0-9_-]{1,80}$`.',
    '- **`updateVisualData` Semantics**: `updateVisualData` replaces `slide.visualData` wholesale (no shallow merge); combine all `visualData` keys in one call or run it before `updateDiagram` / `updateTable`.',
    '- **Direct Local Export & Batch Motion**: `export_deck` and `create_backup` accept an optional absolute `outputPath` (over stdio) matching the output extension (`.pptx`, `.pdf`, `.html`, `.png`, `.svg`, `.zip` for multi-slide PNG/SVG, `.slideforge` for backup), and the temporary artifact LRU cache holds up to 64 entries. `batch_commands` supports `{ operation: "autoChoreograph", slideId, style?: "cinema"|"subtle"|"energetic", trigger?: "onEnter"|"onClick", transition? }` to choreograph multiple slides atomically in one revision.',
    '- **PNG Exports**: `export_deck` with `format: "png"` outputs a single PNG when `slideIds: [id]`, or a `.zip` archive when exporting multiple slides; `render_slide` always returns a direct SVG frame resource.',
    '',
    '## 2. Built-In Themes (6)',
    '',
    '| Theme ID | Surface | Display / Body / Mono | Surface & Plot | Primary Colors |',
    '|---|---|---|---|---|',
  ];

  for (const t of slideThemeList) {
    lines.push(
      `| \`${t.id}\` | ${t.isDark ? 'Dark' : 'Light'} | ${t.displayFont} / ${t.bodyFont} / ${t.monoFont} | ${t.surfaceStyle} / ${t.plotStyle} | bg \`${t.background}\`, ink \`${t.ink}\`, accent \`${t.accent}\`, cover \`${t.coverBg}\` |`,
    );
  }

  lines.push('', `## 3. Complete Template Inventory (${templateRegistry.length} Templates by Archetype)`, '');

  const byArchetype = new Map();
  for (const entry of templateRegistry) {
    const list = byArchetype.get(entry.archetype) ?? [];
    list.push(describeTemplate(entry.id));
    byArchetype.set(entry.archetype, list);
  }

  for (const [archetype, templates] of byArchetype.entries()) {
    lines.push(`### ${archetype}`, '');
    lines.push('| Template ID | Layouts | Max Items | Data Fields | Engine Notes |');
    lines.push('|---|---|---|---|---|');
    for (const d of templates) {
      const layouts = (d.supportedLayouts ?? ['default']).map((l) => `\`${l}\``).join(', ');
      const maxCol = d.id === 'stackDiagram'
        ? (d.supportedLayouts ?? ['default']).map((l) => {
          const r = stackItemRange(l);
          return `${l}:${r.min}-${r.max}`;
        }).join('; ')
        : String(d.maxItems);
      const fields = (d.dataFields ?? []).map((f) => `\`${f}\``).join(', ');
      const notes = d.engineNotes?.length ? d.engineNotes.join(' ') : (d.copyBudgets ? `title<=${d.copyBudgets.titleChars}` : '');
      lines.push(`| \`${d.id}\` | ${layouts} | ${escCell(maxCol)} | ${fields} | ${escCell(notes)} |`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

const quickRefContent = buildQuickReference();
mkdirSync(skillDir, { recursive: true });
mkdirSync(agentSkillDir, { recursive: true });
writeFileSync(resolve(skillDir, 'quick-reference.md'), quickRefContent, 'utf8');
writeFileSync(resolve(agentSkillDir, 'quick-reference.md'), quickRefContent, 'utf8');

const guideFiles = readdirSync(skillDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => (name === 'SKILL.md' ? 'slide-authoring' : name.replace(/\.md$/u, '')))
  .sort();

const manifest = {
  schemaVersion: '2.0',
  locales: ['en-US', 'vi-VN'],
  aspectRatio: '16:9',
  canvas: { width: 1920, height: 1080, safeMargin: 80, footerZone: { yMin: 944, yMax: 1000 } },
  themes: slideThemeList.map((t) => ({
    id: t.id,
    label: t.name,
    isDark: t.isDark,
    surfaceStyle: t.surfaceStyle,
    plotStyle: t.plotStyle,
    fonts: { display: t.displayFont, body: t.bodyFont, mono: t.monoFont },
  })),
  layoutModes: [...new Set(templateRegistry.flatMap(({ id }) => describeTemplate(id).supportedLayouts ?? ['default']))],
  templateCount: templateRegistry.length,
  iconCount,
  brandKit: {
    fields: ['organization', 'primaryLogoSha256', 'darkLogoSha256', 'logoPlacement', 'logoMaxHeight', 'secondaryAccent'],
    placements: ['none', 'top-right', 'bottom-right', 'bottom-left'],
  },
  slideMaster: {
    header: ['show', 'style', 'label', 'showProgress'],
    headerStyles: ['theme', 'minimal', 'none'],
    footer: ['left', 'center', 'right', 'showSlideNumber', 'showTotalSlides'],
    suppressOn: ['cover', 'divider', 'statement', 'photo'],
    perSlideOverride: ['hideHeader', 'hideFooter', 'hideLogo', 'headerStyle'],
  },
  rubricDimensions: [
    'contentFidelity', 'typography', 'composition', 'hierarchy', 'polish',
    'visualCommunication', 'diversity', 'brandConsistency', 'exportReliability', 'accessibility',
  ],
  deckAntiSlopChecks: [
    'CONSECUTIVE_TEMPLATE_REPEAT',
    'MONOTONOUS_COMPOSITION_FINGERPRINT',
    'CARD_MONOCULTURE',
    'REPETITIVE_SUBTITLE_STACK',
    'UNRESOLVED_PLACEHOLDER_SLIDE',
    'DOMINANT_TEMPLATE_OVERUSE',
    'DUPLICATE_NON_LOGO_IMAGE',
  ],
  slideAntiSlopChecks: [
    'WEAK_HEADLINE_HIERARCHY',
    'UNDERUSED_PANEL',
    'EXCESSIVE_LETTER_SPACING',
    'BIASED_COMPARISON_ACCENT',
    'DENSE_PROJECTION_COPY',
    'GENERIC_PLACEHOLDER_COPY',
  ],
  skillGuides: guideFiles,
  templates: templateRegistry.map((t) => {
    const d = describeTemplate(t.id);
    return {
      id: t.id,
      role: t.role,
      title: t.label,
      whenToUse: d?.whenToUse,
      avoidWhen: d?.avoidWhen,
      supportedLayouts: d?.supportedLayouts ?? ['default'],
    };
  }),
};

const outPath = resolve(root, 'spec/capability-manifest.json');
writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Generated ${outPath}: ${manifest.templateCount} templates, ${manifest.layoutModes.length} layouts, ${manifest.iconCount} icons, ${manifest.skillGuides.length} skill guides.`);
