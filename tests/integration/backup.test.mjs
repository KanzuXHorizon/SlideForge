import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Studio } from '../../packages/service/dist/index.js';

test('CLI snapshots a running WAL database and recovers it without overwriting files', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'slideforge-backup-'));
  const original = join(dir, 'studio.sqlite');
  const backup = join(dir, 'backup.sqlite');
  const recovered = join(dir, 'recovered.sqlite');
  const corrupt = join(dir, 'corrupt.sqlite');
  const studio = new Studio(original);
  t.after(async () => {
    studio.close();
    await rm(dir, { recursive: true });
  });
  const initial = studio.execute({ operation: 'createDeck', requestId: 'make-deck', title: 'Local backup' });
  const execute = (operation, source, destination) => spawnSync(
    process.execPath, ['apps/cli/dist/index.js', operation, source, destination],
    { encoding: 'utf8', timeout: 10000 },
  );
  const created = execute('backup', original, backup);
  assert.equal(created.status, 0, created.stderr);
  const bytes = await readFile(backup);
  const rejected = execute('backup', original, backup);
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.match(rejected.stderr, /destination that does not exist/);
  assert.deepEqual(await readFile(backup), bytes);
  assert.ok((await readFile(original + '-wal')).length > 0);
  const result = execute('restore', backup, recovered);
  assert.equal(result.status, 0, result.stderr);
  const restored = new Studio(recovered);
  try {
    assert.deepEqual(restored.get(initial.id), initial);
    assert.deepEqual(restored.execute({ operation: 'createDeck', requestId: 'make-deck', title: 'Local backup' }), initial);
  } finally {
    restored.close();
  }
  await writeFile(corrupt, 'Invalid database');
  const invalid = join(dir, 'invalid-destination.sqlite');
  assert.equal(execute('restore', corrupt, invalid).status, 1);
  await assert.rejects(readFile(invalid), { code: 'ENOENT' });
});
