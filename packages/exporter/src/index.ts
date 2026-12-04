import { createHash } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { ZipFile } from 'yazl';
import { assetArchivePath, deckSchema } from '@slideforge/contracts';
import type { AssetBlob, Deck, NativeManifest } from '@slideforge/contracts';
export { exportScenes } from './structured.js';
export { rasterizeSvgs } from './rendered.js';
export type { ExportSlide } from './export-types.js';

export async function encodeNativeDeck(input: Deck, blobs: readonly AssetBlob[]) {
  const deck = deckSchema.parse(input);
  const doc = Buffer.from(JSON.stringify(deck));
  const provenance = Buffer.from(JSON.stringify({ version: 1, generator: 'SlideForge' }));
  const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
  const images = new Map(blobs.map(({ descriptor, bytes }) => [descriptor.sha256, bytes]));
  const expected = deck.assets ?? [];
  if (images.size !== expected.length || expected.some((descriptor) => {
    const bytes = images.get(descriptor.sha256);
    return !bytes || bytes.length !== descriptor.byteLength || sha256(bytes) !== descriptor.sha256;
  })) throw new Error('Portable package requires the recorded asset content.');
  if (doc.length + expected.reduce((total, asset) => total + asset.byteLength, 0) > 60 * 1024 * 1024) {
    throw new Error('Portable package exceeds the supported archive size.');
  }
  const manifest: NativeManifest = {
    format: 'slideforge', version: 1, deckSha256: sha256(doc), provenanceSha256: sha256(provenance),
  };
  const zip = new ZipFile();
  const options = { compress: false, mtime: new Date(1980, 0, 2), forceDosTimestamp: true };
  zip.addBuffer(Buffer.from(JSON.stringify(manifest)), 'manifest.json', options);
  zip.addBuffer(doc, 'deck.json', options);
  zip.addBuffer(provenance, 'provenance.json', options);
  for (const asset of expected) zip.addBuffer(Buffer.from(images.get(asset.sha256)!), assetArchivePath(asset), options);
  const result = buffer(zip.outputStream);
  zip.end();
  return result;
}
