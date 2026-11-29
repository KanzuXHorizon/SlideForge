import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slideThemeList } from '../packages/design-tokens/dist/index.js';
import { describeTemplate, templateRegistry } from '../packages/templates/dist/index.js';
import { iconCount } from '../packages/visuals/dist/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = resolve(root, 'skills/slideforge/slide-authoring');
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
    label: t.label,
    isDark: t.isDark,
    surfaceStyle: t.surfaceStyle,
    plotStyle: t.plotStyle,
    fonts: { display: t.displayFont, body: t.bodyFont, mono: t.monoFont },
  })),
  layoutModes: [
    'default', 'split-left', 'split-right', 'before-after', 'compare-neutral', 'compare-clean', 'light',
    'bento', 'open-metaphor', 'priority-focus', 'visual-before-after', 'manifesto',
    'photo-full-bleed', 'photo-split-left', 'photo-split-right',
  ],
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
  ],
  skillGuides: guideFiles,
  templates: templateRegistry.map((t) => {
    const d = describeTemplate(t.id);
    return {
      id: t.id,
      role: t.role,
      title: t.title,
      whenToUse: d?.whenToUse,
      avoidWhen: d?.avoidWhen,
      supportedLayouts: d?.supportedLayouts ?? ['default'],
    };
  }),
};

const outPath = resolve(root, 'spec/capability-manifest.json');
writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Generated ${outPath}: ${manifest.templateCount} templates, ${manifest.layoutModes.length} layouts, ${manifest.iconCount} icons, ${manifest.skillGuides.length} skill guides.`);
