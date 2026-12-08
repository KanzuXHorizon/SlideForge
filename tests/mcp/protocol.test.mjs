import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { chromium } from 'playwright';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
    assert.ok((await call('list_capabilities', {})).tools.length === 52);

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
      { operation: 'createTheme', theme: { id: 'custom-1', name: 'Custom Theme', accent: '#155B98', background: '#F8F9FA' } },
      { operation: 'updateTheme', theme: { id: 'custom-1', name: 'Custom Theme 2', accent: '#A83C08', background: '#F8F9FA' } },
    ]);
    const purgeReject = await client.callTool({
      name: 'purge_deck',
      arguments: { deckId, expectedRevision: deck.revision, requestId: req() },
    });
    assert.equal(purgeReject.isError, true);
    deck = (await call('trash_deck', { deckId, expectedRevision: deck.revision, requestId: req() })).deck;
    seenOps.add('trashDeck');
    assert.equal(deck.trashed, true);
    deck = (await call('restore_deck', { deckId, expectedRevision: deck.revision, requestId: req() })).deck;
    seenOps.add('restoreDeck');
    assert.equal(deck.trashed, false);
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
    const svgPath = join(dirname(database), 'asset.svg');
    await writeFile(svgPath, svgAsset);
    const assetFromPath = (await call('import_asset', { filePath: svgPath, requestId: req() })).asset;
    assert.equal(assetFromPath.sha256, asset1.sha256);
    const badTextPath = join(dirname(database), 'bad.txt');
    await writeFile(badTextPath, 'not-an-image');
    for (const [badArgs, expectedCode] of [
      [{ requestId: req() }, 'invalid'],
      [{ bytesBase64: svgAsset.toString('base64'), filePath: svgPath, requestId: req() }, 'invalid'],
      [{ filePath: 'relative.svg', requestId: req() }, 'invalid'],
      [{ filePath: badTextPath, requestId: req() }, 'invalid'],
      [{ filePath: join(dirname(database), 'missing.png'), requestId: req() }, 'missing'],
    ]) {
      const badRes = await client.callTool({ name: 'import_asset', arguments: badArgs });
      assert.equal(badRes.isError, true);
      assert.equal(badRes.structuredContent.code, expectedCode);
    }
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
      { operation: 'autoChoreograph', slideId: s1, style: 'subtle', trigger: 'onEnter', transition: { type: 'fade', easing: 'ease-in-out', durationMs: 350 } },
      { operation: 'setTransition', slideId: s1, transition: { type: 'fade', easing: 'ease-in-out', durationMs: 350 } },
      { operation: 'addMotionTrack', slideId: s1, stageTrigger: 'onEnter', track: { id: track2Id, targetId: 'body', stageId, property: 'translateY', trigger: 'onEnter', durationMs: 400, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 24 }, { offset: 1, value: 0 }] } },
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
    const extDeck2 = tempStudio.execute({ operation: 'createDeck', title: 'Imported native path', requestId: 'ext-2' });
    const nativeBytes2 = await tempStudio.encodeNative(extDeck2.id);
    tempStudio.close();
    const imported = await call('import_deck', { bytesBase64: Buffer.from(nativeBytes).toString('base64'), format: 'native', requestId: req() });
    seenOps.add('importDeck');
    assert.equal(imported.deck.id, extDeck.id);
    const nativePath = join(dirname(database), 'ext.slideforge');
    await writeFile(nativePath, nativeBytes2);
    const importedFromPath = await call('import_deck', { filePath: nativePath, format: 'native', requestId: req() });
    assert.equal(importedFromPath.deck.id, extDeck2.id);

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

    const disposable = (await call('create_deck', { title: 'Disposable Deck', requestId: req() })).deck;
    const trashedDisposable = (await call('trash_deck', { deckId: disposable.id, expectedRevision: disposable.revision, requestId: req() })).deck;
    const purged = await call('purge_deck', { deckId: disposable.id, expectedRevision: trashedDisposable.revision, requestId: req() });
    seenOps.add('purgeDeck');
    assert.equal(purged.purged, true);
    assert.equal(studio.list({ includeTrashed: true }).some((d) => d.id === disposable.id), false);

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
    const blockedOutput = await client.callTool({
      name: 'export_deck',
      arguments: { deckId: deck.id, expectedRevision: deck.revision, format: 'svg', outputPath: join(dirname(database), 'blocked.svg') },
    });
    assert.equal(blockedOutput.isError, true);
    assert.equal(blockedOutput.structuredContent.code, 'invalid');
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

