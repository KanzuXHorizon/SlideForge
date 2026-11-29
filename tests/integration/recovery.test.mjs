import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { Studio } from '../../packages/service/dist/index.js';

test('a foreign database is rejected without changing its journal or schema', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'slideforge-foreign-'));
  const path = join(dir, 'foreign.sqlite');
  try {
    const foreign = new DatabaseSync(path);
    foreign.exec('CREATE TABLE private_notes (text TEXT); PRAGMA user_version = 1;');
    foreign.close();
    assert.throws(() => new Studio(path), /Unsupported database schema version/);
    const inspect = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(inspect.prepare('PRAGMA journal_mode').get().journal_mode, 'delete');
      assert.equal(inspect.prepare('SELECT count(*) AS tables FROM sqlite_schema').get().tables, 1);
    } finally {
      inspect.close();
    }
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('migrate the first SQLite schema and persist undo, redo, restore and branches', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'slideforge-history-'));
  const path = join(dir, 'studio.sqlite');
  const deckId = 'e20738e1-cad3-4c6d-a8c6-f9f8fe8cc563';
  const slideId = 'ce2b122d-26aa-4c30-a3a6-02fe9fe24270';
  const oldDb = new DatabaseSync(path);
  oldDb.exec(`
    CREATE TABLE deck_revisions (id TEXT NOT NULL, revision INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(id, revision)) STRICT;
    CREATE TABLE command_receipts (request_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, FOREIGN KEY (id, revision) REFERENCES deck_revisions(id, revision)) STRICT;
  `);
  for (const [revision, title] of [[1, ''], [2, 'Survey'], [3, 'Final survey']]) {
    const deck = { version: 1, id: deckId, title: 'Migration', revision, slides: [{ id: slideId, title, body: '', rows: [] }] };
    oldDb.prepare('INSERT INTO deck_revisions VALUES (?, ?, ?, ?)').run(deckId, revision, deck.title, JSON.stringify(deck));
  }
  oldDb.close();
  let studio = new Studio(path);
  t.after(async () => {
    studio.close();
    await rm(dir, { recursive: true });
  });

  let next = 0;
  function apply(command, expectedRevision = studio.get(deckId).revision) {
    return studio.execute({ operation: 'batch_commands', deckId, expectedRevision, requestId: `recovery-${++next}`, commands: [command] });
  }
  const title = (deck) => deck.slides[0].title;

  assert.equal(title(studio.get(deckId)), 'Final survey');
  assert.deepEqual(studio.history(deckId), { revision: 3, canUndo: true, canRedo: false });
  assert.throws(() => apply({ operation: 'undo' }, 2), { code: 'conflict' });
  const first = apply({ operation: 'undo' });
  assert.equal(first.revision, 4);
  assert.equal(title(first), 'Survey');
  assert.equal(title(apply({ operation: 'undo' })), '');
  assert.throws(() => apply({ operation: 'undo' }), { code: 'conflict' });
  studio.close();
  studio = new Studio(path);
  assert.deepEqual(studio.history(deckId), { revision: 5, canUndo: false, canRedo: true });
  assert.equal(title(apply({ operation: 'redo' })), 'Survey');
  assert.equal(title(apply({ operation: 'redo' })), 'Final survey');
  assert.equal(title(apply({ operation: 'undo' })), 'Survey');
  const edited = apply({ operation: 'updateText', slideId, title: 'Revised survey', body: '' });
  assert.equal(edited.revision, 9);
  assert.equal(title(edited), 'Revised survey');
  assert.throws(() => apply({ operation: 'redo' }), { code: 'conflict' });

  const request = {
    operation: 'restoreRevision', deckId, expectedRevision: 9, revision: 3, requestId: 'restore-original',
  };
  const restored = studio.execute(request);
  assert.equal(restored.revision, 10);
  assert.equal(title(restored), 'Final survey');
  assert.equal(restored.slides[0].id, slideId);
  assert.deepEqual(studio.execute(request), restored);
  assert.equal(title(apply({ operation: 'undo' })), 'Revised survey');
});
