import { DatabaseSync } from 'node:sqlite';
import { deckSchema } from '@slideforge/contracts';
import type { Deck, DeckSummary } from '@slideforge/contracts';

export class DeckStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path, { timeout: 5000 });
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS deck_revisions (
        id TEXT NOT NULL, revision INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
        PRIMARY KEY(id, revision)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS command_receipts (
        request_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
        FOREIGN KEY (id, revision) REFERENCES deck_revisions(id, revision)
      ) STRICT;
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

  append(deck: Deck, requestId: string, fingerprint: string) {
    this.db.prepare('INSERT INTO deck_revisions VALUES (?, ?, ?, ?)').run(deck.id, deck.revision, deck.title, JSON.stringify(deck));
    this.db.prepare('INSERT INTO command_receipts VALUES (?, ?, ?, ?)').run(requestId, fingerprint, deck.id, deck.revision);
  }

  close() {
    this.db.close();
  }
}