test('MCP compares KPI-led and endpoint-annotated chart drafts without saving either preview', { timeout: 90000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-chart-composition-'));
  const database = join(folder, 'studio.sqlite');
  const client = new Client({ name: 'chart-composition-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  t.after(async () => {
    await client.close();
    await rm(folder, { recursive: true });
  });
  await client.connect(transport);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
    return result;
  };
  const { deck } = (await call('create_deck', {
    title: 'Vận hành dịch vụ', locale: 'vi-VN', requestId: 'chart-kpi-create',
  })).structuredContent;
  const slideId = deck.slides[0].id;
  const command = (operation, fields) => ({ operation, slideId, ...fields });
  const setup = {
    deckId: deck.id, expectedRevision: deck.revision, requestId: 'chart-kpi-data', commands: [
      command('switchTemplate', { template: { id: 'chart_line' } }),
      command('updateSlide', { title: 'Đội hỗ trợ giải quyết yêu cầu nhanh hơn', body: 'So với tháng 1, thời gian trung bình giảm 17 giờ.' }),
      command('updateVisualData', { visualData: {
        categories: ['Tháng 1', 'Tháng 2', 'Tháng 3'], valueUnit: 'giờ', sourceLabel: 'Nguồn: Dữ liệu mô phỏng',
        series: [{ name: 'Thực tế', values: [48, 42, 31] }, { name: 'Đường chuẩn', values: [49, 47, 48] }],
      } }),
      command('linkStatistic', { statId: 'actual', label: 'Thời gian xử lý trung bình tháng 3',
        mode: 'value', source: { kind: 'series', name: 'Thực tế', category: 'Tháng 3' } }),
    ],
  };
  const { deck: edited } = (await call('batch_commands', setup)).structuredContent;
  const options = ['chart-kpi-lead', 'chart-kpi-endpoint'];
  const results = [];
  for (const layout of options) {
    const write = { deckId: deck.id, expectedRevision: edited.revision, requestId: layout,
      commands: [command('setSlideLayout', { layout })] };
    const preview = await call('preview_commands', { ...write, renderSlideId: slideId, previewFormat: 'png' });
    const { artifact, slides } = preview.structuredContent;
    assert.equal(artifact.mimeType, 'image/png');
    assert.equal(preview.content.some((item) => item.type === 'image' && item.mimeType === 'image/png'), true);
    const svgPreview = await call('preview_commands', { ...write, renderSlideId: slideId });
    const [resource] = (await client.readResource({ uri: svgPreview.structuredContent.artifact.uri })).contents;
    const svg = Buffer.from(resource.blob, 'base64').toString('utf8');
    assert.match(svg, /31 giờ/);
    assert.match(svg, /Thời gian xử lý trung bình/);
    assert.match(svg, /stroke-dasharray="10 7"/);
    assert.equal(slides[0].quality.ok, true, JSON.stringify(slides[0].quality.diagnostics));
    assert.ok(slides[0].critique.recommendedVariants.includes(layout));
    assert.match(svg, /Nguồn: Dữ liệu mô phỏng/);
    assert.doesNotMatch(svg, /Thời gian xử[^<]*…/);
    results.push({ layout, hash: slides[0].renderSha256, write });
  }
  assert.notEqual(results[0].hash, results[1].hash);
  const unchanged = JSON.parse((await client.readResource({ uri: `slideforge://decks/${deck.id}` })).contents[0].text);
  assert.equal(unchanged.revision, edited.revision);
  const fallback = (await call('preview_commands', {
    ...results[1].write, requestId: 'chart-kpi-unlinked', renderSlideId: slideId,
    commands: [...results[1].write.commands, command('unlinkStatistic', { statId: 'actual' })],
  })).structuredContent;
  assert.ok(fallback.slides[0].critique.issues.some(({ code }) => code === 'CHART_KPI_LAYOUT_INACTIVE'));
  const { deck: saved } = (await call('batch_commands', results[0].write)).structuredContent;
  assert.equal(saved.slides[0].layout, 'chart-kpi-lead');
  const checked = await call('validate_slide', { deckId: deck.id, slideId, revision: saved.revision });
  assert.equal(checked.structuredContent.ok, true, JSON.stringify(checked.structuredContent.diagnostics));

  const { artifact } = (await call('export_deck', {
    deckId: deck.id, expectedRevision: saved.revision, format: 'pptx',
  })).structuredContent;
  assert.ok(artifact.fidelity.diagnostics.includes('PPTX_TREND_CHART_AS_SHAPES'));
  const [file] = (await client.readResource({ uri: artifact.uri })).contents;
  const zip = await JSZip.loadAsync(Buffer.from(file.blob, 'base64'));
  const xml = await zip.file('ppt/slides/slide1.xml').async('string');
  assert.match(xml, /<a:bodyPr\b[^>]*\bwrap="none"/);
  assert.match(xml, />31 giờ<\/a:t>/);
  assert.match(xml, /Nguồn: Dữ liệu mô phỏng/);

  const detailId = '00000000-0000-4000-8000-000000000197';
  const { deck: narrative } = (await call('batch_commands', {
    deckId: deck.id, expectedRevision: saved.revision, requestId: 'chart-kpi-story', commands: [
      command('duplicateSlide', { newSlideId: detailId }),
      command('switchTemplate', { template: { id: 'action-number' } }),
      command('updateSlide', { layout: 'default', title: 'Nhanh hơn 17 giờ so với tháng 1',
        body: 'Thời gian xử lý yêu cầu của nhóm hỗ trợ · Dữ liệu mô phỏng' }),
      { operation: 'updateSlide', slideId: detailId, layout: 'chart-kpi-endpoint',
        title: 'Mức giảm duy trì qua ba tháng', body: 'Nhóm thực tế giảm liên tục, trong khi đường chuẩn gần như đi ngang.' },
      { operation: 'setTransition', slideId: detailId, transition: {
        type: 'morph', durationMs: 600, easing: 'linear', sharedKeys: ['linked-stat:actual:value'],
      } },
    ],
  })).structuredContent;
  for (const id of [slideId, detailId]) {
    const check = await call('validate_slide', { deckId: deck.id, slideId: id, revision: narrative.revision });
    assert.equal(check.structuredContent.ok, true, JSON.stringify(check.structuredContent.diagnostics));
    assert.equal(check.structuredContent.critique.metrics.contrastFailures, 0);
  }
  const readExport = async (format) => {
    const { artifact } = (await call('export_deck', { deckId: deck.id, expectedRevision: narrative.revision, format })).structuredContent;
    const [file] = (await client.readResource({ uri: artifact.uri })).contents;
    return { bytes: Buffer.from(file.blob, 'base64'), fidelity: artifact.fidelity };
  };
  const html = await readExport('html');
  assert.ok(html.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));
  const storyPptx = await readExport('pptx');
  const pptxZip = await JSZip.loadAsync(storyPptx.bytes);
  for (const index of [1, 2]) {
    const part = await pptxZip.file(`ppt/slides/slide${index}.xml`).async('string');
    assert.match(part, /name="!!linked-stat:actual:value"/);
  }

  const root = 'artifacts/cinematic-review';
  await mkdir(root, { recursive: true });
  await writeFile(join(root, 'kpi-story.html'), html.bytes);
  await writeFile(join(root, 'kpi-story.pptx'), storyPptx.bytes);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 784 } });
    await page.setContent(html.bytes.toString('utf8'));
    await page.locator('#slide').evaluate((image) => image.decode());
    await page.screenshot({ path: join(root, 'kpi-story-start.png') });
    const middle = await page.evaluate(() => {
      globalThis.document.querySelector('#next').click();
      for (const animation of globalThis.document.getAnimations()) {
        animation.pause();
        animation.currentTime = 300;
      }
      const mark = globalThis.document.querySelector('#shared-transition [data-sf-shared]');
      return { text: mark?.textContent, bounds: mark?.getBoundingClientRect().toJSON(),
        transform: mark && globalThis.getComputedStyle(mark).transform };
    });
    assert.equal(middle.text, '31 giờ');
    assert.ok(middle.bounds.left > 300);
    assert.notEqual(middle.transform, 'none');
    await page.screenshot({ path: join(root, 'kpi-story-mid.png') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('#shared-transition').evaluate((node) => node.getAnimations({ subtree: true }).length), 0);
    await page.locator('#slide').evaluate((image) => image.decode());
    await page.screenshot({ path: join(root, 'kpi-story-reduced.png') });
  } finally {
    await browser.close();
  }

  const altered = structuredClone(narrative.slides.find(({ id }) => id === detailId).visualData);
  altered.series[0].values[2] = 32;
  const { deck: changed } = (await call('batch_commands', {
    deckId: deck.id, expectedRevision: narrative.revision, requestId: 'chart-kpi-story-change', commands: [
      { operation: 'updateVisualData', slideId: detailId, visualData: altered },
    ],
  })).structuredContent;
  const changedHtml = (await call('export_deck', {
    deckId: deck.id, expectedRevision: changed.revision, format: 'html',
  })).structuredContent.artifact;
  assert.ok(changedHtml.fidelity.diagnostics.includes('HTML_MORPH_CROSSFADE_FALLBACK'));
  assert.ok(!changedHtml.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));
});

