import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readArchive } from '../../packages/importer/dist/index.js';

test('each local reference archive passes bounded stream and CRC checks', async () => {
  const inventory = JSON.parse(await readFile('fixtures/private/inventory.json', 'utf8'));
  assert.equal(inventory.fixtures.length, 3);
  for (const fixture of inventory.fixtures) {
    try {
      const content = await readFile(fixture.path);
      assert.equal(createHash('sha256').update(content).digest('hex'), fixture.sha256);
      const archive = await readArchive(content, (path) => path === 'data.json');
      assert.ok(archive.files.has('data.json'));
      assert.equal(Object.keys(JSON.parse(archive.files.get('data.json').toString()).slides).length, 6);
    } catch (error) {
      throw new Error('A private archive failed the local intake check.', { cause: error.code ?? error.name });
    }
  }
});
