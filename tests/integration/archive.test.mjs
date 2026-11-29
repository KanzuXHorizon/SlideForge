import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buffer } from 'node:stream/consumers';
import { ZipFile } from 'yazl';
import { readArchive, readNativeDeck } from '../../packages/importer/dist/index.js';

async function zip(files) {
  const writer = new ZipFile();
  for (const { name, data, compress = false, mode } of files) {
    writer.addBuffer(Buffer.from(data), name, { compress, mode });
  }
  const result = buffer(writer.outputStream);
  writer.end();
  return result;
}

test('bounded ZIP intake validates content and returns only selected members', async () => {
  const input = await zip([{ name: 'manifest.json', data: '{}' }, { name: 'assets/blob', data: 'safe' }]);
  const archive = await readArchive(input, (path) => path === 'manifest.json');
  assert.equal(archive.entries.length, 2);
  assert.deepEqual([...archive.files.keys()], ['manifest.json']);
  assert.equal(archive.files.get('manifest.json').toString(), '{}');
  assert.equal(archive.entries.find(({ path }) => path === 'assets/blob').sha256, createHash('sha256').update('safe').digest('hex'));
});

test('intake rejects unsafe paths, case collisions, prefixes, links, nested ZIP, bombs and corrupt payloads', async () => {
  const unsafePath = await zip([{ name: 'valid/a.b', data: 'x' }]);
  const badName = Buffer.from('../hidden');
  for (let start = unsafePath.indexOf('valid/a.b'); start !== -1; start = unsafePath.indexOf('valid/a.b', start + badName.length)) {
    badName.copy(unsafePath, start);
  }
  await assert.rejects(readArchive(unsafePath), { code: 'ZIP_INVALID' });

  const invalid = [
    [[{ name: 'notes.txt', data: 'a' }, { name: 'NOTES.TXT', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'same.txt', data: 'a' }, { name: 'same.txt', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'folder', data: 'a' }, { name: 'folder/b', data: 'b' }], 'ZIP_COLLISION'],
    [[{ name: 'link', data: 'somewhere', mode: 0o120777 }], 'ZIP_UNSUPPORTED'],
    [[{ name: 'package', data: await zip([{ name: 'embedded', data: 'x' }]) }], 'ZIP_UNSUPPORTED'],
    [[{ name: 'payload', data: 'a'.repeat(100000), compress: true }], 'ZIP_LIMIT'],
  ];
  for (const [files, code] of invalid) await assert.rejects(readArchive(await zip(files)), { code });

  const corrupted = await zip([{ name: 'asset', data: 'payload' }]);
  const offset = corrupted.indexOf('payload');
  assert.ok(offset >= 0);
  corrupted[offset] ^= 1;
  await assert.rejects(readArchive(corrupted), { code: 'ZIP_INTEGRITY' });
});

test('native checksums reject changes even when ZIP CRCs are valid', async () => {
  const manifest = { format: 'slideforge', version: 1, deckSha256: '0'.repeat(64), provenanceSha256: '0'.repeat(64) };
  const input = await zip([
    { name: 'manifest.json', data: JSON.stringify(manifest) },
    { name: 'deck.json', data: '{}' },
    { name: 'provenance.json', data: JSON.stringify({ version: 1, generator: 'SlideForge' }) },
  ]);
  await assert.rejects(readNativeDeck(input), { code: 'ZIP_INTEGRITY' });
});
