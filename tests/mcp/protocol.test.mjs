import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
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
    const call = (name, args = {}) => client.callTool({ name, arguments: args });
    const create = await call('create_deck', { title: 'Protocol presentation', requestId: 'create' });
    assert.equal(create.isError, undefined);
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
    const malformed = await call('batch_commands', {
      ...edit, expectedRevision: 2, requestId: 'malformed',
      commands: [{ operation: 'updateText', slideId, title: 'Wrong payload', body: '', unexpected: true }],
    });
    assert.equal(malformed.isError, true);
    assert.equal(studio.get(initial.id).revision, 2);

    const { structuredContent } = await call('render_slide', { deckId: initial.id, slideId });
    assert.ok(structuredContent.uri.endsWith('/revisions/2/frames/static'));
    assert.equal((await client.listResourceTemplates()).resourceTemplates.length, 2);
    const resource = await client.readResource({ uri: structuredContent.uri });
    assert.equal(resource.contents[0].mimeType, 'image/svg+xml');
    assert.match(resource.contents[0].text, /Hồ sơ nghiên cứu/);
    assert.match(resource.contents[0].text, />-3</);
    const exported = await call('export_deck', { deckId: initial.id, expectedRevision: 2, format: 'svg' });
    assert.equal(exported.isError, undefined);
    const output = await client.readResource({ uri: exported.structuredContent.artifact.uri });
    assert.match(Buffer.from(output.contents[0].blob, 'base64').toString('utf8'), /Hồ sơ nghiên cứu/);
    const prompts = await client.listPrompts();
    assert.ok(prompts.prompts.some(({ name }) => name === 'review-slide'));
    assert.match((await client.getPrompt({ name: 'review-slide', arguments: { deckId: initial.id, slideId } })).messages[0].content.text, /legibility/);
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
    env: { ...process.env, SLIDEFORGE_DB: database, SLIDEFORGE_MCP_TOKEN: token, SLIDEFORGE_MCP_PORT: '0' },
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
  } finally {
    await client.close();
    if (child.exitCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
  }
});
