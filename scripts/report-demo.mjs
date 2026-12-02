import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Studio } from '../packages/service/dist/index.js';

export const reportFixtures = 'fixtures/public/report-demo';
export const reportArtifacts = 'artifacts/report-demo';

export async function seedReport(studio) {
  let deck = studio.execute({ operation: 'createDeck', title: 'Báo cáo doanh thu tháng 11 · Dữ liệu mẫu', locale: 'vi-VN', requestId: randomUUID() });
  const chartId = deck.slides[0].id;
  const kpiId = randomUUID();
  const tableId = randomUUID();
  const batch = (...commands) => studio.execute({
    operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: randomUUID(), commands,
  });
  deck = batch(
    { operation: 'switchTemplate', slideId: chartId, template: { id: 'chart_column' } },
    { operation: 'updateText', slideId: chartId, title: 'Doanh thu tăng', body: 'Doanh thu theo khu vực · triệu đồng' },
    { operation: 'updateNotes', slideId: chartId, notes: 'Ghi chú nội bộ: bộ số liệu giả lập cho buổi hướng dẫn.' },
    { operation: 'addSlide', slideId: kpiId, template: { id: 'action-number' } },
    { operation: 'updateText', slideId: kpiId, title: 'Tổng doanh thu', body: 'Số liệu mẫu từ ba khu vực.' },
    { operation: 'linkStatistic', slideId: kpiId, statId: 'revenue', label: 'Triệu đồng', mode: 'sum' },
    { operation: 'addSlide', slideId: tableId, template: { id: 'table-v2' } },
    { operation: 'updateText', slideId: tableId, title: 'Chi tiết theo khu vực', body: 'Đơn vị: triệu đồng. Số liệu mẫu.' },
    { operation: 'upsertSource', source: { id: 'synthetic', title: 'Dữ liệu tổng hợp cho bản dùng thử' } },
  );
  return batch({
    operation: 'updateReportSource',
    source: {
      id: 'monthly-revenue',
      csv: await readFile(`${reportFixtures}/november.csv`, 'utf8'),
      keyColumn: 'Khu vực',
      valueColumn: 'Doanh thu kỳ này',
      bindings: [{ kind: 'chart', slideId: chartId }, { kind: 'kpi', slideId: kpiId, statId: 'revenue' }, { kind: 'table', slideId: tableId }],
      claim: {
        slideId: chartId, metric: 'Doanh thu', metricEn: 'Revenue', unit: 'triệu đồng', unitEn: 'million VND', previousColumn: 'Doanh thu kỳ trước',
        previousPeriod: 'Tháng 10', currentPeriod: 'Tháng 11', direction: 'increase',
      },
    },
  });
}

export async function buildReportDemo() {
  await mkdir(reportArtifacts, { recursive: true });
  const studio = new Studio(':memory:');
  try {
    const deck = await seedReport(studio);
    await writeFile(`${reportArtifacts}/november.slideforge`, await studio.encodeNative(deck.id));
    const output = await studio.exportDeck({
      deckId: deck.id, expectedRevision: deck.revision, format: 'pptx', includeNotes: true,
    });
    await writeFile(`${reportArtifacts}/november.pptx`, output.bytes);
  } finally {
    studio.close();
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await buildReportDemo();
  console.log(resolve(reportArtifacts, 'november.slideforge'));
}