test('MCP update_motion autoChoreograph builds multi-layer cinema timeline in one call', { timeout: 25000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-mcp-cinema-'));
  const database = join(folder, 'studio.sqlite');
  const client = new Client({ name: 'cinema-motion-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'], env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  });
  t.after(async () => {
    await client.close();
    await rm(folder, { recursive: true, maxRetries: 3, retryDelay: 100 });
  });
  await client.connect(transport);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
    return result;
  };
  const created = (await call('create_deck', { title: 'MCP Cinema Test', requestId: 'mc-1' })).structuredContent;
  const deckId = created.deck.id;
  const slideId = created.deck.slides[0].id;
  const tmpl = (await call('switch_template', {
    deckId, expectedRevision: created.deck.revision, requestId: 'mc-2', slideId, template: { id: 'hub_and_spoke' },
  })).structuredContent.deck;
  const diag = (await call('update_diagram', {
    deckId, expectedRevision: tmpl.revision, requestId: 'mc-3', slideId,
    diagram: {
      nodes: [
        { id: 'hub', label: 'Core', icon: 'cpu', role: 'hub' },
        { id: 'a', label: 'Node A', icon: 'sun', role: 'spoke' },
        { id: 'b', label: 'Node B', icon: 'zap', role: 'spoke' },
      ],
      edges: [{ from: 'hub', to: 'a', label: 'Sync' }, { from: 'hub', to: 'b', label: 'Feed' }],
    },
  })).structuredContent.deck;
  const motioned = (await call('update_motion', {
    deckId, expectedRevision: diag.revision, requestId: 'mc-4', slideId, autoChoreograph: 'cinema',
  })).structuredContent.deck;
  const tracks = motioned.slides[0].motion.tracks;
  assert.ok(tracks.some((tr) => tr.targetId.startsWith('diagram:packet:') && tr.pathPoints?.length >= 2));
  assert.ok(tracks.some((tr) => tr.targetId.startsWith('diagram:edge:') && tr.property === 'strokeProgress'));
});

