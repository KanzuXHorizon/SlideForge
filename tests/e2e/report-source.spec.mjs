import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import JSZip from 'jszip';
import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

const reportArtifacts = 'artifacts/report-demo';
const reportFixtures = 'fixtures/public/report-demo';

test('report preview lists dependent KPI names and values before saving', async ({ page }) => {
  const studio = await launchStudio('report-dependent-kpis');
  try {
    await page.goto(studio.origin);
    const execute = async (data) => {
      const result = await page.request.post(studio.origin + '/api/commands', { data, headers: { Origin: studio.origin } });
      expect(result.ok(), await result.text()).toBe(true);
      return result.json();
    };
    let deck = await execute({ operation: 'createDeck', title: 'Monthly data', requestId: randomUUID() });
    const slideId = deck.slides[0].id;
    const batch = (...commands) => execute({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: randomUUID(), commands,
    });
    deck = await batch(
      { operation: 'switchTemplate', slideId, template: { id: 'chart_column' } },
      { operation: 'updateText', slideId, title: 'Regional revenue', body: '' },
      { operation: 'linkStatistic', slideId, statId: 'total', label: 'Revenue total', mode: 'sum' },
      { operation: 'linkStatistic', slideId, statId: 'average', label: 'Average revenue', mode: 'avg' },
    );
    deck = await batch({ operation: 'updateReportSource', source: {
      id: 'sales', csv: 'Region,Revenue\nHue,6\nHanoi,12', keyColumn: 'Region', valueColumn: 'Revenue',
      bindings: [{ kind: 'chart', slideId }],
    } });
    await page.goto(studio.origin + '/deck/' + deck.id);
    await page.getByRole('button', { name: 'Report data', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Report data' });
    await dialog.getByLabel('UTF-8 data file').setInputFiles({
      name: 'following-month.csv', mimeType: 'text/csv', buffer: Buffer.from('Region,Revenue\nHue,0\nHanoi,4'),
    });
    await dialog.getByRole('button', { name: 'Preview report changes' }).click();
    const impacts = dialog.locator('.report-impact');
    await expect(impacts).toHaveCount(3);
    const total = impacts.filter({ hasText: 'Revenue total · Uses the same rows' });
    await expect(total.locator('p')).toHaveText(['18', '4']);
    const average = impacts.filter({ hasText: 'Average revenue · Uses the same rows' });
    await expect(average.locator('p')).toHaveText(['9', '2']);
    await dialog.screenshot({ path: `${reportArtifacts}/dependent-preview.png` });
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.reload();
    await expect(page.getByLabel('Value 1')).toHaveValue('6');
  } finally {
    await studio.close();
  }
});

test('from a November report to a reviewed and editable December PowerPoint', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(9000);
  const studio = await launchStudio('monthly-report');
  try {
    await page.goto(studio.origin);
    await page.getByText('Import presentation', { exact: true }).click();
    await page.getByLabel('Presentation file').setInputFiles(`${reportArtifacts}/november.slideforge`);
    await page.getByRole('button', { name: 'Import file' }).click();
    await page.getByRole('link', { name: 'Open imported presentation' }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('Doanh thu tăng');
    const november = page.url();
    const canvas = page.getByRole('img', { name: 'Slide preview', exact: true });
    const capture = async (file) => {
      await expect.poll(() => canvas.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
      await canvas.screenshot({ path: `${reportArtifacts}/${file}.png` });
    };
    await capture('november-chart');
    const toSlide = async (title) => {
      await page.getByRole('navigation', { name: 'Slides' }).getByRole('button', { name: new RegExp(title, 'u') }).click();
      await expect(page.getByLabel('Slide title')).toHaveValue(title);
    };
    await toSlide('Tổng doanh thu');
    await capture('november-kpi');
    await toSlide('Chi tiết theo khu vực');
    await capture('november-table');
    await toSlide('Doanh thu tăng');
    await page.getByRole('button', { name: 'Report data', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Report data' });
    await dialog.getByLabel('New period presentation name').fill('Báo cáo doanh thu tháng 12');
    await dialog.getByRole('button', { name: 'Make a period copy' }).click();
    await expect(page.getByRole('heading', { name: 'Báo cáo doanh thu tháng 12' })).toBeVisible();
    const december = page.url();
    expect(december).not.toBe(november);
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await page.getByRole('button', { name: 'Dữ liệu báo cáo', exact: true }).click();
    const report = page.getByRole('dialog', { name: 'Dữ liệu báo cáo' });
    const receivedAt = performance.now();
    await report.getByLabel('Tệp dữ liệu UTF-8').setInputFiles(`${reportFixtures}/december.csv`);
    await report.getByLabel('Kỳ trước', { exact: true }).fill('Tháng 11');
    await report.getByLabel('Kỳ này', { exact: true }).fill('Tháng 12');
    await report.getByRole('button', { name: 'Xem trước thay đổi báo cáo' }).click();
    await expect(report.locator('.report-impact')).toHaveCount(3);
    await expect(report.locator('.report-impact').nth(1)).toContainText('120');
    await expect(report.locator('.report-impact').nth(1)).toContainText('90');
    await expect(report.getByText('Kết luận mâu thuẫn với dữ liệu', { exact: true })).toBeVisible();
    await report.getByRole('heading', { name: 'Trang chiếu và đối tượng bị ảnh hưởng' }).evaluate((heading) => heading.scrollIntoView({ block: 'start' }));
    await report.screenshot({ path: `${reportArtifacts}/december-preview.png` });
    await report.getByRole('button', { name: 'Áp dụng và lưu dữ liệu báo cáo' }).click();
    await expect(report.getByRole('button', { name: 'Dùng tiêu đề đề xuất · Tiếng Việt' })).toBeVisible();
    await report.locator('.report-review').screenshot({ path: `${reportArtifacts}/december-conclusion.png` });
    await report.getByRole('button', { name: 'Đóng', exact: true }).click();
    await page.getByLabel('Ngôn ngữ giao diện').selectOption('en-US');
    await page.locator('summary', { hasText: /^Export$/u }).click();
    await expect(page.getByRole('button', { name: 'Download export' })).toBeDisabled();
    await page.getByRole('button', { name: 'Review conclusions' }).click();
    await expect(dialog.getByText('Revenue decreased: 120 → 90 million VND')).toBeVisible();
    await dialog.getByRole('button', { name: 'Use suggested title · Tiếng Việt' }).click();
    await expect(dialog.getByText('Matches the data', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    const corrected = 'Doanh thu giảm: 120 → 90 triệu đồng';
    await expect(page.getByLabel('Slide title')).toHaveValue(corrected);
    await page.goto(november);
    await expect(page.getByLabel('Slide title')).toHaveValue('Doanh thu tăng');
    await page.goto(december);
    await expect(page.getByLabel('Slide title')).toHaveValue(corrected);
    await capture('december-chart');
    for (let index = 2; index <= 3; index++) {
      await toSlide(index === 2 ? 'Tổng doanh thu' : 'Chi tiết theo khu vực');
      await capture(`december-slide-${index}`);
    }
    await page.locator('summary', { hasText: /^Export$/u }).click();
    await page.getByLabel('Include speaker notes').check();
    const exportDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download export' }).click();
    await copyFile(await (await exportDownload).path(), `${reportArtifacts}/december.pptx`);
    const reportDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download fidelity report' }).click();
    await copyFile(await (await reportDownload).path(), `${reportArtifacts}/december-fidelity.json`);

    const pptx = await JSZip.loadAsync(await readFile(`${reportArtifacts}/december.pptx`));
    const chart = await pptx.file('ppt/charts/chart1.xml').async('string');
    for (const value of [40, 0, 50]) expect(chart).toContain(`<c:v>${value}</c:v>`);
    const embedded = Object.keys(pptx.files).find((name) => /^ppt\/embeddings\/.*\.xlsx$/u.test(name));
    expect(embedded).toBeTruthy();
    const workbook = await JSZip.loadAsync(await pptx.file(embedded).async('uint8array'));
    const worksheet = await workbook.file('xl/worksheets/sheet1.xml').async('string');
    for (const value of [40, 0, 50]) expect(worksheet).toContain(`<v>${value}</v>`);
    expect(await pptx.file('ppt/slides/slide1.xml').async('string')).toContain(corrected);
    expect(await pptx.file('ppt/slides/slide2.xml').async('string')).toContain('90');
    expect(await pptx.file('ppt/slides/slide3.xml').async('string')).toContain('Cần Thơ');
    expect(await pptx.file('ppt/notesSlides/notesSlide1.xml').async('string')).toContain('Ghi chú nội bộ');
    const fidelity = JSON.parse(await readFile(`${reportArtifacts}/december-fidelity.json`, 'utf8'));
    expect(fidelity.notesIncluded).toBe(true);
    expect(fidelity.slides).toHaveLength(3);
    await writeFile(`${reportArtifacts}/synthetic-rehearsal.json`, JSON.stringify({
      mode: 'synthetic browser rehearsal', timeToCheckedPptxMs: Math.round(performance.now() - receivedAt),
      dataObjectManualEdits: 0, titleApprovals: 1, explicitPeriodLabelEdits: 2, verifiedSlides: 3,
      baselineMinutes: null, participants: 0, returnedNextPeriod: null,
    }, null, 2));
    await page.goto(december);
    await page.getByRole('button', { name: 'Report data', exact: true }).click();
    const longTitle = 'Doanh thu giảm từ 120 xuống còn 90 triệu đồng trong kỳ báo cáo tháng 12';
    await dialog.getByLabel('Write a corrected title').fill(longTitle);
    await dialog.getByRole('button', { name: 'Save corrected title' }).click();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue(longTitle);
    await capture('december-long-title');
  } finally {
    await studio.close();
  }
});
