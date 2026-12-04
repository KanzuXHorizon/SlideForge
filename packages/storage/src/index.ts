import { DatabaseSync } from 'node:sqlite';
import { deckSchema } from '@slideforge/contracts';
import type { AssetBlob, AssetDescriptor, Deck, DeckSummary } from '@slideforge/contracts';
import { applicationId } from './snapshot.js';

export { writeDatabaseSnapshot } from './snapshot.js';

type HistoryPointer = { cursor: number; parent: number | null; redo: number | null };

function open(path: string) {
  const db = new DatabaseSync(path, { timeout: 5000 });
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF;');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export class DeckStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = open(path);
    try {
      this.transaction(() => this.migrate());
      this.db.exec('PRAGMA journal_mode = WAL;');
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  private migrate() {
    const version = this.db.prepare('PRAGMA user_version').get()?.user_version;
    const id = this.db.prepare('PRAGMA application_id').get()?.application_id;
    if (version === 2 && id === applicationId) return;
    if (version === 1 && id === applicationId) {
      this.addBlobTable();
      return;
    }
    if (version !== 0 || id !== 0) throw new Error('Unsupported database schema version.');
    const objects = this.db.prepare('SELECT name, type FROM sqlite_schema WHERE name NOT LIKE ? ORDER BY name').all('sqlite_%');
    const legacy = objects.length === 2 && objects.every(({ type }) => type === 'table') &&
      objects[0]?.name === 'command_receipts' && objects[1]?.name === 'deck_revisions';
    if (objects.length !== 0 && !legacy) throw new Error('Unrecognized database schema.');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS deck_revisions (
        id TEXT NOT NULL, revision INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
        PRIMARY KEY(id, revision)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS command_receipts (
        request_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
        FOREIGN KEY (id, revision) REFERENCES deck_revisions(id, revision)
      ) STRICT;
      CREATE TABLE deck_history (
        id TEXT NOT NULL, revision INTEGER NOT NULL, cursor INTEGER NOT NULL, parent INTEGER, redo INTEGER,
        PRIMARY KEY (id, revision),
        FOREIGN KEY (id, revision) REFERENCES deck_revisions(id, revision),
        FOREIGN KEY (id, cursor) REFERENCES deck_revisions(id, revision),
        FOREIGN KEY (id, parent) REFERENCES deck_revisions(id, revision),
        FOREIGN KEY (id, redo) REFERENCES deck_revisions(id, revision)
      ) STRICT;
      INSERT INTO deck_history
        SELECT id, revision, revision, LAG(revision) OVER (PARTITION BY id ORDER BY revision), NULL
        FROM deck_revisions;
      PRAGMA user_version = 1;
      PRAGMA application_id = ${applicationId};
    `);
    this.addBlobTable();
  }

  private addBlobTable() {
    this.db.exec(`
      CREATE TABLE asset_blobs (sha256 TEXT PRIMARY KEY, body BLOB NOT NULL) STRICT;
      PRAGMA user_version = 2;
    `);
  }

  transaction<T>(write: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  get(id: string): Deck | undefined {
    const row = this.db.prepare('SELECT body FROM deck_revisions WHERE id = ? ORDER BY revision DESC LIMIT 1').get(id);
    return row ? deckSchema.parse(JSON.parse(String(row.body))) : undefined;
  }

  revision(id: string, revision: number): Deck | undefined {
    const row = this.db.prepare('SELECT body FROM deck_revisions WHERE id = ? AND revision = ?').get(id, revision);
    return row ? deckSchema.parse(JSON.parse(String(row.body))) : undefined;
  }

  history(id: string, revision: number): HistoryPointer {
    const row = this.db.prepare('SELECT cursor, parent, redo FROM deck_history WHERE id = ? AND revision = ?').get(id, revision);
    if (!row) throw new Error('Missing revision history.');
    return { cursor: Number(row.cursor), parent: row.parent === null ? null : Number(row.parent), redo: row.redo === null ? null : Number(row.redo) };
  }

  saveAssets(assets: readonly AssetBlob[]) {
    const insert = this.db.prepare('INSERT INTO asset_blobs VALUES (?, ?) ON CONFLICT DO NOTHING');
    for (const { descriptor, bytes } of assets) insert.run(descriptor.sha256, bytes);
  }

  asset(descriptor: AssetDescriptor): AssetBlob {
    const row = this.db.prepare('SELECT body FROM asset_blobs WHERE sha256 = ?').get(descriptor.sha256);
    if (!(row?.body instanceof Uint8Array)) throw new Error('An asset is missing from the local database.');
    return { descriptor, bytes: row.body };
  }

  list(): DeckSummary[] {
    const rows = this.db.prepare(`
      SELECT id, title, revision FROM deck_revisions AS current
      WHERE NOT EXISTS (
        SELECT 1 FROM deck_revisions AS later WHERE later.id = current.id AND later.revision > current.revision
      )
      ORDER BY title COLLATE NOCASE, id
    `).all();
    return rows.map(({ id, title, revision }) => ({ id: String(id), title: String(title), revision: Number(revision) }));
  }

  receipt(requestId: string): { fingerprint: string; deck: Deck } | undefined {
    const row = this.db.prepare(`
      SELECT r.fingerprint, d.body FROM command_receipts AS r
      JOIN deck_revisions AS d USING (id, revision) WHERE r.request_id = ?
    `).get(requestId);
    return row ? { fingerprint: String(row.fingerprint), deck: deckSchema.parse(JSON.parse(String(row.body))) } : undefined;
  }

  append(deck: Deck, requestId: string, fingerprint: string, history: HistoryPointer) {
    this.db.prepare('INSERT INTO deck_revisions VALUES (?, ?, ?, ?)').run(deck.id, deck.revision, deck.title, JSON.stringify(deck));
    this.db.prepare('INSERT INTO command_receipts VALUES (?, ?, ?, ?)').run(requestId, fingerprint, deck.id, deck.revision);
    this.db.prepare('INSERT INTO deck_history VALUES (?, ?, ?, ?, ?)').run(deck.id, deck.revision, history.cursor, history.parent, history.redo);
  }

  purge(id: string) {
    this.db.prepare('DELETE FROM command_receipts WHERE id = ?').run(id);
    this.db.prepare('DELETE FROM deck_history WHERE id = ?').run(id);
    this.db.prepare('DELETE FROM deck_revisions WHERE id = ?').run(id);
  }

  close() {
    this.db.close();
  }
}
