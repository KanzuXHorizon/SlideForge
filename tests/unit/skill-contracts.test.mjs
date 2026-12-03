import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { slideThemes } from '../../packages/design-tokens/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';
import { templateRegistry } from '../../packages/templates/dist/index.js';
import { getIconMeta } from '../../packages/visuals/dist/index.js';

const SKILL_ROOT = 'skills/slideforge/slide-authoring';
const AGENT_SKILL_ROOT = '.agents/skills/slide-authoring';

const REQUIRED_DOCS = [
  'SKILL.md',
  'quick-reference.md',
  'presentation-planning.md',
  'copywriting.md',
  'design-principles.md',
  'layout-selection.md',
  'typography.md',
  'themes-and-colors.md',
  'brand-and-masters.md',
  'slide-editing.md',
  'component-catalog.md',
  'diagrams-and-flows.md',
  'icons.md',
  'charts.md',
  'images-and-assets.md',
  'speaker-notes.md',
  'visual-quality.md',
  'export-fidelity.md',
  'anti-patterns.md',
  'examples/README.md',
];

test('slide-authoring skill hierarchy exists and is mirrored identically in .agents/skills', () => {
  for (const rel of REQUIRED_DOCS) {
    const primary = join(SKILL_ROOT, rel);
    const mirror = join(AGENT_SKILL_ROOT, rel);
    assert.ok(existsSync(primary), `Missing ${primary}`);
    assert.ok(existsSync(mirror), `Missing ${mirror}`);
    assert.equal(readFileSync(primary, 'utf8'), readFileSync(mirror, 'utf8'), `Mirror drift at ${rel}`);
  }
  const examples = readdirSync(join(SKILL_ROOT, 'examples')).filter((f) => f.endsWith('.json')).sort();
  const mirrorExamples = readdirSync(join(AGENT_SKILL_ROOT, 'examples')).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(examples, mirrorExamples);
  assert.ok(examples.length >= 14);
});

test('skill documentation references only valid MCP tools from spec/mcp-tools.json', () => {
  const mcpSpec = JSON.parse(readFileSync('spec/mcp-tools.json', 'utf8'));
  const validTools = new Set(mcpSpec.tools.map((t) => t.name));
  const toolLikeRe = /\b(?:get|list|create|update|switch|apply|batch|reorder|duplicate|trash|restore|import|export|validate|render|search|preview|cancel|open|control|upsert|request|review|generate|repair)_[a-z_]+\b/gu;
  const ignored = new Set(['create_backup_artifact', 'search_icons_query']);

  for (const rel of REQUIRED_DOCS) {
    const text = readFileSync(join(SKILL_ROOT, rel), 'utf8');
    const matches = text.match(toolLikeRe) ?? [];
    for (const token of matches) {
      if (ignored.has(token)) continue;
      assert.ok(validTools.has(token), `Unknown MCP tool "${token}" referenced in ${rel}`);
    }
  }
});

test('all executable slide-authoring examples pass Studio validation and render non-empty SVG', () => {
  const validThemes = new Set(Object.keys(slideThemes));
  const validTemplates = new Set(templateRegistry.map((t) => t.id));
  const exampleFiles = readdirSync(join(SKILL_ROOT, 'examples')).filter((f) => f.endsWith('.json')).sort();
  const studio = new Studio(':memory:');

  try {
    for (const file of exampleFiles) {
      const recipe = JSON.parse(readFileSync(join(SKILL_ROOT, 'examples', file), 'utf8'));
      assert.ok(validThemes.has(recipe.theme.id), `Invalid theme in ${file}: ${recipe.theme.id}`);
      assert.ok(validTemplates.has(recipe.template.id), `Invalid template in ${file}: ${recipe.template.id}`);

      for (const item of recipe.items ?? []) {
        if (item.icon) assert.ok(getIconMeta(item.icon), `Unknown icon "${item.icon}" in ${file}`);
      }
      for (const node of recipe.visualData?.diagram?.nodes ?? []) {
        if (node.icon) assert.ok(getIconMeta(node.icon), `Unknown diagram icon "${node.icon}" in ${file}`);
      }

      const slug = file.replace(/\.json$/u, '');
      const created = studio.execute({
        operation: 'createDeck',
        title: `Recipe ${slug}`,
        locale: recipe.locale ?? 'en-US',
        requestId: `create-${slug}`,
      });
      const slideId = created.slides[0].id;
      const commands = [
        { operation: 'applyTheme', theme: recipe.theme },
        { operation: 'switchTemplate', slideId, template: recipe.template },
        { operation: 'setSlideLayout', slideId, layout: recipe.layout ?? 'default' },
        { operation: 'updateSlide', slideId, title: recipe.title, body: recipe.body ?? '' },
      ];
      if (recipe.items?.length) commands.push({ operation: 'updateSmartItems', slideId, items: recipe.items });
      if (recipe.rows?.length) commands.push({ operation: 'updateDataset', slideId, rows: recipe.rows });
      if (recipe.chartStyle) commands.push({ operation: 'updateChartStyle', slideId, style: recipe.chartStyle });
      if (recipe.visualData) commands.push({ operation: 'updateVisualData', slideId, visualData: recipe.visualData });

      const updated = studio.execute({
        operation: 'batch_commands',
        deckId: created.id,
        expectedRevision: created.revision,
        requestId: `compose-${slug}`,
        commands,
      });

      const validation = studio.validateDeck(updated.id, updated.revision, [recipe.locale ?? 'en-US']);
      assert.equal(validation.ok, true, `Validation failed for ${file}: ${JSON.stringify(validation)}`);
      const critique = studio.critiqueSlide(updated.id, slideId, recipe.locale ?? 'en-US');
      assert.equal(critique.technicalStatus, 'checks-passed', `Critique failed for ${file}: ${JSON.stringify(critique.issues)}`);

      const svg = studio.slideSvg(updated.id, slideId, undefined, recipe.locale ?? 'en-US');
      assert.match(svg, /^<svg /);
      assert.match(svg, /viewBox="0 0 1920 1080"/);
    }
  } finally {
    studio.close();
  }
});

