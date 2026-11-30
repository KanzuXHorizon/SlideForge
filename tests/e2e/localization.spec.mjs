import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

test('Vietnamese UI persists and a manual translation can be approved and presented', async ({ page }) => {
  const app = await launchStudio('vi');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Office survey');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.getByLabel('Slide title').fill('Office survey');
    await page.getByLabel('Slide body').fill('The survey produced 24 responses.');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    mkdirSync('artifacts/localization', { recursive: true });
    await page.screenshot({ path: 'artifacts/localization/editor-en.png' });

    await page.getByLabel('Interface language').selectOption('vi-VN');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
    await page.getByText('Bản dịch', { exact: true }).click();
    await page.getByLabel('Tiêu đề bản dịch').fill('Khảo sát tại văn phòng');
    await page.getByLabel('Nội dung bản dịch').fill('Khảo sát thu được 24 phản hồi.');
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu');
    await page.getByText('Bản dịch', { exact: true }).click();
    await expect(page.getByText('Bản nháp', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Tiêu đề bản dịch')).toHaveValue('Khảo sát tại văn phòng');
    await page.getByRole('button', { name: 'Duyệt bản dịch' }).click();
    const preview = page.getByRole('img', { name: 'Xem trước trang chiếu' });
    await expect(preview).toHaveAttribute('src', /locale=vi-VN/);
    const url = new URL(await preview.getAttribute('src'), page.url());
    const render = await (await page.request.get(url.href)).text();
    expect(render).toContain('Khảo sát tại văn phòng');
    expect(render).toContain('24 phản hồi');
    await page.screenshot({ path: 'artifacts/localization/editor-vi.png' });
    await page.getByRole('link', { name: 'Trình chiếu', exact: true }).click();
    const presentedImg = page.getByRole('img', { name: 'Trang chiếu 1' });
    await expect(presentedImg).toBeVisible();
    const presentedSrc = new URL(await presentedImg.getAttribute('src'), page.url());
    const presentedSvg = await (await page.request.get(presentedSrc.href)).text();
    expect(presentedSvg).toContain('Khảo sát tại văn phòng');
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
    await expect(page.getByLabel('Tiêu đề trang chiếu')).toHaveValue('Office survey');
  } finally {
    await app.close();
  }
});
