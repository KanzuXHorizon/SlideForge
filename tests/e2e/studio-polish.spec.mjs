import { mkdir, writeFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';
import JSZip from 'jszip';

test('edits a table and keeps linked chart values editable in PowerPoint', async ({ page }, testInfo) => {
  const app = await launchStudio('linked-table');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Bảng khảo sát');
    await page.getByLabel('Presentation language').selectOption('vi-VN');
    await page.getByLabel('Presentation name').press('Enter');
    await page.getByText('Template and content groups', { exact: false }).first().click();
    await page.getByLabel('Slide template').selectOption('table-v2');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.getByText('Table data', { exact: true }).click();
    await page.getByLabel('Table column header').fill('Địa điểm');
    await page.getByRole('button', { name: 'Add table row' }).click();
    await page.getByLabel('Table cell 1').fill('Trạm khảo sát');
    await page.getByRole('button', { name: 'Add table column' }).click();
    await page.getByLabel('Table column header').fill('Ghi chú');
    await page.getByLabel('Table cell 1').fill('Đã kiểm tra');
    await page.getByLabel('Slide title').fill('Kết quả khảo sát');
    await page.getByRole('button', { name: 'Save slide' }).click();
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const readDeck = async () => (await page.request.get(`${app.origin}/api/decks/${deckId}`)).json();
    await expect.poll(async () => (await readDeck()).slides[0].visualData?.table.rows).toEqual([['Trạm khảo sát', 'Đã kiểm tra']]);
    await page.getByText('Import chart data', { exact: true }).click();
    await page.getByLabel('First row contains headers').check();
    await page.getByLabel('CSV or TSV data').fill('Khu vực;Đợt 1;Đợt 2\nHà Nội;0;12,5\nHuế;-4,25;');
    await page.getByRole('button', { name: 'Replace data rows' }).click();
    await page.getByText('Table data', { exact: true }).click();
    await page.getByLabel('Use chart data for table').check();
    await expect(page.getByRole('status').filter({ hasText: '2 linked rows' })).toBeVisible();
    await page.getByRole('button', { name: 'Save slide' }).click();
    const preview = page.getByAltText(/^(Slide preview|Xem trước trang chiếu)$/u);
    const svg = async () => (await page.request.get(new URL(await preview.getAttribute('src'), app.origin).href)).text();
    await expect.poll(svg).toMatch(/12,5/u);
    await page.getByLabel('Series to edit').selectOption('1');
    await page.getByLabel('Value 1').fill('18.75');
    const started = performance.now();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect.poll(svg).toMatch(/18,75/u);
    console.log(JSON.stringify({ linkedTableSaveToSvgMs: Math.round(performance.now() - started) }));
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(svg).toMatch(/12,5/u);
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect.poll(svg).toMatch(/18,75/u);
    await page.reload();
    const deck = await readDeck();
    expect(deck.slides[0].visualData.table).toMatchObject({ source: 'chart', rows: [['Trạm khảo sát', 'Đã kiểm tra']] });
    const response = await page.request.post(`${app.origin}/api/export`, {
      headers: { Origin: app.origin }, data: { deckId, expectedRevision: deck.revision, format: 'pptx' },
    });
    expect(response.ok()).toBe(true);
    const bytes = Buffer.from((await response.json()).base64, 'base64');
    await writeFile(testInfo.outputPath('linked-table.pptx'), bytes);
    const pptx = await JSZip.loadAsync(bytes);
    const xml = await pptx.file('ppt/slides/slide1.xml').async('string');
    expect(xml).toMatch(/<a:tbl>[\s\S]*Đợt 2[\s\S]*18,75[\s\S]*<a:t>—<\/a:t>[\s\S]*<\/a:tbl>/u);
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await page.getByText('Dữ liệu bảng', { exact: true }).click();
    await expect(page.getByLabel('Dùng dữ liệu biểu đồ cho bảng')).toBeChecked();
    await preview.evaluate((image) => image.decode());
    await page.screenshot({ path: testInfo.outputPath('table-vi.png') });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(audit.violations.map(({ id }) => id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('table-vi-dark.png') });
    await page.getByLabel('Dùng dữ liệu biểu đồ cho bảng').uncheck();
    await expect(page.getByLabel('Ô trong bảng 1')).toHaveValue('Trạm khảo sát');
    await page.getByRole('button', { name: 'Lưu trang chiếu' }).click();
    await expect.poll(svg).toMatch(/Đã kiểm tra/u);
  } finally {
    await app.close();
  }
});

