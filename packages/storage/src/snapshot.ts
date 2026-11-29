import { chmod, link, mkdtemp, open, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { deckSchema } from '@slideforge/contracts';

export const applicationId = 0x53464f52;

function verifySnapshot(path: string) {
  const db = new DatabaseSync(path, { readOnly: true, timeout: 5000 });
  try {
    db.exec('PRAGMA trusted_schema = OFF;');
    const marker = db.prepare('PRAGMA application_id').get()?.application_id;
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    if (!(marker === applicationId && (version === 1 || version === 2)) && !(marker === 0 && version === 0)) {
      throw new Error('Unrecognized SlideForge database format.');
    }
    const expected = ['command_receipts', 'deck_revisions'];
    if (version !== 0) expected.splice(1, 0, 'deck_history');
    if (version === 2) expected.unshift('asset_blobs');
    const tables = db.prepare('SELECT name FROM sqlite_schema WHERE type = ? ORDER BY name').all('table');
    if (tables.length !== expected.length || tables.some(({ name }, index) => name !== expected[index])) {
      throw new Error('Unrecognized SlideForge database schema.');
    }
    const check = db.prepare('PRAGMA quick_check(1)').get()?.quick_check;
    if (check !== 'ok' || db.prepare('PRAGMA foreign_key_check').get()) {
      throw new Error('Database verification failed.');
    }
    for (const row of db.prepare('SELECT id, revision, body FROM deck_revisions').iterate()) {
      const doc = deckSchema.parse(JSON.parse(String(row.body)));
      if (doc.id !== row.id || doc.revision !== row.revision) throw new Error('Deck identity mismatch.');
      for (const asset of doc.assets ?? []) {
        if (version !== 2 || !db.prepare('SELECT 1 FROM asset_blobs WHERE sha256 = ? AND length(body) = ?').get(asset.sha256, asset.byteLength)) {
          throw new Error('Deck asset is missing from the snapshot.');
        }
      }
    }
    if (version === 2) {
      for (const { sha256, body } of db.prepare('SELECT sha256, body FROM asset_blobs').iterate()) {
        if (!(body instanceof Uint8Array) || createHash('sha256').update(body).digest('hex') !== sha256) {
          throw new Error('Snapshot asset checksum does not match.');
        }
      }
    }
  } finally {
    db.close();
  }
}

export async function writeDatabaseSnapshot(source: string, destination: string) {
  const output = resolve(destination);
  const staging = await mkdtemp(join(dirname(output), '.slideforge-backup-'));
  const snapshot = join(staging, 'studio.sqlite');
  try {
    const db = new DatabaseSync(source, { readOnly: true, timeout: 5000 });
    try {
      await backup(db, snapshot);
    } finally {
      db.close();
    }
    verifySnapshot(snapshot);
    await chmod(snapshot, 0o600);
    const handle = await open(snapshot, 'r+');
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }

    // A same-volume link exposes the complete snapshot without replacing an existing file.
    await link(snapshot, output);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
