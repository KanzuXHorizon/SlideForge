import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Studio } from '../../packages/service/dist/index.js';

test('report source preview and apply share a single revision across linked slides', () => {
  const studio = new Studio(':memory:');
  try {
    exerciseRefresh(studio);
  } finally {
    studio.close();
  }
});

test('report preview identifies existing KPIs and tables that share the replaced rows', () => {
  const studio = new Studio(':memory:');
  try {
    let deck = studio.execute({ operation: 'createDeck', title: 'Doanh thu', locale: 'vi-VN', requestId: randomUUID() });
    const chartId = deck.slides[0].id;
    const tableId = randomUUID();
    const batch = (...commands) => ({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: randomUUID(), commands,
    });
    const rows = [{ label: 'Huế', value: 6 }, { label: 'Đà Nẵng', value: 12 }];
    deck = studio.execute(batch(
      { operation: 'switchTemplate', slideId: chartId, template: { id: 'chart_column' } },
      { operation: 'addSlide', slideId: tableId, template: { id: 'table-v2' } },
      { operation: 'updateDataset', slideId: chartId, rows },
      { operation: 'updateDataset', slideId: tableId, rows },
      { operation: 'linkStatistic', slideId: chartId, statId: 'total', label: 'Doanh thu', mode: 'sum' },
      { operation: 'linkStatistic', slideId: chartId, statId: 'average', label: 'Trung bình', mode: 'avg' },
      { operation: 'linkStatistic', slideId: tableId, statId: 'table-total', label: 'Tổng bảng', mode: 'sum' },
      { operation: 'updateTable', slideId: tableId, table: { headers: ['Cũ'], rows: [], source: 'chart' } },
    ));
    const request = batch({ operation: 'updateReportSource', source: {
      id: 'sales', csv: 'Khu vực,Doanh thu\nHuế,0\nĐà Nẵng,4', keyColumn: 'Khu vực', valueColumn: 'Doanh thu',
      bindings: [{ kind: 'chart', slideId: chartId }, { kind: 'kpi', slideId: tableId, statId: 'table-total' }],
    } });
    const { issues, impacts } = studio.previewCommands(request).reportRefresh;
    assert.deepEqual(issues, []);
    assert.deepEqual(impacts.filter((item) => item.dependent && item.kind === 'kpi').map((item) =>
      [item.statId, item.label, item.before, item.after]), [['total', 'Doanh thu', 18, 4], ['average', 'Trung bình', 9, 2]]);
    const table = impacts.find((item) => item.dependent && item.kind === 'table');
    assert.deepEqual(table?.before, [['Danh mục', 'Giá trị'], ['Huế', 6], ['Đà Nẵng', 12]]);
    assert.deepEqual(table?.after, [['Danh mục', 'Giá trị'], ['Huế', 0], ['Đà Nẵng', 4]]);
    const saved = studio.execute(request);
    assert.equal(saved.slides.find(({ id }) => id === tableId).visualData.table.source, 'chart');
    assert.equal(saved.revision, deck.revision + 1);
  } finally {
    studio.close();
  }
});