test('MCP resources and context expose slide-authoring guides, icons, and layout modes', { timeout: 25000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-skill-mcp-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const database = join(folder, 'studio.sqlite');
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: database },
    stderr: 'ignore',
  });
  const client = new Client({ name: 'skill-contract-test', version: '1.0.0' });

  try {
    await client.connect(transport);

    const ctx = await client.callTool({ name: 'get_context', arguments: {} });
    assert.equal(ctx.structuredContent.skillEntrypoint, 'slideforge://skills/slide-authoring');
    assert.ok(ctx.structuredContent.iconCount >= 2000);
    assert.ok(ctx.structuredContent.layoutModes.includes('before-after'));
    assert.ok(ctx.structuredContent.layoutModes.includes('compare-neutral'));

    const icons = await client.callTool({ name: 'search_icons', arguments: { query: 'homework' } });
    assert.ok(icons.structuredContent.icons.some((i) => i.id === 'book-open'));

    const tpl = await client.callTool({ name: 'get_template', arguments: { templateId: 'stackDiagram' } });
    assert.ok(tpl.structuredContent.template.whenToUse.includes('before-after'));
    assert.ok(tpl.structuredContent.template.copyBudgets.titleChars > 0);
    assert.ok(tpl.structuredContent.template.engineNotes.length >= 1);
    assert.equal(tpl.structuredContent.template.itemLimitsByLayout['priority-focus'].max, 5);
    const tplJson = JSON.parse(tpl.content[0].text.slice(tpl.content[0].text.indexOf('\n') + 1));
    assert.deepEqual(tplJson, tpl.structuredContent);

    const worldMapTpl = await client.callTool({ name: 'get_template', arguments: { templateId: 'world_map' } });
    assert.ok(worldMapTpl.structuredContent.template.dataFields.includes('visualData.regions'));
    const archTpl = await client.callTool({ name: 'get_template', arguments: { templateId: 'architecture' } });
    assert.ok(!archTpl.structuredContent.template.dataFields.includes('visualData.venn'));

    const mainSkill = await client.readResource({ uri: 'slideforge://skills/slide-authoring' });
    assert.match(mainSkill.contents[0].text, /Mandatory 10-Stage Workflow/);
    assert.match(mainSkill.contents[0].text, /Author Mode Boundary/);
    assert.match(mainSkill.contents[0].text, /Pre-Flight Discovery & Brainstorming/);

    const quickRef = await client.readResource({ uri: 'slideforge://skills/quick-reference' });
    assert.match(quickRef.contents[0].text, /Complete Template Inventory/);

    const subGuide = await client.readResource({ uri: 'slideforge://skills/component-catalog' });
    assert.match(subGuide.contents[0].text, /smartItemsSchema/);

    const exampleDoc = await client.readResource({ uri: 'slideforge://skills/example-01-opening-ab-comparison' });
    assert.equal(JSON.parse(exampleDoc.contents[0].text).layout, 'compare-neutral');

    const brandDoc = await client.readResource({ uri: 'slideforge://skills/brand-and-masters' });
    assert.match(brandDoc.contents[0].text, /Brand Kit & Slide Master/);

    const editingDoc = await client.readResource({ uri: 'slideforge://skills/slide-editing' });
    assert.match(editingDoc.contents[0].text, /Surgical Slide Editing/);

    const manifest = JSON.parse(readFileSync('spec/capability-manifest.json', 'utf8'));
    assert.equal(manifest.templateCount, templateRegistry.length);
    assert.equal(manifest.iconCount, ctx.structuredContent.iconCount);
    assert.deepEqual(manifest.layoutModes, ctx.structuredContent.layoutModes);
    assert.ok(manifest.skillGuides.includes('brand-and-masters'));
    assert.ok(manifest.skillGuides.includes('slide-editing'));
    assert.ok(ctx.structuredContent.availableSkills.includes('brand-and-masters'));
    assert.ok(ctx.structuredContent.availableSkills.includes('slide-editing'));
  } finally {
    await client.close();
  }
});