test('MCP photo cover reframes the same asset into an editorial split', { timeout: 30000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-photo-story-'));
  const database = join(folder, 'studio.sqlite');
  const client = new Client({ name: 'photo-story-test', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(folder, { recursive: true, maxRetries: 3, retryDelay: 100 });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  }));
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
    return result.structuredContent;
  };

  const { deck } = await call('create_deck', { title: 'Đọc bờ biển từ quỹ đạo', locale: 'vi-VN', requestId: 'photo-new' });
  const first = deck.slides[0].id;
  const next = '00000000-0000-4000-8000-000000000208';
  const image = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#173852"/><circle cx="320" cy="200" r="116" fill="#cf9f64"/></svg>';
  const { asset } = await call('import_asset', { bytesBase64: Buffer.from(image).toString('base64'), requestId: 'photo-import' });
  const { deck: story } = await call('batch_commands', { deckId: deck.id, expectedRevision: deck.revision, requestId: 'photo-story', commands: [
    { operation: 'switchTemplate', slideId: first, template: { id: 'image' } },
    { operation: 'updateSlide', slideId: first, layout: 'photo-full-bleed', title: 'Đọc bờ biển từ quỹ đạo', body: '' },
    { operation: 'updateVisualData', slideId: first, visualData: {
      mediaMeta: { assetSha256: asset.sha256, alt: 'Hình tròn mô phỏng nhìn từ quỹ đạo', overlay: 'gradient-left' },
    } },
    { operation: 'duplicateSlide', slideId: first, newSlideId: next },
    { operation: 'updateSlide', slideId: next, layout: 'photo-split-right', title: 'Đất liền và màu nước', body: 'Đối chiếu hai vùng màu trong cùng một ảnh.' },
    { operation: 'updateVisualData', slideId: next, visualData: {
      mediaMeta: { assetSha256: asset.sha256, alt: 'Ảnh mô phỏng từ quỹ đạo', caption: 'Ảnh minh họa tổng hợp' },
    } },
    { operation: 'setTransition', slideId: next, transition: {
      type: 'morph', easing: 'linear', durationMs: 600, sharedKeys: ['artwork:photo'],
    } },
  ] });
  const { artifact } = await call('export_deck', { deckId: deck.id, expectedRevision: story.revision, format: 'html' });
  assert.ok(artifact.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));
  const [file] = (await client.readResource({ uri: artifact.uri })).contents;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 604 } });
    await page.setContent(Buffer.from(file.blob, 'base64').toString('utf8'));
    const frame = await page.evaluate(() => {
      globalThis.document.querySelector('#next').click();
      for (const animation of globalThis.document.getAnimations()) {
        animation.pause();
        animation.currentTime = 300;
      }
      const overlay = globalThis.document.querySelector('#shared-transition svg');
      const layer = overlay.querySelector('[data-sf-shared="artwork:photo"]');
      const photo = layer.querySelector('image');
      const style = globalThis.getComputedStyle(photo);
      return {
        crop: photo.getAttribute('preserveAspectRatio'),
        view: [style.x, style.y, style.width, style.height].map(Number.parseFloat),
        behindCopy: Boolean(layer.compareDocumentPosition(overlay.querySelector('.sf-outgoing'))
          & globalThis.Node.DOCUMENT_POSITION_FOLLOWING),
      };
    });
    assert.equal(frame.crop, 'xMidYMid slice');
    assert.ok(frame.behindCopy);
    assert.deepEqual(frame.view, [40, 60, 1400, 924]);
  } finally {
    await browser.close();
  }
  const office = await call('export_deck', { deckId: deck.id, expectedRevision: story.revision, format: 'pptx' });
  assert.ok(office.artifact.fidelity.diagnostics.includes('PPTX_NATIVE_MORPH'));
  const [pptx] = (await client.readResource({ uri: office.artifact.uri })).contents;
  const zip = await JSZip.loadAsync(Buffer.from(pptx.blob, 'base64'));
  const incoming = await zip.file('ppt/slides/slide2.xml').async('string');
  assert.match(incoming, /<p159:morph/);
  assert.match(incoming, /name="!!artwork:photo"/);
  const outgoing = await zip.file('ppt/slides/slide1.xml').async('string');
  assert.match(outgoing, /name="!!artwork:photo"/);
  assert.match(outgoing, /<a:srcRect l="0" r="0" t="5000" b="5000"/);
  assert.match(incoming, /<a:srcRect l="14193" r="14193" t="0" b="0"/);

  const { deck: masked } = await call('batch_commands', {
    deckId: deck.id, expectedRevision: story.revision, requestId: 'photo-mask', commands: [
      { operation: 'updateVisualData', slideId: next, visualData: {
        mediaMeta: { assetSha256: asset.sha256, mask: 'circle' },
      } },
    ],
  });
  const changed = await call('export_deck', { deckId: deck.id, expectedRevision: masked.revision, format: 'html' });
  assert.ok(changed.artifact.fidelity.diagnostics.includes('HTML_MORPH_CROSSFADE_FALLBACK'));
  assert.ok(!changed.artifact.fidelity.diagnostics.includes('HTML_SHARED_ELEMENT_TRANSITIONS'));
});