test('authors named chart series with gaps and exports an editable grouped chart', async ({ page }, testInfo) => {
  const app = await launchStudio('named-series');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('So sánh hai đợt khảo sát');
    await page.getByLabel('Presentation language').selectOption('vi-VN');
    await page.getByLabel('Presentation name').press('Enter');
    await page.getByText('Template and content groups', { exact: false }).first().click();
    await page.getByLabel('Slide template').selectOption('chart_column');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.getByRole('button', { name: 'Add data row' }).click();
    await page.getByLabel('Category 1').fill('Legacy row');
    await page.getByLabel('Value 1').fill('999');
    await page.getByText('Import chart data', { exact: true }).click();
    await page.getByLabel('First row contains headers').check();
    await page.getByLabel('CSV or TSV data').fill('Khu vực;Đợt 1;Đợt 2\nHà Nội;0;12,5\nHuế;-4,25;\nĐà Nẵng;5;0');
    await page.getByRole('button', { name: 'Replace data rows' }).click();
    await page.getByLabel('Series to edit').selectOption('1');
    await expect(page.getByLabel('Value 2')).toHaveValue('');
    await page.getByLabel('Value 1').fill('13.5');
    await page.getByLabel('Slide title').fill('Kết quả hai đợt');
    await page.getByText('Linked KPIs', { exact: true }).click();
    await page.getByRole('button', { name: 'Add linked KPI' }).click();
    await expect(page.getByLabel('KPI label')).toBeFocused();
    await page.getByLabel('KPI label').fill('Tổng đợt 2');
    await page.getByLabel('KPI data source').selectOption({ label: 'Đợt 2' });
    await expect(page.getByRole('status').filter({ hasText: '13,5' })).toBeVisible();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.reload();
    await page.getByLabel('Series to edit').selectOption('1');
    await expect(page.getByLabel('Value 1')).toHaveValue('13.5');
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const deck = await (await page.request.get(`${app.origin}/api/decks/${deckId}`)).json();
    expect(deck.slides[0].visualData).toMatchObject({
      categories: ['Hà Nội', 'Huế', 'Đà Nẵng'],
      series: [{ name: 'Đợt 1', values: [0, -4.25, 5] }, { name: 'Đợt 2', values: [13.5, null, 0] }],
    });
    expect(deck.slides[0].rows).toEqual([{ label: 'Legacy row', value: 999 }]);
    const preview = page.getByAltText(/^(Slide preview|Xem trước trang chiếu)$/u);
    const readSvg = async () => (await page.request.get(new URL(await preview.getAttribute('src'), app.origin).href)).text();
    expect(await readSvg()).toMatch(/Tổng đợt 2: 13,5/u);
    const output = await page.request.post(`${app.origin}/api/export`, {
      headers: { Origin: app.origin }, data: { deckId, expectedRevision: deck.revision, format: 'pptx' },
    });
    expect(output.ok()).toBe(true);
    const pptx = await JSZip.loadAsync(Buffer.from((await output.json()).base64, 'base64'));
    const chart = await pptx.file('ppt/charts/chart1.xml').async('string');
    expect(await pptx.file('ppt/slides/slide1.xml').async('string')).toContain('Tổng đợt 2: 13,5');
    expect(chart).toContain('<c:barDir val="col"/>');
    expect(chart).toContain('Đợt 1');
    expect(chart).toContain('Đợt 2');
    expect(chart).not.toContain('Legacy row');
    const embedded = Object.keys(pptx.files).find((name) => name.endsWith('.xlsx'));
    expect(embedded).toBeDefined();
    const xlsx = await JSZip.loadAsync(await pptx.file(embedded).async('uint8array'));
    const sheet = await xlsx.file('xl/worksheets/sheet1.xml').async('string');
    expect(sheet).toContain('<c r="B2"><v>0</v></c>');
    expect(sheet).toContain('<c r="C4"><v>0</v></c>');
    expect(sheet).toContain('<c r="C3"><v></v></c>');
    expect(chart).toContain('<c:dispBlanksAs val="gap"/>');
    await page.getByLabel('Value 1').fill('9.5');
    const started = performance.now();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect.poll(readSvg).toMatch(/Tổng đợt 2: 9,5/u);
    console.log(JSON.stringify({ savedKpiToSvgMs: Math.round(performance.now() - started) }));
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(readSvg).toMatch(/Tổng đợt 2: 13,5/u);
    await page.getByText('Linked KPIs', { exact: true }).click();
    await page.getByLabel('KPI calculation').selectOption('value');
    await page.getByLabel('KPI category').selectOption({ label: 'Huế' });
    await page.getByLabel('KPI label').fill('Huế đợt 2');
    await expect(page.getByRole('status').filter({ hasText: 'No observation' })).toBeVisible();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect.poll(readSvg).toMatch(/Huế đợt 2: —/u);
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await page.getByText('KPI liên kết', { exact: true }).click();
    await expect(page.getByLabel('Danh mục KPI')).toHaveValue('Huế');
    await page.getByAltText('Xem trước trang chiếu').evaluate((image) => image.decode());
    await page.screenshot({ path: testInfo.outputPath('chart-series-vi.png') });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(audit.violations.map(({ id }) => id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('chart-series-vi-dark.png') });
    await page.getByRole('button', { name: 'Xóa KPI liên kết' }).click();
    await page.getByRole('button', { name: 'Lưu trang chiếu' }).click();
    await expect.poll(readSvg).not.toMatch(/Huế đợt 2:/u);
  } finally {
    await app.close();
  }
});

