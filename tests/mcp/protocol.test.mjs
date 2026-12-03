import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { once } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { connectTrustedHost } from '../../packages/mcp/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-mcp-'));
  t.after(() => rm(folder, { recursive: true }));
  return join(folder, 'studio.sqlite');
}

function parseToolText(result) {
  assert.equal(result.content[0].type, 'text');
  const text = result.content[0].text;
  const newline = text.indexOf('\n');
  assert.ok(newline > 0, `Expected summary + JSON in content[0].text, got: ${text}`);
  return JSON.parse(text.slice(newline + 1));
}

test('SDK stdio negotiation, resource/prompt discovery, revision guard and real render', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const studio = new Studio(database);
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  const client = new Client({ name: 'slideforge-test', version: '1.0.0' });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.ok(tools.some(({ name, inputSchema }) => name === 'batch_commands' && inputSchema.properties.commands));
    const specTools = JSON.parse(readFileSync('spec/mcp-tools.json', 'utf8'));
    assert.deepEqual(
      tools.map((tool) => tool.name).sort(),
      specTools.tools.map((tool) => tool.name).sort(),
    );

    const call = (name, args = {}) => client.callTool({ name, arguments: args });
    const create = await call('create_deck', { title: 'Protocol presentation', requestId: 'create' });
    assert.equal(create.isError, undefined);
    assert.deepEqual(parseToolText(create), create.structuredContent);
    const initial = create.structuredContent.deck;
    const slideId = initial.slides[0].id;
    const edit = {
      deckId: initial.id, expectedRevision: 1, requestId: 'edit',
      commands: [
        { operation: 'updateText', slideId, title: 'Hồ sơ nghiên cứu', body: 'Measured samples' },
        { operation: 'updateDataset', slideId, rows: [{ label: 'Site A', value: -3 }] },
      ],
    };
    const updated = await call('batch_commands', edit);
    assert.equal(updated.isError, undefined);
    assert.equal(updated.structuredContent.deck.revision, 2);
    assert.deepEqual(studio.get(initial.id), updated.structuredContent.deck);
    assert.deepEqual((await call('batch_commands', edit)).structuredContent.deck, updated.structuredContent.deck);
    const conflict = await call('batch_commands', { ...edit, requestId: 'stale' });
    assert.equal(conflict.isError, true);
    assert.equal(conflict.structuredContent.code, 'conflict');
    assert.deepEqual(parseToolText(conflict), conflict.structuredContent);
    const malformed = await call('batch_commands', {
      ...edit, expectedRevision: 2, requestId: 'malformed',
      commands: [{ operation: 'updateText', slideId, title: 'Wrong payload', body: '', unexpected: true }],
    });
    assert.equal(malformed.isError, true);
    assert.equal(studio.get(initial.id).revision, 2);

    const { structuredContent } = await call('render_slide', { deckId: initial.id, slideId });
    assert.ok(structuredContent.uri.endsWith('/revisions/2/frames/static'));
    assert.equal((await client.listResourceTemplates()).resourceTemplates.length, 6);
    const listedResources = (await client.listResources()).resources;
    assert.ok(listedResources.length > 0);
    assert.ok(listedResources.some((r) => r.uri === 'slideforge://skills/slide-authoring'));
    assert.ok(listedResources.some((r) => r.uri === 'slideforge://skills/quick-reference'));
    const resource = await client.readResource({ uri: structuredContent.uri });
    assert.equal(resource.contents[0].mimeType, 'image/svg+xml');
    assert.match(resource.contents[0].text, /Hồ sơ nghiên cứu/);
    assert.match(resource.contents[0].text, />-3</);
    const deckRes = await client.readResource({ uri: `slideforge://decks/${initial.id}` });
    assert.equal(JSON.parse(deckRes.contents[0].text).revision, 2);
    const slideRes = await client.readResource({ uri: `slideforge://decks/${initial.id}/slides/${slideId}` });
    assert.equal(JSON.parse(slideRes.contents[0].text).id, slideId);
    const tplRes = await client.readResource({ uri: 'slideforge://templates/chart_column' });
    assert.equal(JSON.parse(tplRes.contents[0].text).id, 'chart_column');
    const skillRes = await client.readResource({ uri: 'slideforge://skills/academic-deck' });
    assert.match(skillRes.contents[0].text, /academic presentation/);

    const exported = await call('export_deck', { deckId: initial.id, expectedRevision: 2, format: 'svg' });
    assert.equal(exported.isError, undefined);
    const { artifact } = exported.structuredContent;
    assert.equal(artifact.localPath, undefined);
    assert.ok(Date.parse(artifact.expiresAt) > Date.now());
    assert.ok(exported.content.some((item) => item.type === 'resource_link' && item.uri === artifact.uri));
    const output = await client.readResource({ uri: exported.structuredContent.artifact.uri });
    assert.match(Buffer.from(output.contents[0].blob, 'base64').toString('utf8'), /Hồ sơ nghiên cứu/);
    const prompts = await client.listPrompts();
    assert.deepEqual(
      prompts.prompts.map(({ name }) => name).sort(),
      specTools.prompts.slice().sort(),
    );
    assert.match((await client.getPrompt({ name: 'review-slide', arguments: { deckId: initial.id, slideId } })).messages[0].content.text, /legibility/);
    assert.match((await client.getPrompt({ name: 'translate-deck', arguments: { deckId: initial.id, targetLocale: 'vi-VN' } })).messages[0].content.text, /vi-VN/);
  } finally {
    await client.close();
    studio.close();
  }
});