function exerciseRefresh(studio) {
  let deck = studio.execute({ operation: 'createDeck', title: 'Báo cáo tháng 11', requestId: randomUUID() });
  const chartId = deck.slides[0].id;
  const kpiId = randomUUID();
  const tableId = randomUUID();
  const batch = (...commands) => ({
    operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: randomUUID(), commands,
  });
  deck = studio.execute(batch(
    { operation: 'switchTemplate', slideId: chartId, template: { id: 'chart_column' } },
    { operation: 'addSlide', slideId: kpiId },
    { operation: 'addSlide', slideId: tableId, template: { id: 'table-v2' } },
    { operation: 'updateNotes', slideId: chartId, notes: 'Chỉ dành cho người thuyết trình.' },
    { operation: 'linkStatistic', slideId: kpiId, statId: 'revenue', label: 'Tổng doanh thu', mode: 'sum' },
  ));
  const source = {
    id: 'sales', csv: '\uFEFFKhu vực,Doanh thu\r\n"Huế, Việt Nam",0\r\n"Hà Nội ""A""",20',
    keyColumn: 'Khu vực', valueColumn: 'Doanh thu',
    bindings: [{ kind: 'chart', slideId: chartId }, { kind: 'kpi', slideId: kpiId, statId: 'revenue' }, { kind: 'table', slideId: tableId }],
  };
  const refresh = (data = source) => batch({ operation: 'updateReportSource', source: data });
  const preview = studio.previewCommands(refresh());
  assert.equal(preview.reportRefresh.impacts.length, 4);
  assert.equal(preview.reportRefresh.impacts[1].after, 20);
  assert.equal(preview.reportRefresh.impacts[2].kind, 'chart');
  assert.equal(preview.reportRefresh.impacts[2].dependent, true);
  assert.equal(preview.reportRefresh.impacts[2].slideId, kpiId);
  assert.equal(studio.get(deck.id).revision, deck.revision);

  const invalid = refresh({ ...source, csv: 'Khu vực,Doanh thu\nHuế,1\nHuế,2' });
  assert.equal(studio.previewCommands(invalid).reportRefresh.issues[0].code, 'duplicate-key');
  assert.throws(() => studio.execute(invalid), { code: 'invalid' });
  assert.equal(studio.get(deck.id).revision, deck.revision);
  const renamed = refresh({ ...source, csv: 'Số liệu,Khu vực\n12,Huế' });
  const renamedPreview = studio.previewCommands(renamed).reportRefresh;
  assert.deepEqual(renamedPreview.headings, ['Số liệu', 'Khu vực']);
  assert.equal(renamedPreview.issues.filter(({ code }) => code === 'missing-column').length, 3);
  assert.deepEqual(studio.previewCommands(refresh({ ...renamed.commands[0].source, valueColumn: 'Số liệu' })).reportRefresh.issues, []);
  assert.equal(studio.previewCommands(refresh({ ...source, csv: 'Khu vực,Doanh thu\nHuế,abc' })).reportRefresh.issues[0].code, 'invalid-number');
  const blanks = { ...source, csv: 'Khu vực\tDoanh thu\nHuế\t\nHà Nội\t0' };
  assert.equal(studio.previewCommands(refresh(blanks)).reportRefresh.issues[0].code, 'blank-number');
  const tableOnly = { ...blanks, bindings: [source.bindings[2]] };
  assert.deepEqual(studio.previewCommands(refresh(tableOnly)).reportRefresh.impacts[0].after,
    [['Khu vực', 'Doanh thu'], ['Huế', null], ['Hà Nội', 0]]);
  const ambiguous = { ...source, bindings: [source.bindings[0], source.bindings[0]] };
  assert.equal(studio.previewCommands(refresh(ambiguous)).reportRefresh.issues[0].code, 'ambiguous-target');

  const saved = studio.execute(refresh());
  assert.equal(saved.revision, deck.revision + 1);
  assert.deepEqual(saved.slides[0].rows, [{ label: 'Huế, Việt Nam', value: 0 }, { label: 'Hà Nội "A"', value: 20 }]);
  assert.equal(saved.slides[0].notes, deck.slides[0].notes);
  assert.equal(saved.reportSources[0].id, 'sales');
  assert.throws(() => studio.execute(refresh()), { code: 'conflict' });
  deck = saved;
  assert.throws(() => studio.execute(batch({ operation: 'updateDataset', slideId: chartId, rows: [{ label: 'Huế', value: 99 }] })), { code: 'conflict' });
  const undone = studio.execute(batch({ operation: 'undo' }));
  assert.equal(undone.reportSources, undefined);
  assert.deepEqual(undone.slides[0].rows, []);
}