test('MCP highlights a decision route with one click while other branches stay readable', { timeout: 30000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-diagram-route-'));
  const client = new Client({ name: 'decision-route-test', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(folder, { recursive: true, maxRetries: 3, retryDelay: 100 });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: join(folder, 'studio.sqlite') }, stderr: 'ignore',
  }));
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
    return result.structuredContent;
  };
  const { deck } = await call('create_deck', { title: 'Kiểm tra chất lượng', locale: 'vi-VN', requestId: 'route-create' });
  const slideId = deck.slides[0].id;
  const graph = {
    nodes: [
      { id: 'review', label: 'Kiểm tra hồ sơ', role: 'start' },
      { id: 'gate', label: 'Đủ chữ ký?', role: 'decision' },
      { id: 'publish', label: 'Chuyển đi', role: 'end' },
      { id: 'followup', label: 'Bổ sung', role: 'end' },
    ],
    edges: [
      { from: 'review', to: 'gate' },
      { id: 'ready', from: 'gate', to: 'publish', label: 'Đã ký', emphasis: 'primary' },
      { id: 'pending', from: 'gate', to: 'followup', label: 'Thiếu ký' },
    ],
  };
  const { deck: authored } = await call('batch_commands', {
    deckId: deck.id, expectedRevision: deck.revision, requestId: 'route-author', commands: [
      { operation: 'switchTemplate', slideId, template: { id: 'flow_chart' } },
      { operation: 'updateSlide', slideId, title: 'Đủ chữ ký mới chuyển hồ sơ', body: 'Nếu thiếu chữ ký, trả hồ sơ để bổ sung.' },
      { operation: 'updateDiagram', slideId, diagram: graph },
    ],
  });
  const { deck: animated } = await call('update_motion', {
    deckId: deck.id, slideId, expectedRevision: authored.revision, requestId: 'route-motion',
    autoChoreograph: 'cinema', trigger: 'onClick',
  });
  assert.deepEqual(animated.slides[0].motion.tracks.map(({ targetId }) => targetId), ['diagram:route:ready']);
  const { artifact: native } = await call('export_deck', {
    deckId: deck.id, expectedRevision: animated.revision, format: 'pptx',
  });
  const track = native.fidelity.tracks.find(({ targetId }) => targetId === 'diagram:route:ready');
  assert.equal(track.status, 'native');
  const [nativeResource] = (await client.readResource({ uri: native.uri })).contents;
  const root = 'artifacts/cinematic-review';
  await mkdir(root, { recursive: true });
  await writeFile(join(root, 'decision-route-vi.pptx'), Buffer.from(nativeResource.blob, 'base64'));
  const checked = await call('validate_slide', { deckId: deck.id, slideId, revision: animated.revision });
  assert.equal(checked.ok, true, JSON.stringify(checked.diagnostics));
  const exported = await call('export_deck', { deckId: deck.id, expectedRevision: animated.revision, format: 'html' });
  const [resource] = (await client.readResource({ uri: exported.artifact.uri })).contents;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 784 } });
    const bytes = Buffer.from(resource.blob, 'base64');
    await writeFile(join(root, 'decision-route-vi.html'), bytes);
    await page.setContent(bytes.toString('utf8'));
    await page.evaluate(() => globalThis.document.fonts.ready.then(() => undefined));
    const before = await page.evaluate(() => {
      const svg = globalThis.document.querySelector('#waapi-stage svg');
      const chosen = svg.querySelector('[data-sf-target="diagram:route:ready"]');
      const { height, top } = svg.getBoundingClientRect();
      const strokes = [...svg.querySelectorAll('line')];
      return { opacity: globalThis.getComputedStyle(chosen).opacity, labels: svg.textContent, height, top,
        front: strokes.at(-1).parentElement.getAttribute('data-sf-target') };
    });
    assert.equal(before.opacity, '0');
    assert.equal(before.height, 720);
    assert.equal(before.top, 0);
    assert.equal(before.front, 'diagram:route:ready');
    assert.match(before.labels, /Thiếu ký/);
    await page.screenshot({ path: join(root, 'decision-route-vi-before.png') });
    const during = await page.evaluate(() => {
      globalThis.document.querySelector('#next').click();
      globalThis.document.getAnimations().forEach((animation) => {
        animation.pause();
        animation.currentTime = 190;
      });
      const selected = globalThis.document.querySelector('[data-sf-target="diagram:route:ready"]');
      return Number(globalThis.getComputedStyle(selected).opacity);
    });
    assert.ok(during > 0 && during < 1);
    await page.screenshot({ path: join(root, 'decision-route-vi-mid.png') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { globalThis.document.querySelector('#prev').click(); globalThis.document.querySelector('#next').click(); });
    assert.equal(await page.locator('[data-sf-target="diagram:route:ready"]').first().evaluate((el) => globalThis.getComputedStyle(el).opacity), '1');
    assert.equal(await page.evaluate(() => globalThis.document.getAnimations().length), 0);
    await page.screenshot({ path: join(root, 'decision-route-vi.png') });
  } finally {
    await browser.close();
  }
});