test('stdio exports a durable file to the configured folder and returns inline PNG for review', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const folder = join(dirname(database), 'exports');
  const client = new Client({ name: 'slideforge-delivery-test', version: '1.0.0' });
  let savedPath;
  let expected;
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
      env: { SLIDEFORGE_DB: database, SLIDEFORGE_MCP_EXPORT_DIR: folder }, stderr: 'ignore',
    }));
    const call = (name, args = {}) => client.callTool({ name, arguments: args });
    assert.equal((await call('get_context')).structuredContent.authoringContract.localExportFiles, true);
    const { structuredContent: { deck } } = await call('create_deck', {
      title: 'Bản thử tiếng Việt', locale: 'vi-VN', requestId: 'delivery',
    });
    const args = { deckId: deck.id, expectedRevision: deck.revision, slideIds: [deck.slides[0].id] };
    const preview = await call('export_deck', { ...args, format: 'png', inlinePreview: true });
    assert.equal(preview.isError, undefined);
    assert.equal(preview.structuredContent.artifact.localPath, undefined);
    const image = preview.content.find((item) => item.type === 'image');
    assert.equal(image?.mimeType, 'image/png');
    const frame = await client.readResource({ uri: preview.structuredContent.artifact.uri });
    assert.equal(image.data, frame.contents[0].blob);
    assert.equal(Buffer.from(image.data, 'base64').subarray(1, 4).toString(), 'PNG');
    const invalid = await call('export_deck', { ...args, format: 'pdf', inlinePreview: true });
    assert.equal(invalid.isError, true);
    const saved = await call('export_deck', { ...args, format: 'pdf' });
    assert.equal(saved.isError, undefined);
    const artifact = saved.structuredContent.artifact;
    savedPath = artifact.localPath;
    assert.ok(isAbsolute(savedPath));
    assert.equal(dirname(savedPath), folder);
    assert.equal((await call('get_artifact', { artifactId: artifact.id })).structuredContent.artifact.localPath, savedPath);
    const resource = await client.readResource({ uri: artifact.uri });
    expected = Buffer.from(resource.contents[0].blob, 'base64');
    assert.equal(expected.subarray(0, 4).toString(), '%PDF');
    const repeat = await call('export_deck', { ...args, format: 'pdf' });
    assert.notEqual(repeat.structuredContent.artifact.localPath, savedPath);
  } finally {
    await client.close();
  }
  assert.deepEqual(readFileSync(savedPath), expected);
});

test('SDK renders the requested locale and validates exactly the requested revision', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  const client = new Client({ name: 'slideforge-revision-test', version: '1.0.0' });
  try {
    await client.connect(transport);
    async function call(name, args) {
      const result = await client.callTool({ name, arguments: args });
      assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
      return result.structuredContent;
    }
    const { deck } = await call('create_deck', { title: 'Field samples', locale: 'en-US', requestId: 'snapshot-deck' });
    const deckId = deck.id;
    const slideId = deck.slides[0].id;
    await call('batch_commands', {
      deckId, expectedRevision: 1, requestId: 'snapshot-content',
      commands: [{ operation: 'updateText', slideId, title: 'Field samples', body: 'Compare both sites.' }],
    });
    const { translation } = await call('get_translation_status', { deckId, slideId });
    const { deck: localized } = await call('batch_commands', {
      deckId, expectedRevision: 2, requestId: 'snapshot-translation',
      commands: [{
        operation: 'reviewTranslation', slideId, locale: 'vi-VN',
        translation: { title: 'Mẫu thực địa', body: 'So sánh hai địa điểm.', sourceHash: translation.sourceHash, status: 'approved', provenance: 'manual' },
      }],
    });
    const revision = localized.revision;
    await call('batch_commands', {
      deckId, expectedRevision: revision, requestId: 'snapshot-empty-chart',
      commands: [
        { operation: 'updateText', slideId, title: 'Current chart draft', body: '' },
        { operation: 'switchTemplate', slideId, template: { id: 'chart_column' } },
        { operation: 'updateNotes', slideId, notes: 'Private snapshot cue' },
      ],
    });
    const localizedFrame = await call('render_slide', { deckId, slideId, revision, locale: 'vi-VN' });
    const sourceFrame = await call('render_slide', { deckId, slideId, revision });
    assert.notEqual(localizedFrame.uri, sourceFrame.uri);
    const resource = await client.readResource({ uri: localizedFrame.uri });
    assert.match(resource.contents[0].text, /Mẫu thực địa/u);
    assert.doesNotMatch(resource.contents[0].text, /Field samples|Current chart draft/u);
    const timedFrame = await call('render_slide', { deckId, slideId, revision, timeMs: 0, locale: 'vi-VN' });
    assert.ok(timedFrame.uri.endsWith('/frames/0.vi-VN'));
    assert.match((await client.readResource({ uri: timedFrame.uri })).contents[0].text, /Mẫu thực địa/u);
    const historical = await call('validate_slide', { deckId, slideId, revision, locale: 'vi-VN' });
    assert.equal(historical.revision, revision);
    assert.equal(historical.locale, 'vi-VN');
    assert.equal(historical.ok, true);
    assert.equal(historical.critique.technicalStatus, 'checks-passed');
    const current = await call('validate_slide', { deckId, slideId });
    assert.equal(current.revision, revision + 1);
    assert.equal(current.ok, false);
    assert.ok(current.critique.issues.some(({ code }) => code === 'MISSING_DATA'));
    assert.equal((await call('list_templates', {})).templates.find(({ id }) => id === 'stackDiagram').itemLimitsByLayout['priority-focus'], 5);
    const preview = await call('preview_commands', {
      deckId, expectedRevision: current.revision, requestId: 'snapshot-layout-preview',
      renderSlideId: slideId, locale: 'en-US',
      commands: [
        { operation: 'updateDataset', slideId, rows: [{ label: 'Observed', value: 24 }] },
        { operation: 'setSlideLayout', slideId, layout: 'split-left' },
        { operation: 'updateText', slideId, title: 'Proposed evidence layout', body: 'Reviewed before committing.' },
      ],
    });
    assert.equal(preview.slides[0].quality.ok, true);
    assert.equal(preview.artifact.fidelity.revision, current.revision);
    assert.deepEqual(preview.artifact.fidelity.diagnostics, ['DRAFT_PREVIEW']);
    const draft = await client.readResource({ uri: preview.artifact.uri });
    const svg = Buffer.from(draft.contents[0].blob, 'base64').toString('utf8');
    assert.match(svg, /Proposed evidence layout/u);
    assert.match(svg, /Observed/u);
    assert.doesNotMatch(svg, /Private snapshot cue/u);
    const { deck: recorded } = await call('get_deck', { deckId });
    assert.equal(recorded.revision, current.revision);
    assert.equal(recorded.slides[0].title, 'Current chart draft');
    assert.equal(recorded.slides[0].layout, undefined);
  } finally {
    await client.close();
  }
});

