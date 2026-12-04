import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { test } from 'node:test';

async function start(db) {
  const child = spawn(process.execPath, ['apps/server/dist/index.js'], {
    env: { ...process.env, SLIDEFORGE_DB: db, SLIDEFORGE_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  async function stop() {
    if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return;
    const exited = once(child, 'exit', { signal: AbortSignal.timeout(5000) });
    child.kill();
    await exited;
  }
  try {
    const signal = AbortSignal.timeout(30000);
    const [data] = await Promise.race([
      once(child.stdout, 'data', { signal }),
      once(child, 'exit', { signal }).then(([code]) => { throw new Error(`Server exited: ${code}`); }),
    ]);
    const origin = String(data).trim();
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    const shell = await fetch(origin, { signal });
    const cookie = shell.headers.get('set-cookie')?.split(';')[0];
    await shell.arrayBuffer();
    assert.ok(cookie);
    return {
      request(path, body, requestOrigin = origin) {
        const cookieHeader = { Cookie: cookie };
        const requestSignal = AbortSignal.timeout(15000);
        return fetch(origin + path, body === undefined ? { headers: cookieHeader, signal: requestSignal } : {
          method: 'POST',
          headers: { ...cookieHeader, 'Content-Type': 'application/json', Origin: requestOrigin },
          body: JSON.stringify(body),
          signal: requestSignal,
        });
      },
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}

test('typed edits survive process restart and produce the same audience scene', { timeout: 40000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-'));
  const db = join(folder, 'studio.sqlite');
  let server;
  t.after(async () => {
    try {
      await server?.stop();
    } finally {
      await rm(folder, { recursive: true });
    }
  });
  server = await start(db);
  const create = { operation: 'createDeck', title: 'Field study', requestId: 'create-1' };
  assert.equal((await server.request('/api/commands', create, 'https://unrelated.example')).status, 403);
  const created = await server.request('/api/commands', create);
  assert.equal(created.status, 200);
  const { id, slides } = await created.json();
  const slideId = slides[0].id;
  const edit = {
    operation: 'batch_commands', deckId: id, expectedRevision: 1, requestId: 'edit-1',
    commands: [
      { operation: 'updateText', slideId, title: 'Kết quả <script>', body: 'Đo tại hai địa điểm.' },
      { operation: 'updateDataset', slideId, rows: [{ label: 'Hà Nội', value: 12 }, { label: 'Huế', value: -5 }] },
    ],
  };
  assert.equal((await server.request('/api/commands', { ...edit, extra: true })).status, 400);
  const invalid = { operation: 'updateDataset', slideId, rows: [{ label: 'A', value: '1' }] };
  assert.equal((await server.request('/api/commands', { ...edit, commands: [invalid] })).status, 400);
  const malformedText = { ...edit.commands[0], title: 'Invalid\u0000XML' };
  assert.equal((await server.request('/api/commands', { ...edit, commands: [malformedText] })).status, 400);
  const edited = await server.request('/api/commands', edit);
  assert.equal(edited.status, 200);
  const saved = await edited.json();
  assert.equal(saved.revision, 2);
  assert.equal((await server.request('/api/commands', { ...edit, requestId: 'edit-2' })).status, 409);
  assert.deepEqual(await (await server.request('/api/commands', edit)).json(), saved);
  assert.equal((await server.request('/api/commands', { ...edit, commands: [] })).status, 400);
  assert.equal((await server.request('/api/commands', { ...edit, commands: [edit.commands[0]] })).status, 409);
  const path = `/api/decks/${id}/slides/${slideId}/svg`;
  const before = await (await server.request(path)).text();
  assert.match(before, /Kết quả &lt;script&gt;/);
  assert.match(before, /Hà Nội/);
  assert.match(before, />-5</);
  await server.stop();
  server = await start(db);
  assert.deepEqual(await (await server.request(`/api/decks/${id}`)).json(), saved);
  assert.equal(await (await server.request(path)).text(), before);
});
