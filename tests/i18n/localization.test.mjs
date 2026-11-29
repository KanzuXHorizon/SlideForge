import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Studio } from '../../packages/service/dist/index.js';
import { formatValue, hasSameProtectedTokens, translateUi } from '../../packages/i18n/dist/index.js';

test('Vietnamese UI bindings, number formatting and protected content', () => {
  assert.equal(translateUi('vi-VN', 'Category {row}', { row: 2 }), 'Danh mục 2');
  assert.equal(translateUi('en-US', 'Category {row}', { row: 2 }), 'Category 2');
  assert.equal(formatValue('en-US', 1234.56), '1,234.6');
  assert.equal(formatValue('vi-VN', 1234.56), '1.234,6');
  assert.equal(hasSameProtectedTokens('Check 2.5 kg at {{site}}', 'Kiểm tra 2.5 kg tại {{site}}'), true);
  assert.equal(hasSameProtectedTokens('Check 2.5 kg at {{site}}', 'Kiểm tra 3 kg tại {{site}}'), false);
  assert.equal(hasSameProtectedTokens('Read https://example.test/a', 'Xem https://example.test/b'), false);
});

test('draft, approved and stale translation keep source, data and notes', () => {
  const studio = new Studio(':memory:');
  try {
    let deck = studio.execute({ operation: 'createDeck', requestId: 'create', title: 'Calibration', locale: 'en-US' });
    const slideId = deck.slides[0].id;
    const apply = (requestId, commands) => studio.execute({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId, commands,
    });
    deck = apply('initial', [
      { operation: 'updateText', slideId, title: 'Twelve tests', body: 'Each sample contained 2.5 kg.' },
      { operation: 'updateNotes', slideId, notes: 'Do not include notes in the audience slide.' },
      { operation: 'updateDataset', slideId, rows: [{ label: 'Sample', value: 2.5 }] },
    ]);
    const source = studio.translation(deck.id, slideId);
    const item = { operation: 'reviewTranslation', slideId, locale: 'vi-VN', translation: {
      title: 'Mười hai phép thử', body: 'Mỗi mẫu có 3.0 kg.', sourceHash: source.sourceHash, status: 'approved', provenance: 'manual',
    } };
    assert.throws(() => apply('invalid', [item]), { code: 'invalid' });
    deck = apply('draft', [{ ...item, translation: { ...item.translation, status: 'draft' } }]);
    assert.equal(studio.translation(deck.id, slideId).state, 'draft');
    assert.match(studio.slideSvg(deck.id, slideId, undefined, 'vi-VN'), /Twelve tests/);
    deck = apply('approved', [{ ...item, translation: { ...item.translation, body: 'Mỗi mẫu có 2.5 kg.' } }]);
    assert.equal(studio.translation(deck.id, slideId).state, 'approved');
    const vi = studio.slideSvg(deck.id, slideId, undefined, 'vi-VN');
    assert.match(vi, /Mười hai phép thử/);
    assert.match(vi, />2,5</);
    assert.doesNotMatch(vi, /Do not include notes/);
    assert.equal(deck.slides[0].notes, 'Do not include notes in the audience slide.');
    assert.equal(deck.slides[0].rows[0].value, 2.5);
    deck = apply('source-changed', [{ operation: 'updateText', slideId, title: 'More tests', body: 'Each sample contained 2.5 kg.' }]);
    assert.equal(studio.translation(deck.id, slideId).state, 'stale');
    assert.match(studio.slideSvg(deck.id, slideId, undefined, 'vi-VN'), /More tests/);
    assert.equal(deck.slides[0].translations['vi-VN'].title, 'Mười hai phép thử');
  } finally {
    studio.close();
  }
});