test('imports chart data as a draft and preserves six exact values through layout and PPTX', async ({ page }, testInfo) => {
  const app = await launchStudio('chart-import');
  try {
    const values = [
      ['Hà Nội', 12.5], ['Huế', -4.25], ['Đà Nẵng', 0], ['Cần Thơ', 8],
      ['Hải Phòng', 3.75], ['Quảng Nam', -1.5],
    ];
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Báo cáo dữ liệu theo khu vực');
    await page.getByLabel('Presentation language').selectOption('vi-VN');
    await page.getByLabel('Presentation name').press('Enter');
    await page.getByText('Template and content groups', { exact: false }).first().click();
    await page.getByLabel('Slide template').selectOption('chart_column');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await page.getByLabel('Tiêu đề trang chiếu').fill('Biến động theo khu vực');
    await page.getByLabel('Nội dung chính').fill('Hà Nội tăng mạnh nhất. Huế và Quảng Nam ghi nhận mức giảm.');
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const readDeck = async () => (await page.request.get(`${app.origin}/api/decks/${deckId}`)).json();
    const original = await readDeck();
    const openImport = page.getByText('Nhập dữ liệu biểu đồ', { exact: true });
    await openImport.click();
    const input = page.getByLabel('Dữ liệu CSV hoặc TSV');
    const stage = page.getByRole('button', { name: 'Thay các dòng dữ liệu' });
    await input.fill('Khu vực\tGiá trị\nHà Nội\t=1+2');
    await page.getByLabel('Dòng đầu là tiêu đề cột').check();
    await expect(page.getByRole('alert')).toContainText('Dòng 2');
    await expect(stage).toBeDisabled();
    const csv = 'Khu vực,Giá trị\r\n"Hà Nội, nhóm ""A""",12.5';
    await page.getByLabel('Tệp CSV hoặc TSV').setInputFiles({ name: 'khu-vuc.csv', mimeType: 'text/csv', buffer: Buffer.from('\uFEFF' + csv) });
    await expect(input).toHaveValue(csv.replaceAll('\r\n', '\n'));
    await expect(stage).toBeEnabled();
    await stage.click();
    await expect(page.getByLabel('Danh mục 1')).toHaveValue('Hà Nội, nhóm "A"');
    await expect(openImport).toBeFocused();
    await page.keyboard.press('Enter');
    await input.fill('Khu vực\tGiá trị\n' + values.map(([label, value]) => `${label}\t${String(value).replace('.', ',')}`).join('\n'));
    await expect(stage).toBeEnabled();
    await stage.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('chart-import-vi-light.png') });
    await stage.click();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Chưa lưu');
    expect((await readDeck()).revision).toBe(original.revision);
    await page.getByRole('button', { name: 'Lưu trang chiếu' }).click();
    const expectedRows = values.map(([label, value]) => ({ label, value }));
    await expect.poll(async () => (await readDeck()).slides[0].rows).toEqual(expectedRows);
    await page.locator('summary').filter({ hasText: 'Biến thể bố cục' }).click();
    const revisionBeforePreview = (await readDeck()).revision;
    await page.getByRole('button', { name: 'Xem trước các bố cục thay thế' }).click();
    const variants = page.getByRole('list', { name: 'Xem trước các bố cục thay thế' });
    await expect(variants.getByRole('img')).toHaveCount(3);
    expect((await readDeck()).revision).toBe(revisionBeforePreview);
    await page.getByRole('button', { name: 'Chia cột trái', exact: true }).click();
    await expect.poll(async () => (await readDeck()).slides[0].layout).toBe('split-left');
    await page.reload();
    expect((await readDeck()).slides[0].rows).toEqual(expectedRows);
    const svg = page.getByAltText('Xem trước trang chiếu');
    await svg.evaluate((image) => image.decode());
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(audit.violations.map(({ id }) => id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('chart-import-vi-dark.png') });
    const deck = await readDeck();
    const response = await page.request.post(`${app.origin}/api/export`, {
      headers: { Origin: app.origin }, data: { deckId, expectedRevision: deck.revision, format: 'pptx' },
    });
    expect(response.ok()).toBe(true);
    const pptx = await JSZip.loadAsync(Buffer.from((await response.json()).base64, 'base64'));
    const chart = await pptx.file('ppt/charts/chart1.xml').async('string');
    expect(chart).toContain('<c:barDir val="col"/>');
    for (const [label, value] of values) {
      expect(chart).toContain(`<c:v>${label}</c:v>`);
      expect(chart).toContain(`<c:v>${value}</c:v>`);
    }
    const embedded = Object.keys(pptx.files).find((name) => name.startsWith('ppt/embeddings/') && name.endsWith('.xlsx'));
    expect(embedded).toBeTruthy();
    const workbook = await JSZip.loadAsync(await pptx.file(embedded).async('uint8array'));
    const sheet = await workbook.file('xl/worksheets/sheet1.xml').async('string');
    for (const [index, [, value]] of values.entries()) {
      expect(sheet).toMatch(new RegExp(`<c r="B${index + 2}"[^>]*><v>${String(value).replace('.', '\\.')}<\\/v>`));
    }
  } finally {
    await app.close();
  }
});

