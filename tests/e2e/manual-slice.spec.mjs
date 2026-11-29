import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, channel: process.env.SLIDEFORGE_BROWSER_CHANNEL || undefined });

test('create, edit semantic text and chart data, reopen and present', async ({ page }) => {
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  const dir = mkdtempSync(join(tmpdir(), 'slideforge-e2e-'));
  const child = spawn(process.execPath, ['apps/server/dist/index.js'], {
    env: { ...process.env, SLIDEFORGE_DB: join(dir, 'studio.sqlite'), SLIDEFORGE_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const [address] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(([code]) => { throw new Error(`Server exited: ${code}`); }),
    ]);
    await page.goto(String(address).trim());
    await expect.poll(async () => browserErrors.length || await page.getByLabel('Presentation name').count()).toBeGreaterThan(0);
    expect(browserErrors).toEqual([]);
    await page.getByLabel('Presentation name').fill('Field study');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.getByLabel('Slide title').fill('Kết quả thực địa');
    await page.getByLabel('Slide body').fill('So sánh mẫu tại hai địa điểm.');
    await page.getByRole('button', { name: 'Add data row' }).click();
    await page.getByLabel('Category 1').fill('Hà Nội');
    await page.getByLabel('Value 1').fill('24');
    await page.getByRole('button', { name: 'Add data row' }).click();
    await page.getByLabel('Category 2').fill('Huế');
    await page.getByLabel('Value 2').fill('-12');
    await expect(page.getByRole('status')).toContainText('Unsaved');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status')).toContainText('Saved');
    await page.reload();
    await expect(page.getByLabel('Slide title')).toHaveValue('Kết quả thực địa');
    expect(browserErrors).toEqual([]);
    await expect(page.getByLabel('Value 2')).toHaveValue('-12');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('');
    await page.reload();
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('Kết quả thực địa');
    await expect(page.getByLabel('Value 2')).toHaveValue('-12');
    await expect(page.getByRole('img', { name: 'Slide preview' })).toBeVisible();
    mkdirSync('artifacts/manual-slice', { recursive: true });
    await page.screenshot({ path: 'artifacts/manual-slice/editor.png' });
    await page.getByRole('link', { name: 'Present' }).click();
    const slide = page.getByRole('img', { name: 'Slide 1' });
    await expect(slide).toBeVisible();
    expect(await slide.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByLabel('Slide body')).toHaveCount(0);
    await page.screenshot({ path: 'artifacts/manual-slice/presenter.png' });
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Slide title')).toHaveValue('Kết quả thực địa');
  } finally {
    if (child.exitCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
    rmSync(dir, { recursive: true });
  }
});
