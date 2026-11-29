import { TextDecoder } from 'node:util';
import { ImageError, prepareImage } from '@slideforge/assets';
import { assetArchivePath, deckSchema, nativeManifestSchema, nativeProvenanceSchema } from '@slideforge/contracts';
import type { AssetBlob } from '@slideforge/contracts';
import { ArchiveError, readArchive } from './archive.js';

const nativePaths = ['manifest.json', 'deck.json', 'provenance.json'];

function json(bytes: Buffer): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new ArchiveError('ZIP_INVALID', 'A native member is not valid UTF-8 JSON.');
  }
}

export async function readNativeBundle(input: Buffer) {
  const { entries, files } = await readArchive(input, (path) => nativePaths.includes(path) || path.startsWith('assets/'));
  const deck = files.get('deck.json');
  const provenance = files.get('provenance.json');
  const manifest = files.get('manifest.json');
  if (!deck || !manifest || !provenance) {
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
  const assets: AssetBlob[] = [];
  const expected = document.data.assets ?? [];
  if (entries.length !== nativePaths.length + expected.length) {
    throw new ArchiveError('ZIP_INTEGRITY', 'Unexpected assets or missing native assets.');
  }
  for (const descriptor of expected) {
    const path = assetArchivePath(descriptor);
    const bytes = files.get(path);
    if (!bytes || hashes.get(path) !== descriptor.sha256) {
      throw new ArchiveError('ZIP_INTEGRITY', 'A native asset failed its integrity check.');
    }
    try {
      const verified = prepareImage(bytes, descriptor.provenance);
      if (Object.entries(descriptor).some(([key, value]) => verified.descriptor[key as keyof typeof descriptor] !== value)) {
        throw new ArchiveError('ZIP_INTEGRITY', 'Native asset metadata did not match validated image bytes.');
      }
      assets.push(verified);
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      throw new ArchiveError('ZIP_UNSUPPORTED', 'A native asset is not a supported image.');
    }
  }
  return { deck: document.data, assets };
}

export async function readNativeDeck(input: Buffer) {
  return (await readNativeBundle(input)).deck;
}