test('Studio inserts a local image, previews a crop and replaces the image in its saved frame', async ({ page }, testInfo) => {
  const app = await launchStudio('studio-local-image');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Local image review');
    await page.getByLabel('Presentation name').press('Enter');
    await page.getByText('Shapes and images', { exact: true }).click();
    const input = page.getByLabel('Image file');
    const insert = page.getByRole('button', { name: 'Insert image' });
    const preview = page.getByAltText('Slide preview');
    const initialSource = await preview.getAttribute('src');
    await input.setInputFiles({ name: 'unsupported.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await insert.click();
    await expect(page.getByRole('alert')).toContainText('Image type is unsupported.');
    await expect(preview).toHaveAttribute('src', initialSource);

    const image = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 96;
      const context = canvas.getContext('2d');
      context.fillStyle = '#dbeafe';
      context.fillRect(0, 0, 160, 96);
      context.fillStyle = '#155b98';
      context.fillRect(24, 24, 112, 48);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await input.setInputFiles({ name: 'local-review.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    await insert.click();
    await expect(page.getByLabel('Selected shape').locator('option:checked')).toHaveText('1. Image');
    await expect(page.getByRole('alert')).toHaveCount(0);
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const getDeck = async () => (await page.request.get(`${app.origin}/api/decks/${deckId}`)).json();
    const saved = await getDeck();
    const [asset] = saved.assets;
    expect(asset).toMatchObject({ mime: 'image/png', width: 160, height: 96, provenance: 'user-local' });
    expect(saved.slides[0].shapes[0]).toMatchObject({ shape: 'image', assetSha256: asset.sha256 });
    await expect(preview).not.toHaveAttribute('src', initialSource);
    await page.reload();
    const rendered = await (await page.request.get(new URL(await preview.getAttribute('src'), app.origin).href)).text();
    expect(rendered).toContain(`data:image/png;base64,${image}`);
    await preview.evaluate((element) => element.decode());
    await page.screenshot({ path: testInfo.outputPath('studio-local-image.png') });
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(async () => (await getDeck()).slides[0].shapes ?? []).toEqual([]);
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect.poll(async () => (await getDeck()).slides[0].shapes?.[0]?.assetSha256).toBe(asset.sha256);
    await page.getByText('Shapes and images', { exact: true }).click();
    await page.getByLabel('Left crop (%)').fill('25');
    await page.getByLabel('Right crop (%)').fill('75');
    await expect(page.getByRole('button', { name: 'Preview crop' })).toBeDisabled();
    await expect(page.getByText('Leave a visible area in the image.')).toBeVisible();
    await page.getByLabel('Right crop (%)').fill('0');
    const savedRevision = (await getDeck()).revision;
    await page.getByRole('button', { name: 'Preview crop' }).click();
    const cropPreview = page.getByAltText('Crop preview', { exact: true });
    await expect(cropPreview).toBeVisible();
    expect(decodeURIComponent(await cropPreview.getAttribute('src'))).toContain('clip-path="url(#crop-');
    expect((await getDeck()).revision).toBe(savedRevision);
    await page.getByLabel('Alternative text').fill('Kết quả <thử nghiệm>');
    await page.getByRole('button', { name: 'Save image' }).click();
    await expect.poll(async () => (await getDeck()).slides[0].shapes[0]).toMatchObject({
      crop: { x: 0.25, y: 0, width: 0.75, height: 1 }, alt: 'Kết quả <thử nghiệm>',
    });
    await expect(preview).toHaveAccessibleDescription('Kết quả <thử nghiệm>');
    await page.getByLabel('Replacement image file').setInputFiles({
      name: 'replacement.svg', mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="96"><rect width="160" height="96" fill="#92571c"/></svg>'),
    });
    await page.getByRole('button', { name: 'Replace image' }).click();
    await expect.poll(async () => (await getDeck()).slides[0].shapes[0].assetSha256).not.toBe(asset.sha256);
    const replacement = (await getDeck()).slides[0].shapes[0];
    expect(replacement).toMatchObject({
      id: saved.slides[0].shapes[0].id, geometry: saved.slides[0].shapes[0].geometry,
      crop: { x: 0.25, y: 0, width: 0.75, height: 1 }, alt: 'Kết quả <thử nghiệm>',
    });
    const readImageHash = async () => (await getDeck()).slides[0].shapes[0].assetSha256;
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(readImageHash).toBe(asset.sha256);
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect.poll(readImageHash).toBe(replacement.assetSha256);
    await page.reload();
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await page.getByText('Hình dạng và ảnh', { exact: true }).click();
    await expect(page.getByLabel('Tệp hình ảnh')).toBeVisible();
    await expect(page.getByLabel('Cắt bên trái (%)')).toHaveValue('25');
    await page.getByLabel('Cắt bên trái (%)').focus();
    await page.screenshot({ path: testInfo.outputPath('studio-image-crop-vi.png') });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Cắt phía trên (%)')).toBeFocused();
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('studio-image-crop-vi-dark.png') });
    await page.getByRole('button', { name: 'Bỏ vùng cắt' }).click();
    await expect(page.getByLabel('Cắt bên trái (%)')).toHaveValue('0');
    await page.getByRole('button', { name: 'Lưu ảnh' }).click();
    await expect.poll(async () => (await getDeck()).slides[0].shapes[0].crop).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  } finally {
    await app.close();
  }
});

test('studio polish UX workflows support live themes, split layouts, template search, critique preflight, Ctrl+K, and WCAG AA', async ({ page }) => {
  const app = await launchStudio('studio-polish');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);

    await page.getByLabel('Presentation name').fill('Studio Polish Audit');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await expect(page.getByLabel('Slide title')).toBeVisible();

    await page.getByLabel('Slide title').fill('Regional Variance Study');
    await page.getByLabel('Slide body').fill('Comparing observed cohort gains across test sites.');
    await page.getByRole('button', { name: 'Add data row' }).click();
    await page.getByLabel('Category 1').fill('Hà Nội');
    await page.getByLabel('Value 1').fill('42');
    await page.getByRole('button', { name: 'Add data row' }).click();
    await page.getByLabel('Category 2').fill('Đà Nẵng');
    await page.getByLabel('Value 2').fill('28');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');

    const thumbnail = page.locator('.thumbnail[aria-current]');
    const bounds = await thumbnail.boundingBox();
    const caption = await thumbnail.locator('span').boundingBox();
    expect(caption.y + caption.height).toBeLessThan(bounds.y + bounds.height - 2);

    await page.locator('summary', { hasText: 'Design theme' }).click();
    const darkThemeBtn = page.getByRole('button', { name: /Dark Professional/i });
    await expect(darkThemeBtn).toBeVisible();
    await darkThemeBtn.click();
    await expect(darkThemeBtn).toHaveAttribute('aria-pressed', 'true');

    const splitBtn = page.getByRole('button', { name: 'Split left' });
    await expect(splitBtn).toHaveCount(0);

    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Column');
    await page.getByLabel('Slide template').selectOption('chart_column');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    const preview = page.getByAltText('Slide preview');
    const initialUrl = await preview.getAttribute('src');
    const initialSvg = await (await page.request.get(new URL(initialUrl, app.origin).href)).text();
    await splitBtn.click();
    await expect(splitBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(preview).not.toHaveAttribute('src', initialUrl);
    const splitSvg = await (await page.request.get(new URL(await preview.getAttribute('src'), app.origin).href)).text();
    expect(initialSvg).toContain('<svg');
    expect(splitSvg).toContain('<svg');
    expect(splitSvg).not.toBe(initialSvg);

    const deckIdBeforePreview = new URL(page.url()).pathname.split('/').at(-1);
    const revBeforePreview = (await (await page.request.get(`${app.origin}/api/decks/${deckIdBeforePreview}`)).json()).revision;
    await page.getByRole('button', { name: 'Preview layout alternatives' }).click();
    const previewList = page.getByRole('list', { name: 'Preview layout alternatives' });
    await expect(previewList).toBeVisible();
    await expect(previewList.locator('img')).toHaveCount(3);
    const revAfterPreview = (await (await page.request.get(`${app.origin}/api/decks/${deckIdBeforePreview}`)).json()).revision;
    expect(revAfterPreview).toBe(revBeforePreview);
    await previewList.getByRole('listitem').filter({ hasText: 'Split right' }).getByRole('button', { name: 'Apply layout' }).click();
    await expect(page.getByRole('button', { name: 'Split right', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await page.locator('summary', { hasText: 'Brand Kit & Slide Master' }).click();
    await page.getByLabel('Organization').fill('FPT Research Lab');
    await page.getByLabel('Footer left').fill('FPT University');
    await page.getByRole('checkbox', { name: 'Show slide numbers' }).check();
    await page.getByRole('button', { name: 'Save brand & master' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.reload();
    await page.locator('summary', { hasText: 'Design theme' }).click();
    await page.locator('summary', { hasText: 'Brand Kit & Slide Master' }).click();
    await expect(page.getByLabel('Organization')).toHaveValue('FPT Research Lab');
    await expect(page.getByLabel('Footer left')).toHaveValue('FPT University');
    await expect(page.getByRole('checkbox', { name: 'Show slide numbers' })).toBeChecked();

    await page.locator('summary', { hasText: 'Design critique & preflight' }).click();
    await expect(page.getByText('Design review pending')).toBeVisible();
    await expect(page.getByText('Technical checks passed')).toBeVisible();
    await expect(splitBtn).toHaveCount(1);
    await expect(page.getByText(/\/100|Ready to present/i)).toHaveCount(0);
    await page.route('**/preflight', (route) => route.abort(), { times: 1 });
    await page.getByRole('button', { name: 'Refresh audit' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Unable to load the audit' })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh audit' }).click();
    await expect(page.getByText('Technical checks passed')).toBeVisible();
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const localizedAudit = await page.request.get(`${app.origin}/api/decks/${deckId}/preflight?locale=vi-VN`);
    expect(localizedAudit.ok()).toBe(true);
    const report = await localizedAudit.json();
    expect(report).toMatchObject({ ready: false, designReview: 'heuristic-unreviewed' });
    expect(report.slideCritiques[0].critique.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'TRANSLATION_FALLBACK', severity: 'error' }),
      expect.objectContaining({ code: 'VISUAL_LOCALIZATION_REVIEW', severity: 'warning' }),
    ]));
    await mkdir('artifacts/polish/studio-smoke', { recursive: true });
    await page.getByText('Design review pending').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/polish/studio-smoke/preflight-en.png' });

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    await page.getByPlaceholder('Search commands…').fill('Editorial');
    const editorialBtn = dialog.getByRole('button', { name: /Theme: Editorial Premium/i });
    await expect(editorialBtn).toBeVisible();
    const darkPreviewUrl = await preview.getAttribute('src');
    await editorialBtn.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: /Editorial Premium/i })).toHaveAttribute('aria-pressed', 'true');
    await expect(preview).not.toHaveAttribute('src', darkPreviewUrl);
    await preview.evaluate((image) => image.decode());
    await expect(page.getByText('Running audit…')).toHaveCount(0);

    await page.screenshot({ path: 'artifacts/polish/studio-smoke/studio-editor.png' });

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(a11y.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);

    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await expect(page.getByText('Chờ đánh giá thiết kế')).toBeVisible();
    await page.getByText('Chờ đánh giá thiết kế').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/polish/studio-smoke/preflight-vi.png' });
  } finally {
    await app.close();
  }
});

