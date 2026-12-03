import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { Studio } from '../../packages/service/dist/index.js';

test('editable PowerPoint text references the packaged outline font and its real style', async () => {
  const studio = new Studio(':memory:');
  try {
    const created = studio.execute({ operation: 'createDeck', title: 'Font fidelity', requestId: 'font-create' });
    const deck = studio.execute({
      operation: 'batch_commands', deckId: created.id, expectedRevision: created.revision, requestId: 'font-text',
      commands: [
        { operation: 'applyTheme', theme: { id: 'scientific-research', name: 'Scientific Research' } },
        { operation: 'updateText', slideId: created.slides[0].id,
          title: 'Ảnh hưởng của mật độ chữ', body: 'Tiếng Việt có dấu đầy đủ',
        },
      ],
    });
    const result = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const zip = await JSZip.loadAsync(result.bytes);
    const slide = await zip.file('ppt/slides/slide1.xml').async('string');
    const presentation = await zip.file('ppt/presentation.xml').async('string');
    const relationships = await zip.file('ppt/_rels/presentation.xml.rels').async('string');
    assert.match(slide, /<a:t>Ảnh hưởng của mật độ chữ<\/a:t>/u);
    assert.match(slide, /<a:latin typeface="SlideForge Sans"/u);
    assert.match(presentation, /<p:font typeface="SlideForge Sans"\/><p:regular r:id="sfFontSans-400"\/><p:bold r:id="sfFontSans-700"\/>/u);
    for (const weight of [400, 700]) {
      const part = 'fonts/Sans-' + weight + '.fntdata';
      assert.ok(relationships.includes('Target="' + part + '"'));
      const embedded = await zip.file('ppt/' + part).async('nodebuffer');
      assert.equal(embedded.readUInt32LE(0), embedded.length);
      assert.equal(embedded.readUInt16LE(34), 0x504c);
      assert.equal(embedded.readUInt32BE(embedded.length - embedded.readUInt32LE(4)), 0x10000);
    }
  } finally {
    studio.close();
  }
});