test('all action-parity operations execute cleanly via MCP with lock and CAS checks', { timeout: 35000 }, async (t) => {
  const database = await fixture(t);
  const studio = new Studio(database);
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  const client = new Client({ name: 'slideforge-parity-test', version: '1.0.0' });
  const seenOps = new Set();
  let seq = 0;
  const req = () => `parity-${++seq}`;
  const call = async (name, args) => {
    const res = await client.callTool({ name, arguments: args });
    assert.equal(res.isError, undefined, `${name} failed: ${JSON.stringify(res)}`);
    return res.structuredContent;
  };
  try {
    await client.connect(transport);
    const paritySpec = JSON.parse(readFileSync('spec/action-parity.json', 'utf8'));

    // Read query tools smoke
    const ctxRes = await client.callTool({ name: 'get_context', arguments: {} });
    assert.deepEqual(parseToolText(ctxRes), ctxRes.structuredContent);
    assert.equal(ctxRes.structuredContent.aspectRatio, '16:9');
    assert.ok((await call('list_templates', {})).templates.length >= 84);
    const tplRes = await client.callTool({ name: 'get_template', arguments: { templateId: 'big-numbers' } });
    assert.deepEqual(parseToolText(tplRes), tplRes.structuredContent);
    assert.equal(tplRes.structuredContent.template.id, 'big-numbers');
    const exampleRes = await client.callTool({ name: 'get_template_examples', arguments: { templateId: 'chart_column' } });
    assert.ok(exampleRes.structuredContent.svg.includes('<svg'));
    assert.ok(!exampleRes.content[0].text.includes('<svg'));
    assert.equal(parseToolText(exampleRes).slide.template.id, 'chart_column');
    assert.ok((await call('list_themes', {})).themes.length >= 3);
    const iconsRes = await client.callTool({ name: 'search_icons', arguments: { query: 'check' } });
    assert.deepEqual(parseToolText(iconsRes), iconsRes.structuredContent);
    assert.ok(iconsRes.structuredContent.icons.length >= 1);
    assert.ok((await call('list_capabilities', {})).tools.length === 49);

    // 1. createDeck
    let deck = (await call('create_deck', { title: 'Parity Deck', requestId: req() })).deck;
    seenOps.add('createDeck');
    const deckId = deck.id;
    let s1 = deck.slides[0].id;
    const batch = async (commands) => {
      for (const c of commands) seenOps.add(c.operation);
      deck = (await call('batch_commands', { deckId, expectedRevision: deck.revision, requestId: req(), commands })).deck;
      return deck;
    };

    // Deck-level ops
    await batch([
      { operation: 'renameDeck', title: 'Parity Deck Renamed' },
      { operation: 'moveDeck', folder: 'Research' },
      { operation: 'updateDeckTags', tags: ['v3', 'parity'] },
      { operation: 'trashDeck' },
      { operation: 'restoreDeck' },
      { operation: 'createTheme', theme: { id: 'custom-1', name: 'Custom Theme', accent: '#155B98', background: '#F8F9FA' } },
      { operation: 'updateTheme', theme: { id: 'custom-1', name: 'Custom Theme 2', accent: '#A83C08', background: '#F8F9FA' } },
    ]);
    deck = (await call('apply_theme', { deckId, expectedRevision: deck.revision, requestId: req(), theme: { id: 'custom-1', name: 'Custom Theme 2', accent: '#A83C08', background: '#F8F9FA' } })).deck;
    seenOps.add('applyTheme');

    // Slide & section ops
    const s2 = randomUUID();
    deck = (await call('create_slide', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s2 })).deck;
    seenOps.add('addSlide');
    const s3 = randomUUID();
    deck = (await call('duplicate_slide', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s2, newSlideId: s3 })).deck;
    seenOps.add('duplicateSlide');
    deck = (await call('reorder_slides', { deckId, expectedRevision: deck.revision, requestId: req(), slideOrder: [s1, s3, s2] })).deck;
    seenOps.add('reorderSlides');
    deck = (await call('trash_slide', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s3 })).deck;
    seenOps.add('trashSlide');
    deck = (await call('restore_slide', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s3 })).deck;
    seenOps.add('restoreSlide');

    const sec1 = randomUUID();
    const sec2 = randomUUID();
    await batch([
      { operation: 'createSection', sectionId: sec1, title: 'Intro', slideIds: [s1] },
      { operation: 'createSection', sectionId: sec2, title: 'Body', slideIds: [s2] },
      { operation: 'renameSection', sectionId: sec1, title: 'Introduction' },
      { operation: 'reorderSections', order: [sec2, sec1] },
      { operation: 'removeSection', sectionId: sec2 },
      { operation: 'setSlideHidden', slideId: s3, hidden: true },
      { operation: 'setSlideLayout', slideId: s1, layout: 'split-60-40' },
      { operation: 'convertToClassic', slideId: s3 },
    ]);
    deck = (await call('switch_template', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, template: { id: 'cards' } })).deck;
    seenOps.add('switchTemplate');
    deck = (await call('update_slide', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, title: 'Updated via tool', body: 'Updated body' })).deck;
    seenOps.add('updateSlide');

    // Element, lock, align, distribute, group, layer, asset ops
    const svgAsset = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#155B98"/></svg>');
    const asset1 = (await call('import_asset', { bytesBase64: svgAsset.toString('base64'), requestId: req() })).asset;
    const asset2 = (await call('import_asset', {
      bytesBase64: Buffer.from(svgAsset.toString().replace('#155B98', '#92571c')).toString('base64'), requestId: req(),
    })).asset;
    seenOps.add('importAsset');
    assert.ok((await call('list_assets', {})).assets.length >= 1);

    const e1 = randomUUID();
    const e2 = randomUUID();
    const e3 = randomUUID();
    const g1 = randomUUID();
    await batch([
      { operation: 'insertElement', slideId: s3, element: { id: e1, geometry: { x: 100, y: 120, width: 120, height: 80 }, shape: 'rectangle', fill: '#155B98' } },
      { operation: 'duplicateElement', slideId: s3, elementId: e1, newElementId: e2 },
      { operation: 'insertElement', slideId: s3, element: { id: e3, geometry: { x: 500, y: 200, width: 140, height: 90 }, shape: 'image', fill: '#FFFFFF', assetSha256: asset1.sha256 } },
      { operation: 'updateTransform', slideId: s3, elementId: e2, geometry: { x: 260, y: 150, width: 120, height: 80 } },
      { operation: 'updateStyle', slideId: s3, elementId: e2, fill: '#A83C08' },
      { operation: 'groupElements', slideId: s3, groupId: g1, elementIds: [e1, e2] },
      { operation: 'ungroupElements', slideId: s3, groupId: g1 },
      { operation: 'reorderLayers', slideId: s3, order: [e3, e2, e1] },
      { operation: 'alignElements', slideId: s3, elementIds: [e1, e2], align: 'top' },
      { operation: 'distributeElements', slideId: s3, elementIds: [e1, e2, e3], axis: 'horizontal' },
      { operation: 'updateImageCrop', slideId: s3, elementId: e3, crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } },
      { operation: 'replaceAsset', slideId: s3, elementId: e3, assetSha256: asset2.sha256 },
      { operation: 'updateStyle', slideId: s3, elementId: e3, fill: '#FFFFFF', alt: 'Mẫu ảnh' },
      { operation: 'setElementLock', slideId: s3, elementId: e1, locked: true },
    ]);
    const image = deck.slides.find(({ id }) => id === s3).shapes.find(({ id }) => id === e3);
    assert.equal(image.assetSha256, asset2.sha256);
    assert.equal(image.alt, 'Mẫu ảnh');
    assert.deepEqual(image.crop, { x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
    for (const [edit, code] of [
      [{ operation: 'updateImageCrop', crop: { x: 0.9, y: 0, width: 0.2, height: 1 } }, 'invalid'],
      [{ operation: 'replaceAsset', assetSha256: '0'.repeat(64) }, 'missing'],
    ]) {
      const result = await client.callTool({
        name: 'batch_commands',
        arguments: {
          deckId, expectedRevision: deck.revision, requestId: req(),
          commands: [{ ...edit, slideId: s3, elementId: e3 }],
        },
      });
      assert.equal(result.isError, true);
      assert.equal(result.structuredContent.code, code);
    }
    // Locked element check
    const lockedRes = await client.callTool({
      name: 'batch_commands',
      arguments: {
        deckId, expectedRevision: deck.revision, requestId: req(),
        commands: [{ operation: 'removeElement', slideId: s3, elementId: e1 }],
      },
    });
    assert.equal(lockedRes.isError, true);
    assert.equal(lockedRes.structuredContent.code, 'conflict');

    await batch([
      { operation: 'setElementLock', slideId: s3, elementId: e1, locked: false },
      { operation: 'removeElement', slideId: s3, elementId: e1 },
    ]);

    // Text, data, table, diagram, smart items, chart style, linked stat
    await batch([
      { operation: 'updateText', slideId: s1, title: 'Parity Metrics', body: 'Measured values 42' },
      { operation: 'updateSmartItems', slideId: s1, items: [{ id: randomUUID(), title: 'Item A', body: 'Details A' }] },
      { operation: 'createDataset', slideId: s1, rows: [{ label: 'Alpha', value: 10 }, { label: 'Beta', value: 25 }] },
      { operation: 'linkStatistic', slideId: s1, statId: 'kpi-1', label: 'Beta KPI', rowIndex: 1, mode: 'value' },
      { operation: 'updateChartStyle', slideId: s1, style: { accent: '#155B98', showLegend: true, mode: 'grouped' } },
      { operation: 'switchTemplate', slideId: s2, template: { id: 'table-v2' } },
      { operation: 'updateDataset', slideId: s2, rows: [{ label: 'Live table row', value: 0 }] },
      { operation: 'updateTable', slideId: s2, table: { headers: ['Col', 'Val'], rows: [['Manual fallback', 12]], source: 'chart' } },
    ]);
    assert.equal(studio.get(deckId).slides.find(({ id }) => id === s2).visualData.table.source, 'chart');
    const table = await call('render_slide', { deckId, slideId: s2 });
    const tableSvg = (await client.readResource({ uri: table.uri })).contents[0].text;
    assert.ok(tableSvg.includes('>Live table row</text>') && tableSvg.includes('>0</text>'));
    assert.ok(!tableSvg.includes('>Manual fallback</text>'));
    await batch([{ operation: 'switchTemplate', slideId: s2, template: { id: 'flow_chart' } }]);
    deck = (await call('update_dataset', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, rows: [{ label: 'Alpha', value: 15 }, { label: 'Beta', value: 30 }] })).deck;
    seenOps.add('updateDataset');
    assert.deepEqual(deck.slides.find(({ id }) => id === s1).linkedStats, [
      { id: 'kpi-1', label: 'Beta KPI', rowIndex: 1, mode: 'value' },
    ]);
    const diagram = {
      nodes: [
        { id: 'check', label: 'Fits?', role: 'decision' },
        { id: 'review', label: 'Review' },
        { id: 'reflow', label: 'Reflow' },
      ],
      edges: [
        { from: 'check', to: 'review', label: 'Pass' },
        { from: 'check', to: 'reflow', label: 'Overflow' },
      ],
    };
    deck = (await call('update_diagram', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s2, diagram })).deck;
    seenOps.add('updateDiagram');
    assert.deepEqual(studio.get(deckId).slides.find(({ id }) => id === s2).visualData.diagram, diagram);
    const flow = await call('render_slide', { deckId, slideId: s2 });
    const flowResource = (await client.readResource({ uri: flow.uri })).contents[0];
    assert.match(flowResource.text, />Pass<\/text>/);
    assert.match(flowResource.text, />Overflow<\/text>/);
    const sets = [randomUUID(), randomUUID()];
    const venn = { intersections: [{ setIds: sets, label: 'Shared evidence checks' }] };
    deck = (await call('batch_commands', { deckId, expectedRevision: deck.revision, requestId: req(), commands: [
      { operation: 'switchTemplate', slideId: s2, template: { id: 'vennDiagram' } },
      { operation: 'updateSmartItems', slideId: s2, items: [
        { id: sets[0], title: 'Field records', body: 'Collected on site.' },
        { id: sets[1], title: 'Lab records', body: 'Collected in the lab.' },
      ] },
      { operation: 'updateVisualData', slideId: s2, visualData: { ...deck.slides.find(({ id }) => id === s2).visualData, venn } },
    ] })).deck;
    assert.deepEqual(studio.get(deckId).slides.find(({ id }) => id === s2).visualData.venn, venn);
    const setPreview = await call('render_slide', { deckId, slideId: s2 });
    const setResource = (await client.readResource({ uri: setPreview.uri })).contents[0];
    assert.match(setResource.text, /Shared evidence checks/);
    await batch([
      { operation: 'switchTemplate', slideId: s1, template: { id: 'chart_line' } },
      { operation: 'updateChartStyle', slideId: s1, style: {
        showEndLabels: true, showLegend: false, referenceLine: { label: 'Review threshold', value: 20 },
      } },
    ]);
    const trend = await call('render_slide', { deckId, slideId: s1 });
    const trendResource = (await client.readResource({ uri: trend.uri })).contents[0];
    assert.match(trendResource.text, /Review threshold · 20/);
    assert.match(trendResource.text, /Value · 30/);
    assert.match(trendResource.text, /Beta KPI: 30/u);
    const aggregate = { id: 'kpi-2', label: 'Beta total', mode: 'sum', source: { kind: 'series', name: 'Survey' } };
    await batch([
      { operation: 'updateVisualData', slideId: s1, visualData: { categories: ['Alpha', 'Beta'], series: [{ name: 'Survey', values: [null, 30] }] } },
      { operation: 'linkStatistic', slideId: s1, statId: aggregate.id, label: aggregate.label, mode: aggregate.mode, source: aggregate.source },
      { operation: 'unlinkStatistic', slideId: s1, statId: 'kpi-1' },
    ]);
    assert.deepEqual(deck.slides.find(({ id }) => id === s1).linkedStats, [{ ...aggregate, rowIndex: 0 }]);
    const linked = await call('render_slide', { deckId, slideId: s1 });
    const linkedResource = (await client.readResource({ uri: linked.uri })).contents[0].text;
    assert.match(linkedResource, /Beta total: 30/u);
    assert.doesNotMatch(linkedResource, /Beta KPI:/u);
    const waterfall = [
      { kind: 'opening', label: 'Opening', value: 20 },
      { kind: 'change', label: 'Gain', value: 4 },
      { kind: 'subtotal', label: 'Interim balance' },
      { kind: 'change', label: 'Loss', value: -5 },
      { kind: 'total', label: 'Final balance' },
    ];
    for (const invalid of [
      [{ kind: 'subtotal', label: 'Unfounded' }],
      [waterfall[0], { ...waterfall[2], value: 9 }],
      [waterfall[0], waterfall[4], waterfall[3]],
    ]) {
      const invalidWaterfall = await client.callTool({ name: 'batch_commands', arguments: {
        deckId, expectedRevision: deck.revision, requestId: req(), commands: [
          { operation: 'updateVisualData', slideId: s2, visualData: { waterfall: invalid } },
        ],
      } });
      assert.equal(invalidWaterfall.isError, true);
    }
    deck = (await call('batch_commands', { deckId, expectedRevision: deck.revision, requestId: req(), commands: [
      { operation: 'switchTemplate', slideId: s2, template: { id: 'chart_waterfall' } },
      { operation: 'updateVisualData', slideId: s2, visualData: { ...deck.slides.find(({ id }) => id === s2).visualData, waterfall } },
    ] })).deck;
    assert.deepEqual(studio.get(deckId).slides.find(({ id }) => id === s2).visualData.waterfall, waterfall);
    const bridge = await call('render_slide', { deckId, slideId: s2 });
    const bridgeResource = (await client.readResource({ uri: bridge.uri })).contents[0];
    assert.match(bridgeResource.text, />Interim balance<\/text>/);
    assert.match(bridgeResource.text, />Final balance<\/text>/);
    assert.match(bridgeResource.text, />19<\/text>/);

    // Motion, transition, notes, sources, translation
    const stageId = randomUUID();
    const trackId = randomUUID();
    const track2Id = randomUUID();
    deck = (await call('update_motion', {
      deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1,
      timeline: {
        stages: [{ id: stageId, trigger: 'onEnter' }],
        tracks: [{ id: trackId, targetId: 'title', stageId, property: 'opacity', trigger: 'onEnter', durationMs: 300, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }] }],
      },
    })).deck;
    seenOps.add('updateMotion');
    assert.ok((await call('get_motion', { deckId, slideId: s1 })).motion);

    await batch([
      { operation: 'setTransition', slideId: s1, transition: { type: 'fade', easing: 'ease-in-out', durationMs: 350 } },
      { operation: 'addMotionTrack', slideId: s1, stageTrigger: 'onEnter', track: { id: track2Id, targetId: 'body', stageId, property: 'translateY', trigger: 'onEnter', durationMs: 400, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 40 }, { offset: 1, value: 0 }] } },
      { operation: 'updateKeyframes', slideId: s1, trackId: track2Id, keyframes: [{ offset: 0, value: 24 }, { offset: 1, value: 0 }] },
      { operation: 'removeMotionTrack', slideId: s1, trackId: track2Id },
    ]);

    deck = (await call('update_notes', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, notes: 'Private instructor note' })).deck;
    seenOps.add('updateNotes');
    deck = (await call('upsert_source', { deckId, expectedRevision: deck.revision, requestId: req(), source: { id: 'src-1', title: 'Internal Study', citation: 'SlideForge 2026' } })).deck;
    seenOps.add('upsertSource');
    assert.equal((await call('get_sources', { deckId })).sources.length, 1);

    // Validate & preview
    assert.equal((await call('validate_slide', { deckId, slideId: s1 })).ok, true);
    const validateDeckRes = await client.callTool({ name: 'validate_deck', arguments: { deckId } });
    assert.equal(validateDeckRes.structuredContent.ok, true);
    assert.deepEqual(parseToolText(validateDeckRes), validateDeckRes.structuredContent);
    const preview = await call('preview_commands', { deckId, expectedRevision: deck.revision, requestId: req(), commands: [{ operation: 'updateNotes', slideId: s1, notes: 'Preview only' }] });
    assert.equal(preview.expectedRevision, deck.revision);
    const reportDeck = (await call('create_deck', { title: 'Monthly parity', requestId: req() })).deck;
    const reportSlide = reportDeck.slides[0].id;
    const updateReport = {
      operation: 'updateReportSource',
      source: { id: 'monthly', csv: 'Area,Current,Previous\nNorth,10,20', keyColumn: 'Area', valueColumn: 'Current',
        bindings: [{ kind: 'chart', slideId: reportSlide }],
        claim: { slideId: reportSlide, metric: 'Sales', unit: 'USD', previousPeriod: 'November', currentPeriod: 'December', previousColumn: 'Previous', direction: 'increase' } },
    };
    const reportBatch = { deckId: reportDeck.id, expectedRevision: reportDeck.revision, requestId: req(), commands: [updateReport] };
    const reportPreview = await call('preview_commands', reportBatch);
    assert.equal(reportPreview.reportRefresh.claim.status, 'contradicted');
    assert.deepEqual(reportPreview.reportRefresh.impacts[0].after, [['North', 10]]);
    const refreshed = (await call('batch_commands', reportBatch)).deck;
    seenOps.add('updateReportSource');
    const reviewed = (await call('batch_commands', { ...reportBatch, expectedRevision: refreshed.revision, requestId: req(),
      commands: [{ operation: 'reviewReportClaim', sourceId: 'monthly', decision: { kind: 'correct', title: 'Sales fell' } }] })).deck;
    seenOps.add('reviewReportClaim');
    assert.equal(reviewed.slides[0].title, 'Sales fell');

    // Translation tools
    deck = (await call('request_translation', { deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, locale: 'vi-VN', draftTitle: 'Chỉ số đối chiếu', draftBody: 'Giá trị đo 42' })).deck;
    seenOps.add('requestTranslation');
    const trStatus = await call('get_translation_status', { deckId, slideId: s1 });
    deck = (await call('review_translation', {
      deckId, expectedRevision: deck.revision, requestId: req(), slideId: s1, locale: 'vi-VN',
      translation: { title: 'Chỉ số đối chiếu', body: 'Giá trị đo 42', sourceHash: trStatus.translation.sourceHash, status: 'approved', provenance: 'manual' },
    })).deck;
    seenOps.add('reviewTranslation');

    // Undo / redo / restoreRevision
    const revBeforeUndo = deck.revision;
    await batch([{ operation: 'undo' }]);
    await batch([{ operation: 'redo' }]);
    assert.equal((await call('get_revision_history', { deckId })).history.revision, deck.revision);
    deck = (await call('restore_revision', { deckId, expectedRevision: deck.revision, requestId: req(), targetRevision: revBeforeUndo })).deck;
    seenOps.add('restoreRevision');

    // DuplicateDeck & CopySlidesAcrossDecks
    const dupId = randomUUID();
    const dupDeck = (await call('batch_commands', { deckId, expectedRevision: deck.revision, requestId: req(), commands: [{ operation: 'duplicateDeck', newDeckId: dupId }] })).deck;
    seenOps.add('duplicateDeck');
    assert.equal(dupDeck.id, dupId);
    await batch([{ operation: 'copySlidesAcrossDecks', sourceDeckId: dupId, slideIds: [dupDeck.slides[0].id] }]);

    const receiving = (await call('create_deck', { title: 'Independent destination', requestId: req() })).deck;
    const copy = { operation: 'copySlidesAcrossDecks', sourceDeckId: deckId, sourceRevision: deck.revision, slideIds: [s3] };
    const request = { deckId: receiving.id, expectedRevision: receiving.revision, requestId: req(), commands: [copy] };
    const planned = await call('preview_commands', request);
    assert.equal(planned.slides.length, 2);
    const failed = await client.callTool({
      name: 'batch_commands', arguments: { ...request, commands: [{ ...copy, sourceRevision: deck.revision - 1 }] },
    });
    assert.equal(failed.structuredContent.code, 'conflict');
    const copied = (await call('batch_commands', request)).deck;
    assert.equal(copied.slides[1].id, planned.slides[1].slideId);
    assert.deepEqual(copied.slides[1].shapes, deck.slides.find(({ id }) => id === s3).shapes);
    assert.deepEqual(copied.assets, [asset2]);
    assert.deepEqual((await call('batch_commands', request)).deck, copied);
    const portable = await call('create_backup', { deckId: copied.id, requestId: req() });
    const packageResource = await client.readResource({ uri: portable.artifact.uri });
    const independent = new Studio(':memory:');
    try {
      const restored = await independent.importNative(Buffer.from(packageResource.contents[0].blob, 'base64'));
      assert.deepEqual(restored.assets, [asset2]);
      assert.match(independent.slideSvg(restored.id, restored.slides[1].id), /aria-label="Mẫu ảnh"/u);
    } finally {
      independent.close();
    }

    // Backup, export, importDeck
    const backup = await call('create_backup', { deckId, requestId: req() });
    seenOps.add('createBackup');
    const backupBlob = await client.readResource({ uri: backup.artifact.uri });
    assert.ok(backupBlob.contents[0].blob.length > 0);
    // Import native into a fresh deck? No, commitImport checks deck.id collision — test import_deck with an independent native deck!
    const tempStudio = new Studio(':memory:');
    const extDeck = tempStudio.execute({ operation: 'createDeck', title: 'Imported native', requestId: 'ext-1' });
    const nativeBytes = await tempStudio.encodeNative(extDeck.id);
    tempStudio.close();
    const imported = await call('import_deck', { bytesBase64: Buffer.from(nativeBytes).toString('base64'), format: 'native', requestId: req() });
    seenOps.add('importDeck');
    assert.equal(imported.deck.id, extDeck.id);

    const exported = await call('export_deck', { deckId, expectedRevision: deck.revision, format: 'svg' });
    seenOps.add('exportDeck');
    assert.equal((await call('get_artifact', { artifactId: exported.artifact.id })).artifact.id, exported.artifact.id);

    // Agent generation, job lookup/cancel, repair
    const gen = await call('generate_deck', {
      requestId: req(), title: 'Agent Outline',
      slides: [{ title: 'Finding 1', body: 'Observed', rows: [{ label: 'A', value: 12 }] }],
    });
    seenOps.add('generateDeck');
    assert.equal((await call('get_job', { jobId: gen.jobId })).job.status, 'completed');
    assert.equal((await call('cancel_job', { jobId: gen.jobId, requestId: req() })).job.status, 'completed');
    seenOps.add('cancelJob');

    const repaired = await call('repair_slide', { deckId, expectedRevision: deck.revision, slideId: s1, requestId: req() });
    seenOps.add('repairSlide');
    assert.equal(repaired.status, 'unchanged');

    // Presenter open & control
    const pres = await call('open_presentation', { deckId, expectedRevision: deck.revision, requestId: req() });
    seenOps.add('openPresentation');
    const state = await call('list_session_state', { sessionId: pres.session.sessionId });
    assert.equal(state.state.revision, deck.revision);
    const ctrl = await call('control_presenter', { sessionId: pres.session.sessionId, command: { action: 'next', expectedSeq: state.state.seq }, requestId: req() });
    seenOps.add('controlPresenter');
    assert.equal(ctrl.state.seq, state.state.seq + 1);

    // Every operation in the parity matrix must be exercised.
    const expectedOps = paritySpec.operations.map((o) => o.operation);
    assert.deepEqual([...seenOps].sort(), expectedOps.sort());
  } finally {
    await client.close();
    studio.close();
  }
});