test('Studio authors and revises a labeled decision graph using the saved slide command', async ({ page }) => {
  const app = await launchStudio('studio-flowchart');
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Decision workflow');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.getByLabel('Slide title').fill('Route a draft');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Flowchart');
    await page.getByLabel('Slide template').selectOption('flow_chart');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await page.locator('summary', { hasText: 'Flowchart data' }).click({ timeout: 3500 });

    for (const [index, name, role] of [[1, 'Fits?', 'decision'], [2, 'Review', 'end'], [3, 'Reflow', 'step']]) {
      await page.getByRole('button', { name: 'Add node' }).click();
      const node = page.getByRole('group', { name: `Node ${index}`, exact: true });
      await node.getByLabel('Label', { exact: true }).fill(name);
      await node.getByRole('combobox', { name: 'Role', exact: true }).selectOption(role);
    }
    for (const [index, destination, label] of [[1, 'Review', 'Pass'], [2, 'Reflow', 'Overflow']]) {
      await page.getByRole('button', { name: 'Add connection' }).click();
      const edge = page.getByRole('group', { name: `Connection ${index}`, exact: true });
      await edge.getByRole('combobox', { name: 'From', exact: true }).selectOption({ label: 'Fits?' });
      await edge.getByRole('combobox', { name: 'To', exact: true }).selectOption({ label: destination });
      await edge.getByLabel('Label', { exact: true }).fill(label);
    }
    await expect(page.getByRole('button', { name: 'New slide' })).toBeDisabled();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    const svg = async () => {
      const src = await page.getByAltText('Slide preview').getAttribute('src');
      return (await page.request.get(new URL(src, page.url()).href)).text();
    };
    expect(await svg()).toContain('>Overflow</text>');
    await page.reload();
    await page.locator('summary', { hasText: 'Flowchart data' }).click();
    const branch = page.getByRole('group', { name: 'Connection 2', exact: true }).getByLabel('Label', { exact: true });
    await expect(branch).toHaveValue('Overflow');
    await branch.fill('Needs reflow');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    expect(await svg()).toContain('>Needs reflow</text>');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(svg).toContain('>Overflow</text>');
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect.poll(svg).toContain('>Needs reflow</text>');
    await page.locator('summary', { hasText: 'Flowchart data' }).click();
    await branch.scrollIntoViewIfNeeded();
    await branch.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('group', { name: 'Connection 2', exact: true })
      .getByRole('button', { name: 'Remove connection' })).toBeFocused();
    await mkdir('artifacts/polish/flowchart-studio', { recursive: true });
    await page.screenshot({ path: 'artifacts/polish/flowchart-studio/editor-en.png' });
    const a11y = await new AxeBuilder({ page }).include('.flowchart-record')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(a11y.violations).toEqual([]);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.getByLabel('Interface language').selectOption('vi-VN');
    const vnBranch = page.getByRole('group', { name: 'Kết nối 2', exact: true });
    await expect(vnBranch.getByLabel('Nhãn', { exact: true })).toHaveValue('Needs reflow');
    await vnBranch.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/polish/flowchart-studio/editor-vi.png' });

    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const deckUrl = `${app.origin}/api/decks/${deckId}`;
    const latest = await (await page.request.get(deckUrl)).json();
    const newerEdit = await page.request.post(`${app.origin}/api/commands`, {
      headers: { Origin: app.origin },
      data: {
        operation: 'batch_commands', deckId, expectedRevision: latest.revision, requestId: 'concurrent-flowchart',
        commands: [{ operation: 'renameDeck', title: 'Newer title' }],
      },
    });
    expect(newerEdit.ok()).toBe(true);
    const label = vnBranch.getByLabel('Nhãn', { exact: true });
    await label.fill('Draft on old revision');
    await page.getByRole('button', { name: 'Lưu trang chiếu' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Keep your edits' })).toBeVisible();
    await expect(label).toHaveValue('Draft on old revision');
    const saved = await (await page.request.get(deckUrl)).json();
    expect(saved.slides[0].visualData.diagram.edges[1].label).toBe('Needs reflow');
  } finally {
    await app.close();
  }
});