test('legacy reopen, period copy, missing comparison, lock and export review persist', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'slideforge-report-'));
  const db = join(folder, 'studio.sqlite');
  let studio = new Studio(db);
  try {
    let deck = studio.execute({ operation: 'createDeck', title: 'Tháng 11', requestId: randomUUID(), locale: 'vi-VN' });
    const slideId = deck.slides[0].id;
    const batch = (...commands) => ({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: randomUUID(), commands,
    });
    deck = studio.execute(batch(
      { operation: 'updateText', slideId, title: 'Doanh thu tăng', body: 'So sánh theo kỳ' },
      { operation: 'updateDataset', slideId, rows: [{ label: 'Huế', value: 35 }] },
      { operation: 'updateNotes', slideId, notes: 'Ghi chú riêng' },
    ));
    const legacy = structuredClone(deck);
    studio.close();
    studio = new Studio(db);
    assert.deepEqual(studio.get(deck.id), legacy);
    deck = studio.execute(batch({ operation: 'duplicateDeck', newDeckId: randomUUID(), title: 'Tháng 12' }));
    const source = {
      id: 'sales',
      csv: readFileSync('fixtures/public/report-demo/december.csv', 'utf8'),
      keyColumn: 'Khu vực', valueColumn: 'Doanh thu kỳ này', bindings: [{ kind: 'chart', slideId }],
      claim: {
        slideId, metric: 'Doanh thu', metricEn: 'Revenue', unit: 'triệu đồng', previousColumn: 'Doanh thu kỳ trước',
        previousPeriod: 'Tháng 11', currentPeriod: 'Tháng 12', direction: 'increase', locked: true,
      },
    };
    const change = batch({ operation: 'updateReportSource', source });
    const preview = studio.previewCommands(change).reportRefresh;
    assert.equal(preview.claim.status, 'contradicted');
    assert.equal(preview.claim.previous, 120);
    assert.equal(preview.claim.current, 90);
    const decimals = batch({ operation: 'updateReportSource', source: {
      ...source, csv: 'Khu vực,Doanh thu kỳ này,Doanh thu kỳ trước\nA,0.1,0.3\nB,0.2,-.000',
      claim: { ...source.claim, direction: 'unchanged' },
    } });
    assert.equal(studio.previewCommands(decimals).reportRefresh.claim.status, 'consistent');
    assert.deepEqual(studio.get(legacy.id), legacy);
    deck = studio.execute(change);
    assert.equal(deck.slides[0].title, 'Doanh thu tăng');
    const exportCurrent = () => studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pptx' });
    await assert.rejects(exportCurrent(), { code: 'conflict' });
    const review = (decision) => batch({ operation: 'reviewReportClaim', sourceId: source.id, decision });
    assert.throws(() => studio.execute(review({ kind: 'correct', title: 'Doanh thu giảm' })), { code: 'conflict' });
    assert.throws(() => studio.execute(batch({ operation: 'updateSlide', slideId, title: 'Đổi tiêu đề khóa' })), { code: 'conflict' });
    deck = studio.execute(review({ kind: 'keep' }));
    assert.equal((await exportCurrent()).extension, 'pptx');
    const missing = batch({ operation: 'updateReportSource', source: { ...source, claim: { ...source.claim, previousColumn: 'Không có', locked: false } } });
    assert.equal(studio.previewCommands(missing).reportRefresh.claim.status, 'missing');
    deck = studio.execute(missing);
    assert.deepEqual(deck.acknowledgedReportClaims, []);
    await assert.rejects(exportCurrent(), { code: 'conflict' });
    deck = studio.execute(review({ kind: 'correct', title: 'Doanh thu theo từng khu vực' }));
    const revised = structuredClone(deck);
    studio.close();
    studio = new Studio(db);
    assert.deepEqual(studio.get(deck.id), revised);
    assert.equal(deck.slides[0].notes, 'Ghi chú riêng');
    assert.equal((await exportCurrent()).extension, 'pptx');
  } finally {
    studio.close();
    rmSync(folder, { recursive: true });
  }
});