test('MCP batch_commands autoChoreograph across multiple slides, safe outputPath delivery, and >=32 artifact cache retention', { timeout: 35000 }, async (t) => {
  const database = await fixture(t);
  const outDir = join(dirname(database), 'direct-exports');
  const client = new Client({ name: 'slideforge-batch-output-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  }));
  try {
    const call = async (name, args) => {
      const result = await client.callTool({ name, arguments: args });
      assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
      return result.structuredContent;
    };
    const { deck: created } = await call('create_deck', { title: 'Batch Motion & Export', requestId: 'bme-create' });
    const s1 = created.slides[0].id;
    const s2 = randomUUID();
    const s3 = randomUUID();
    const shapeId = randomUUID();
    const imgBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=', 'base64');
    const { asset } = await call('import_asset', { bytesBase64: imgBytes.toString('base64'), requestId: 'bme-asset' });

    const { deck: choreographed } = await call('batch_commands', {
      deckId: created.id,
      expectedRevision: created.revision,
      requestId: 'bme-batch',
      commands: [
        { operation: 'updateSlide', slideId: s1, title: 'Opening Slide', body: 'Deck framing.' },
        { operation: 'addSlide', slideId: s2, afterId: s1, template: { id: 'authoring' } },
        { operation: 'updateSlide', slideId: s2, title: 'Freeform Board', body: 'Custom element board.' },
        { operation: 'insertElement', slideId: s2, element: { id: shapeId, shape: 'image', assetSha256: asset.sha256, fill: '#FFFFFF', geometry: { x: 120, y: 300, width: 320, height: 240 }, alt: 'Board item' } },
        { operation: 'addSlide', slideId: s3, afterId: s2, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s3, layout: 'compare-neutral' },
        { operation: 'updateSlide', slideId: s3, title: 'Compare Options', body: 'Two options.' },
        {
          operation: 'updateSmartItems',
          slideId: s3,
          items: [
            { id: randomUUID(), badge: 'A', title: 'Alpha', body: 'Line 1\nLine 2' },
            { id: randomUUID(), badge: 'B', title: 'Beta', body: 'Single line' },
          ],
        },
        { operation: 'autoChoreograph', slideId: s1, style: 'subtle', trigger: 'onEnter' },
        { operation: 'autoChoreograph', slideId: s2, preset: 'cinema', trigger: 'onEnter', transition: { type: 'fade', durationMs: 400, easing: 'ease-in-out' } },
        { operation: 'autoChoreograph', slideId: s3, style: 'cinema', trigger: 'onClick', transition: { type: 'push', direction: 'left', durationMs: 450, easing: 'ease-out' } },
      ],
    });
    assert.equal(choreographed.revision, 2);
    assert.ok(choreographed.slides[1].motion.tracks.some((tr) => tr.targetId === `shape:${shapeId}`));
    assert.equal(choreographed.slides[1].transition.type, 'fade');
    assert.equal(choreographed.slides[2].transition.type, 'push');

    // Direct outputPath delivery for export_deck and create_backup
    const pptxOut = join(outDir, 'deck.pptx');
    const pptxRes = await call('export_deck', {
      deckId: choreographed.id, expectedRevision: choreographed.revision, format: 'pptx', outputPath: pptxOut,
    });
    assert.equal(pptxRes.artifact.localPath, pptxOut);
    assert.equal(readFileSync(pptxOut).subarray(0, 2).toString(), 'PK');

    const backupOut = join(outDir, 'deck.slideforge');
    const backupRes = await call('create_backup', {
      deckId: choreographed.id, revision: choreographed.revision, outputPath: backupOut, requestId: 'bme-backup',
    });
    assert.equal(backupRes.artifact.localPath, backupOut);
    assert.equal(readFileSync(backupOut).subarray(0, 2).toString(), 'PK');

    // Invalid outputPath checks
    for (const badPath of [
      'relative.pptx',
      '\\\\server\\share\\deck.pptx',
      `${outDir}/../escape.pptx`,
      join(outDir, 'wrong.pdf'),
      join(outDir, 'null\0byte.pptx'),
    ]) {
      const bad = await client.callTool({
        name: 'export_deck',
        arguments: { deckId: choreographed.id, expectedRevision: choreographed.revision, format: 'pptx', outputPath: badPath },
      });
      assert.equal(bad.isError, true, `Expected error for bad outputPath: ${badPath}`);
      assert.equal(bad.structuredContent.code, 'invalid');
    }

    // Parallel/sequential export cache retention (>8 artifacts, testing 20 SVG exports)
    const exportedArtifacts = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        call('export_deck', {
          deckId: choreographed.id,
          expectedRevision: choreographed.revision,
          format: 'svg',
          slideIds: [i % 2 === 0 ? s1 : s2],
        }),
      ),
    );
    const earliest = await client.readResource({ uri: exportedArtifacts[0].artifact.uri });
    assert.match(Buffer.from(earliest.contents[0].blob, 'base64').toString('utf8'), /<svg/);
  } finally {
    await client.close();
  }
});