test('Studio records explicit Venn membership and keeps full labels after reload', async ({ page }) => {
  const app = await launchStudio('studio-venn');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Evidence membership');
    await page.getByRole('button', { name: 'New presentation' }).click();
    const panel = page.locator('summary', { hasText: 'Template and content groups' });
    await panel.click();
    await page.getByPlaceholder('Search templates').fill('Venn');
    await page.getByLabel('Slide template').selectOption('vennDiagram');
    for (const [index, title] of [[1, 'Field trial quality assurance'], [2, 'Independent records review']]) {
      await page.getByRole('button', { name: 'Add group' }).click();
      await page.getByLabel(`Group ${index} heading`).fill(title);
    }
    await page.getByRole('button', { name: 'Add intersection' }).click();
    await page.getByLabel('Shared membership label').fill('Documented samples checked by both teams');
    const apply = page.getByRole('button', { name: 'Apply template' });
    await expect(apply).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Field trial quality assurance' }).check();
    await page.getByRole('checkbox', { name: 'Independent records review' }).check();
    await apply.click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.reload();
    await panel.click();
    await expect(page.getByLabel('Shared membership label')).toHaveValue('Documented samples checked by both teams');
    await expect(page.getByRole('checkbox', { name: 'Field trial quality assurance' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Independent records review' })).toBeChecked();
    const src = await page.getByAltText('Slide preview').getAttribute('src');
    const svg = await (await page.request.get(new URL(src, page.url()).href)).text();
    expect(svg).toContain('<ellipse');
    expect(svg).toContain('Documented samples checked by both teams');
  } finally {
    await app.close();
  }
});

test('Studio edits a bilingual pair and diagnoses missing authored copy', async ({ page }) => {
  const app = await launchStudio('studio-bilingual');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Field notes in two languages');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Bilingual');
    await page.getByLabel('Slide template').selectOption('bilingual');
    await page.getByRole('button', { name: 'Apply template' }).click();
    const details = page.locator('summary', { hasText: 'Bilingual content' });
    await details.click();
    const first = page.getByRole('group', { name: 'First column' });
    const second = page.getByRole('group', { name: 'Second column' });
    await first.getByLabel('Column heading').fill('Measured field observations');
    await first.getByLabel('Column text').fill('Two sites verified the records.');
    const save = page.getByRole('button', { name: 'Save slide' });
    await save.click();
    const deckId = new URL(page.url()).pathname.split('/').at(-1);
    const incomplete = page.getByRole('list', { name: 'Slide findings' })
      .getByText(/This bilingual layout needs content labeled as English and Vietnamese/);
    await page.locator('summary', { hasText: 'Design critique & preflight' }).click();
    await expect(incomplete).toBeVisible();
    await details.click();
    await second.getByLabel('Column heading').fill('Quan sát thực địa đã đo');
    await second.getByLabel('Column text').fill('Hai địa điểm đã kiểm chứng hồ sơ.');
    await save.click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.reload();
    await details.click();
    await expect(first.getByLabel('Column heading')).toHaveValue('Measured field observations');
    await expect(second.getByLabel('Column text')).toHaveValue('Hai địa điểm đã kiểm chứng hồ sơ.');
    const report = await (await page.request.get(`${app.origin}/api/decks/${deckId}/preflight`)).json();
    expect(report.slideCritiques[0].critique.issues.map(({ code }) => code)).not.toContain('INCOMPLETE_BILINGUAL_COPY');
    const src = await page.getByAltText('Slide preview').getAttribute('src');
    const svg = await (await page.request.get(new URL(src, page.url()).href)).text();
    expect(svg).toContain('Measured field observations');
    expect(svg).toContain('Quan sát thực địa đã đo');
  } finally {
    await app.close();
  }
});