test('scoped host denies unapproved writes and out-of-scope tools', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const host = await connectTrustedHost({
    name: 'SlideForge local host',
    server: { transport: 'stdio', command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database } },
    tools: new Map([['list_decks', 'allowed'], ['create_deck', 'approval-required']]),
  });
  try {
    assert.deepEqual((await host.list()).map(({ name }) => name).sort(), ['create_deck', 'list_decks']);
    await assert.rejects(host.call('render_slide', {}), /outside/);
    await assert.rejects(host.call('create_deck', { title: 'Unapproved', requestId: 'invalid' }), /requires approval/);
    assert.deepEqual((await host.call('list_decks', {})).structuredContent.decks, []);
    assert.equal((await host.call('create_deck', { title: 'Approved', requestId: 'accepted' }, true)).structuredContent.deck.title, 'Approved');
  } finally {
    await host.close();
  }
  const config = join(dirname(database), 'host.json');
  await writeFile(config, JSON.stringify({
    name: 'SlideForge CLI host',
    server: { transport: 'stdio', command: process.execPath, args: ['apps/mcp-server/dist/index.js'], environment: ['SLIDEFORGE_DB'] },
    tools: { list_decks: 'allowed', create_deck: 'approval-required' },
  }));
  const cli = spawnSync(process.execPath, ['apps/mcp-server/dist/host-cli.js', config, 'list_decks'], {
    env: { ...process.env, SLIDEFORGE_DB: database }, encoding: 'utf8', timeout: 12000,
  });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).structuredContent.decks[0].title, 'Approved');
});

