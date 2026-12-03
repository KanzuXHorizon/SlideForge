import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { Studio } from '../../packages/service/dist/index.js';

test('PowerPoint preserves the native editable outlines of process chevrons', async () => {
  const studio = new Studio(':memory:');
  try {
    const start = studio.execute({ operation: 'createDeck', title: 'Meeting decisions', requestId: 'outline-create' });
    const slideId = start.slides[0].id;
    const deck = studio.execute({
      operation: 'batch_commands', deckId: start.id, expectedRevision: start.revision, requestId: 'outline-steps',
      commands: [
        { operation: 'switchTemplate', slideId, template: { id: 'step_chevrons' } },
        { operation: 'updateSmartItems', slideId, items: ['Ask', 'Compare', 'Assign'].map((title, i) => ({
          id: '00000000-0000-4000-8000-00000000030' + i, title, body: 'Review the evidence.',
        })) },
      ],
    });
    const output = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    const bundle = await JSZip.loadAsync(output.bytes);
    const xml = await bundle.file('ppt/slides/slide1.xml').async('string');
    assert.equal((xml.match(/<a:custGeom>/gu) ?? []).length, 3);
    assert.equal((xml.match(/<a:close\s*\/>/gu) ?? []).length, 3);
    assert.doesNotMatch(xml, /prst="chevron"/u);
  } finally {
    studio.close();
  }
});
