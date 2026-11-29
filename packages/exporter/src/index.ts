import { createHash } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { ZipFile } from 'yazl';
import { deckSchema } from '@slideforge/contracts';
import type { Deck, NativeManifest } from '@slideforge/contracts';

export async function encodeNativeDeck(input: Deck) {
  const deck = deckSchema.parse(input);
  const doc = Buffer.from(JSON.stringify(deck));
  const provenance = Buffer.from(JSON.stringify({ version: 1, generator: 'SlideForge' }));
  const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  const manifest: NativeManifest = {
    format: 'slideforge', version: 1, deckSha256: sha256(doc), provenanceSha256: sha256(provenance),
  };
  const zip = new ZipFile();
  const options = { compress: false, mtime: new Date(1980, 0, 2), forceDosTimestamp: true };
  zip.addBuffer(Buffer.from(JSON.stringify(manifest)), 'manifest.json', options);
  zip.addBuffer(doc, 'deck.json', options);
  zip.addBuffer(provenance, 'provenance.json', options);
  const result = buffer(zip.outputStream);
  zip.end();
  return result;
}
