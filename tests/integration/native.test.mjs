import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { readNativeDeck } from '../../packages/importer/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

test('portable deck CLI roundtrip preserves identity, revision, Unicode and numeric data', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-native-'));
  const original = join(folder, 'original.sqlite');
  const file = join(folder, 'project.slideforge');
  const target = join(folder, 'target.sqlite');
  const studio = new Studio(original);
  t.after(async () => {
    studio.close();
    await rm(folder, { recursive: true });
  });
  const start = studio.execute({ operation: 'createDeck', requestId: 'native-deck', title: 'Khảo sát' });
  const slideId = start.slides[0].id;
  const deck = studio.execute({
    operation: 'batch_commands', deckId: start.id, expectedRevision: 1, requestId: 'native-edit',
    commands: [
      { operation: 'updateText', slideId, title: 'Điện áp đo được', body: 'Địa điểm và mức đo' },
      { operation: 'updateDataset', slideId, rows: [{ label: 'Hà Nội', value: 0.000023 }, { label: 'Huế', value: -1 }] },
    ],
  });
  const cli = (...args) => spawnSync(process.execPath, ['apps/cli/dist/index.js', ...args], { encoding: 'utf8', timeout: 10000 });
  const exported = cli('export-native', original, deck.id, file);
  assert.equal(exported.status, 0, exported.stderr);
  const bytes = await readFile(file);
  assert.deepEqual(await readNativeDeck(bytes), deck);
  assert.deepEqual(await studio.encodeNative(deck.id), bytes);
  assert.equal(cli('export-native', original, deck.id, file).status, 1);
  assert.deepEqual(await readFile(file), bytes);
  const imported = cli('import-native', target, file);
  assert.equal(imported.status, 0, imported.stderr);
  const restored = new Studio(target);
  try {
    assert.deepEqual(restored.get(deck.id), deck);
    assert.deepEqual(restored.history(deck.id), { revision: 2, canUndo: false, canRedo: false });
    assert.deepEqual(await restored.encodeNative(deck.id), bytes);
  } finally {
    restored.close();
  }
});
