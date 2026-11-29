import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateOffline } from '../../packages/agent/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

function outline(count) {
  return {
    requestId: 'outline-' + count, locale: 'vi-VN', title: 'Hội thảo nghiên cứu', subtitle: 'Dữ liệu thử nghiệm',
    slides: Array.from({ length: count - 1 }, (_, index) => ({
      title: 'Kết quả ' + (index + 1), body: 'Dữ liệu do nhóm nghiên cứu cung cấp.',
      ...(index % 3 === 0
        ? { rows: [{ label: 'Hà Nội', value: 0 }, { label: 'Huế', value: -7.5 }] }
        : { items: [{ title: 'Mục tiêu', body: 'Kiểm tra số liệu.' }, { title: 'Bước tiếp theo', body: 'Xác nhận kết quả.' }] }),
    })),
  };
}

for (const count of [6, 12, 20]) {
  test(`offline planning, actual render review and stable replay for ${count} slides`, () => {
    const studio = new Studio(':memory:');
    try {
      const input = outline(count);
      const first = generateOffline(studio, input);
      assert.equal(first.status, 'created');
      assert.equal(first.deck.slides.length, count);
      assert.equal(first.trace.length, count);
      assert.ok(first.trace.every(({ renderSha256 }) => /^[a-f0-9]{64}$/.test(renderSha256)));
      assert.deepEqual(first.deck.slides[1].rows, input.slides[0].rows);
      assert.deepEqual(studio.get(first.deck.id), first.deck);
      assert.deepEqual(generateOffline(studio, input), first);
      assert.throws(() => generateOffline(studio, { ...input, title: 'Different request payload' }), { code: 'conflict' });
    } finally {
      studio.close();
    }
  });
}

test('layout repair changes structure and preserves supplied item text', () => {
  const studio = new Studio(':memory:');
  try {
    const points = Array.from({ length: 6 }, (_, index) => ({
      title: 'Phase ' + (index + 1),
      body: 'Prepare the instruments for a reproducible field measurement. Record control results and record the observed uncertainty before the review.',
    }));
    const result = generateOffline(studio, {
      requestId: 'repair', title: 'Study workflow', slides: [{ title: 'Protocol', intent: 'process', items: points }],
    });
    assert.equal(result.status, 'created');
    assert.ok(result.trace[1].attempts.length > 1);
    assert.equal(result.trace[1].attempts[0], 'process');
    assert.deepEqual(result.deck.slides[1].items.map(({ title, body }) => ({ title, body })), points);
  } finally {
    studio.close();
  }
});

test('unrepairable content and invalid provider-shaped input commit no partial deck', () => {
  const studio = new Studio(':memory:');
  try {
    const result = generateOffline(studio, {
      requestId: 'too-dense', title: 'Boundary fixture',
      slides: [{ title: 'Overloaded slide', body: 'Line\n'.repeat(55), rows: [{ label: 'Baseline', value: 0 }] }],
    });
    assert.equal(result.status, 'quality-failed');
    assert.equal(result.issue, 'LAYOUT_OVERFLOW');
    assert.equal(result.trace.length, 2);
    assert.deepEqual(studio.list(), []);
    assert.throws(() => generateOffline(studio, { ...outline(6), provider: 'execute-this' }), { code: 'invalid' });
    assert.deepEqual(studio.list(), []);
  } finally {
    studio.close();
  }
});
