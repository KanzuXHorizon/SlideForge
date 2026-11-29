import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { prepareImage } from '../../packages/assets/dist/index.js';

test('SVG preparation keeps shapes and drops active and external content', () => {
  const asset = prepareImage(Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 48" onload="doSomething()">
      <script>doSomething()</script><foreignObject><div>other content</div></foreignObject>
      <path d="M 1 2 L 3 4" fill="url(https://invalid.example/paint)" onclick="other()"/>
      <rect width="8" height="4" fill="#123456"/>
    </svg>
  `));
  assert.equal(asset.descriptor.mime, 'image/svg+xml');
  assert.equal(asset.descriptor.width, 80);
  assert.equal(asset.descriptor.height, 48);
  assert.equal(asset.descriptor.sha256, createHash('sha256').update(asset.bytes).digest('hex'));
  const safe = asset.bytes.toString();
  assert.match(safe, /<path d="M 1 2 L 3 4"/);
  assert.match(safe, /<rect width="8" height="4" fill="#123456"/);
  assert.doesNotMatch(safe, /script|foreignObject|invalid\.example|onload|onclick/);
  assert.deepEqual(prepareImage(asset.bytes), asset);
});

test('image preparation enforces pixel limits and recognizes file signatures', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGZ0AAAAASUVORK5CYII=', 'base64');
  const asset = prepareImage(png);
  assert.equal(asset.descriptor.mime, 'image/png');
  assert.equal(asset.descriptor.width * asset.descriptor.height, 1);
  assert.throws(() => prepareImage(Buffer.from('<svg viewBox="0 0 10000 10000"><rect width="1" height="1"/></svg>')), { code: 'IMAGE_LIMIT' });
  assert.throws(() => prepareImage(Buffer.from('not an image')), { code: 'IMAGE_UNSUPPORTED' });
});