test('Studio persists line labels and a reference and can remove the reference', async ({ page }) => {
  const app = await launchStudio('studio-line-annotations');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Measurement trend');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Line Chart');
    await page.getByLabel('Slide template').selectOption('chart_line');
    await page.getByRole('button', { name: 'Apply template' }).click();
    for (const [index, label, value] of [[1, '2025', '12'], [2, '2026', '18']]) {
      await page.getByRole('button', { name: 'Add data row' }).click();
      await page.getByLabel(`Category ${index}`).fill(label);
      await page.getByLabel(`Value ${index}`).fill(value);
    }
    const section = page.locator('summary', { hasText: 'Line chart labels and reference' });
    await section.click();
    await page.getByRole('checkbox', { name: 'Show endpoint labels' }).check();
    await page.getByRole('checkbox', { name: 'Show reference line' }).check();
    await page.getByLabel('Reference label').fill('Review threshold');
    await page.getByLabel('Reference value').fill('15');
    const save = page.getByRole('button', { name: 'Save slide' });
    const read = async () => {
      const src = await page.getByAltText('Slide preview').getAttribute('src');
      return (await page.request.get(new URL(src, page.url()).href)).text();
    };
    await save.click();
    await expect.poll(read).toContain('Review threshold · 15');
    expect(await read()).toContain('Value · 18');
    await page.reload();
    await section.click();
    await expect(page.getByLabel('Reference value')).toHaveValue('15');
    await page.getByRole('checkbox', { name: 'Show reference line' }).uncheck();
    await save.click();
    await expect.poll(read).not.toContain('Review threshold');
    expect(await read()).toContain('Value · 18');
  } finally {
    await app.close();
  }
});