test('MCP editing supports importAsCopy, shape text/rotation edits, animated item updates, and cross-restart assets', { timeout: 30000 }, async (t) => {
  const database = await fixture(t);
  const client1 = new Client({ name: 'slideforge-edit-regression-1', version: '1.0.0' });
  await client1.connect(new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  }));
  const call1 = async (name, args) => {
    const result = await client1.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined, JSON.stringify(result.structuredContent));
    return result.structuredContent;
  };

  let deck1;
  let deck2;
  let img1Sha;
  let img2ShapeId;
  let backupPath;
  try {
    const png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=', 'base64');
    const png2 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR42mNk+M9QzwAEAAH/Af4f0i9qAAAAAElFTkSuQmCC', 'base64');
    const { asset: asset1 } = await call1('import_asset', { bytesBase64: png1.toString('base64'), requestId: 'reg-a1' });
    const { asset: asset2 } = await call1('import_asset', { bytesBase64: png2.toString('base64'), requestId: 'reg-a2' });
    img1Sha = asset1.sha256;

    const created1 = await call1('create_deck', { title: 'Source Deck', requestId: 'reg-d1' });
    const d1s1 = created1.deck.slides[0].id;
    const d1Shape = randomUUID();
    deck1 = (await call1('batch_commands', {
      deckId: created1.deck.id,
      expectedRevision: created1.deck.revision,
      requestId: 'reg-d1-img',
      commands: [
        { operation: 'switchTemplate', slideId: d1s1, template: { id: 'authoring' } },
        { operation: 'updateSlide', slideId: d1s1, title: 'Asset Donor', body: 'Stores asset 1.' },
        { operation: 'insertElement', slideId: d1s1, element: { id: d1Shape, shape: 'image', assetSha256: img1Sha, fill: '#FFFFFF', geometry: { x: 120, y: 260, width: 320, height: 240 }, alt: 'Asset 1' } },
      ],
    })).deck;

    backupPath = join(dirname(database), 'source.slideforge');
    await call1('create_backup', { deckId: deck1.id, revision: deck1.revision, outputPath: backupPath, requestId: 'reg-backup' });

    // 1. Re-importing same native deck without importAsCopy gives actionable conflict, importAsCopy succeeds
    const conflict = await client1.callTool({
      name: 'import_deck',
      arguments: { filePath: backupPath, format: 'native', requestId: 'reg-import-conflict' },
    });
    assert.equal(conflict.isError, true);
    assert.equal(conflict.structuredContent.code, 'conflict');
    assert.match(conflict.structuredContent.message, new RegExp(deck1.id));
    assert.match(conflict.structuredContent.message, /importAsCopy/);

    const copied = await call1('import_deck', {
      filePath: backupPath,
      format: 'native',
      importAsCopy: true,
      title: 'Editable Copy',
      requestId: 'reg-import-copy',
    });
    assert.notEqual(copied.deck.id, deck1.id);
    assert.equal(copied.deck.revision, 1);
    assert.equal(copied.deck.title, 'Editable Copy');

    // 2. Shape text & rotationDeg edits + animated smart-items pruning
    const created2 = await call1('create_deck', { title: 'Target Edit Deck', requestId: 'reg-d2' });
    const d2s1 = created2.deck.slides[0].id;
    const d2s2 = randomUUID();
    const textShapeId = randomUUID();
    img2ShapeId = randomUUID();
    const itemA = randomUUID();
    const itemB = randomUUID();
    const itemC = randomUUID();

    const setup2 = (await call1('batch_commands', {
      deckId: created2.deck.id,
      expectedRevision: created2.deck.revision,
      requestId: 'reg-d2-setup',
      commands: [
        { operation: 'switchTemplate', slideId: d2s1, template: { id: 'authoring' } },
        { operation: 'updateSlide', slideId: d2s1, title: 'Editable Shapes', body: 'Shape text and rotation.' },
        { operation: 'insertElement', slideId: d2s1, element: { id: textShapeId, shape: 'text', fill: '#1F2937', geometry: { x: 140, y: 280, width: 400, height: 80 }, text: 'Original label' } },
        { operation: 'insertElement', slideId: d2s1, element: { id: img2ShapeId, shape: 'image', assetSha256: asset2.sha256, fill: '#FFFFFF', geometry: { x: 600, y: 280, width: 320, height: 240 }, alt: 'Asset 2' } },
        { operation: 'addSlide', slideId: d2s2, afterId: d2s1, template: { id: 'cards' } },
        { operation: 'updateSlide', slideId: d2s2, title: 'Animated Cards', body: 'Three initial cards.' },
        {
          operation: 'updateSmartItems',
          slideId: d2s2,
          items: [
            { id: itemA, title: 'Card A', body: 'First' },
            { id: itemB, title: 'Card B', body: 'Second' },
            { id: itemC, title: 'Card C', body: 'Third' },
          ],
        },
        { operation: 'autoChoreograph', slideId: d2s2, style: 'cinema', trigger: 'onEnter' },
      ],
    })).deck;

    const edited2 = (await call1('batch_commands', {
      deckId: setup2.id,
      expectedRevision: setup2.revision,
      requestId: 'reg-d2-edit',
      commands: [
        { operation: 'updateStyle', slideId: d2s1, elementId: textShapeId, text: 'Updated label' },
        { operation: 'updateTransform', slideId: d2s1, elementId: textShapeId, geometry: { x: 160, y: 300, width: 420, height: 84 }, rotationDeg: 15 },
        { operation: 'updateSmartItems', slideId: d2s2, items: [{ id: itemA, title: 'Card A', body: 'Kept' }, { id: itemC, title: 'Card C', body: 'Kept' }] },
      ],
    })).deck;
    const editedTextShape = edited2.slides[0].shapes.find((s) => s.id === textShapeId);
    assert.equal(editedTextShape.text, 'Updated label');
    assert.equal(editedTextShape.fill, '#1F2937');
    assert.equal(editedTextShape.rotationDeg, 15);
    assert.ok(!edited2.slides[1].motion.tracks.some((tr) => tr.targetId === `item:${itemB}`));

    const imgTextErr = await client1.callTool({
      name: 'batch_commands',
      arguments: {
        deckId: edited2.id,
        expectedRevision: edited2.revision,
        requestId: 'reg-img-text-err',
        commands: [{ operation: 'updateStyle', slideId: d2s1, elementId: img2ShapeId, text: 'Forbidden' }],
      },
    });
    assert.equal(imgTextErr.isError, true);
    assert.equal(imgTextErr.structuredContent.code, 'invalid');

    const validation = await call1('validate_deck', { deckId: edited2.id });
    assert.equal(validation.ok, true);
    deck2 = edited2;
  } finally {
    await client1.close();
  }

  // 3. Simulated restart: new MCP server process resolves asset1 from SQLite workspace for replaceAsset
  const client2 = new Client({ name: 'slideforge-edit-regression-2', version: '1.0.0' });
  await client2.connect(new StdioClientTransport({
    command: process.execPath, args: ['apps/mcp-server/dist/index.js'],
    env: { SLIDEFORGE_DB: database }, stderr: 'ignore',
  }));
  try {
    const replaced = await client2.callTool({
      name: 'batch_commands',
      arguments: {
        deckId: deck2.id,
        expectedRevision: deck2.revision,
        requestId: 'reg-restart-replace',
        commands: [{ operation: 'replaceAsset', slideId: deck2.slides[0].id, elementId: img2ShapeId, assetSha256: img1Sha }],
      },
    });
    assert.equal(replaced.isError, undefined, JSON.stringify(replaced.structuredContent));
    const svgRes = await client2.callTool({
      name: 'export_deck',
      arguments: { deckId: deck2.id, expectedRevision: replaced.structuredContent.deck.revision, format: 'svg', slideIds: [deck2.slides[0].id] },
    });
    assert.equal(svgRes.isError, undefined, JSON.stringify(svgRes.structuredContent));
    const svgBlob = await client2.readResource({ uri: svgRes.structuredContent.artifact.uri });
    assert.match(Buffer.from(svgBlob.contents[0].blob, 'base64').toString('utf8'), /<svg/);
  } finally {
    await client2.close();
  }
});