test('authenticated Streamable HTTP negotiates and denies foreign origin and missing token', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const token = randomBytes(32).toString('hex');
  const child = spawn(process.execPath, ['apps/mcp-server/dist/index.js', '--http'], {
    env: { ...process.env, SLIDEFORGE_DB: database, SLIDEFORGE_MCP_TOKEN: token, SLIDEFORGE_MCP_PORT: '0',
      SLIDEFORGE_MCP_EXPORT_DIR: join(dirname(database), 'http-must-not-write') },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const client = new Client({ name: 'slideforge-http-test', version: '1.0.0' });
  try {
    const [output] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(([code]) => { throw new Error(`HTTP MCP exited: ${code}`); }),
    ]);
    const endpoint = String(output).trim();
    assert.match(endpoint, /^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
    assert.equal((await fetch(endpoint, { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await fetch(endpoint, { method: 'POST', body: '{}', headers: {
      Authorization: 'Bearer ' + token, Origin: 'https://unrelated.example',
    } })).status, 403);
    await client.connect(new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: { headers: { Authorization: 'Bearer ' + token } },
    }));
    const created = await client.callTool({ name: 'create_deck', arguments: { title: 'HTTP workspace', requestId: 'create-http' } });
    assert.equal(created.structuredContent.deck.title, 'HTTP workspace');
    const list = await client.callTool({ name: 'list_decks', arguments: {} });
    assert.equal(list.structuredContent.decks.length, 1);
    const { deck } = created.structuredContent;
    const exported = await client.callTool({ name: 'export_deck', arguments: { deckId: deck.id, expectedRevision: deck.revision, format: 'svg' } });
    assert.equal(exported.isError, undefined);
    assert.equal(exported.structuredContent.artifact.localPath, undefined);
    assert.ok((await client.readResource({ uri: exported.structuredContent.artifact.uri })).contents[0].blob);
  } finally {
    await client.close();
    if (child.exitCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
  }
});

test('MCP tools return self-correcting recovery hints on conflicts, missing IDs, and schema errors', { timeout: 25000 }, async (t) => {
  const database = await fixture(t);
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  const client = new Client({ name: 'slideforge-error-recovery-test', version: '1.0.0' });
  try {
    await client.connect(transport);
    const created = await client.callTool({
      name: 'create_deck',
      arguments: { title: 'Recovery Deck', locale: 'en-US', requestId: 'err-create-1' },
    });
    assert.equal(created.isError, undefined);
    const deck = created.structuredContent.deck;
    const slideId = deck.slides[0].id;

    // 1. Stale revision conflict returns code='conflict' + actionable recoveryHint mentioning get_deck
    const conflict = await client.callTool({
      name: 'update_slide',
      arguments: {
        deckId: deck.id,
        expectedRevision: 99,
        requestId: 'err-conflict-1',
        slideId,
        title: 'Stale write',
      },
    });
    assert.equal(conflict.isError, true);
    assert.equal(conflict.structuredContent.code, 'conflict');
    assert.match(conflict.structuredContent.recoveryHint, /get_deck/);

    // 2. Missing deck ID returns code='missing' + recoveryHint
    const missing = await client.callTool({
      name: 'get_deck',
      arguments: { deckId: '00000000-0000-4000-8000-000000000000' },
    });
    assert.equal(missing.isError, true);
    assert.equal(missing.structuredContent.code, 'missing');
    assert.match(missing.structuredContent.recoveryHint, /list_decks/);

    // 3. Invalid schema payload returns structured invalid_input or protocol error with field detail
    let schemaRes;
    try {
      schemaRes = await client.callTool({
        name: 'update_slide',
        arguments: {
          deckId: 'not-a-uuid',
          expectedRevision: 1,
          requestId: 'err-schema-1',
          slideId,
          title: 'Bad UUID',
        },
      });
    } catch (err) {
      assert.match(String(err), /invalid|uuid|deckId/i);
    }
    if (schemaRes) {
      assert.equal(schemaRes.isError, true);
      if (schemaRes.structuredContent) {
        assert.equal(schemaRes.structuredContent.code, 'invalid_input');
        assert.ok(Array.isArray(schemaRes.structuredContent.issues) && schemaRes.structuredContent.issues.length > 0);
        assert.ok(schemaRes.structuredContent.recoveryHint);
      } else {
        assert.match(schemaRes.content?.[0]?.text ?? '', /invalid|uuid|deckId/i);
      }
    }
  } finally {
    await client.close();
  }
});