test('Studio authors a computed subtotal and named closing balance in a waterfall', async ({ page }) => {
  const app = await launchStudio('studio-waterfall');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Funding bridge');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Waterfall');
    await page.getByLabel('Slide template').selectOption('chart_waterfall');
    await page.getByRole('button', { name: 'Apply template' }).click();
    for (const [number, kind, label, value] of [
      [1, 'opening', 'Opening', '100'], [2, 'change', 'Intake', '20'],
      [3, 'subtotal', 'Midpoint'], [4, 'change', 'Spent', '-10'], [5, 'total', 'Closing'],
    ]) {
      await page.getByRole('button', { name: 'Add stage' }).click();
      const row = page.getByRole('group', { name: `Stage ${number}` });
      await row.getByLabel('Stage label').fill(label);
      await row.getByRole('combobox', { name: 'Stage type' }).selectOption(kind);
      if (value !== undefined) await row.getByLabel('Value', { exact: true }).fill(value);
      else await expect(row.getByText('Calculated from preceding stages')).toBeVisible();
    }
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.reload();
    await expect(page.getByRole('group', { name: 'Stage 3' }).getByRole('combobox')).toHaveValue('subtotal');
    await expect(page.getByRole('group', { name: 'Stage 5' }).getByRole('combobox')).toHaveValue('total');
    const src = await page.getByAltText('Slide preview').getAttribute('src');
    const svg = await (await page.request.get(new URL(src, page.url()).href)).text();
    for (const label of ['120', 'Midpoint', '110', 'Closing']) expect(svg).toContain(`>${label}</text>`);
    await page.getByRole('group', { name: 'Stage 2' }).getByLabel('Value', { exact: true }).fill('25');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    const nextSrc = await page.getByAltText('Slide preview').getAttribute('src');
    const updated = await (await page.request.get(new URL(nextSrc, page.url()).href)).text();
    for (const label of ['125', '115']) expect(updated).toContain(`>${label}</text>`);
  } finally {
    await app.close();
  }
});
