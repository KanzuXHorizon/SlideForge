import { TextDecoder } from 'node:util';
import { deckSchema, nativeManifestSchema, nativeProvenanceSchema } from '@slideforge/contracts';
import { ArchiveError, readArchive } from './archive.js';

const nativePaths = ['manifest.json', 'deck.json', 'provenance.json'];

function json(bytes: Buffer): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new ArchiveError('ZIP_INVALID', 'A native member is not valid UTF-8 JSON.');
  }
}

export async function readNativeDeck(input: Buffer) {
  const { entries, files } = await readArchive(input, (path) => nativePaths.includes(path));
  const deck = files.get('deck.json');
  const provenance = files.get('provenance.json');
  const manifest = files.get('manifest.json');
  if (entries.length !== 3 || !deck || !manifest || !provenance) {
    throw new ArchiveError('ZIP_INVALID', 'The native package must include a manifest, deck and provenance.');
  }
  const format = nativeManifestSchema.safeParse(json(manifest));
  if (!format.success) throw new ArchiveError('ZIP_UNSUPPORTED', 'Unsupported native package version.');
  const hashes = new Map(entries.map(({ path, sha256 }) => [path, sha256]));
  if (format.data.deckSha256 !== hashes.get('deck.json') || format.data.provenanceSha256 !== hashes.get('provenance.json')) {
    throw new ArchiveError('ZIP_INTEGRITY', 'Native package checksums do not match.');
  }
  if (!nativeProvenanceSchema.safeParse(json(provenance)).success) {
    throw new ArchiveError('ZIP_INVALID', 'Invalid native provenance.');
  }
  const document = deckSchema.safeParse(json(deck));
  if (!document.success) throw new ArchiveError('ZIP_UNSUPPORTED', 'Unsupported or invalid deck document.');
  return document.data;
}
