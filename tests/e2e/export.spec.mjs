import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

test('offline HTML works from a local file without network and preserves build order', async ({ page, context }) => {
  await context.setOffline(true);
  await page.route(/^https?:\/\//, (route) => route.abort());
  await page.goto(pathToFileURL(resolve('artifacts/export-slice/field-offline.html')).href);
  const view = page.getByRole('img', { name: 'Trang chiếu 1' });
  await expect(view).toBeVisible();
  const svg = async () => Buffer.from((await view.getAttribute('src')).split(',')[1], 'base64').toString('utf8');
  expect(await svg()).toContain('opacity="0"');
  await page.getByRole('button', { name: 'Tiếp theo' }).click();
  await expect.poll(svg).toContain('opacity="1"');
  expect(await svg()).toContain('@keyframes sf-target-');
  await page.getByRole('button', { name: 'Tiếp theo' }).click();
  const nextSlide = page.getByRole('img', { name: 'Trang chiếu 2' });
  await expect(nextSlide).toBeVisible();
  await expect.poll(() => nextSlide.evaluate((image) => {
    const animation = image.getAnimations()[0];
    if (!animation) return null;
    animation.pause();
    animation.currentTime = 250;
    return Number(globalThis.getComputedStyle(image).opacity);
  })).toBe(0.5);
  await page.keyboard.press('Home');
  await expect(view).toBeVisible();
  expect(await svg()).not.toContain('Private speaker cue');
  await page.screenshot({ path: 'artifacts/export-slice/offline-player.png' });
});

test('the Studio downloads a selected slide and its fidelity report', async ({ page }) => {
  const app = await launchStudio('export');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Export journey');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.getByLabel('Slide title').fill('Editable source');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.locator('summary', { hasText: 'Export' }).click();
    await page.getByLabel('Export format').selectOption('svg');
    await page.getByLabel('Current slide only').check();
    const firstDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download export' }).click();
    const svg = await firstDownload;
    expect(svg.suggestedFilename()).toBe('slideforge.svg');
    expect(await readFile(await svg.path(), 'utf8')).toContain('Editable source');
    const secondDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download fidelity report' }).click();
    const report = JSON.parse(await readFile(await (await secondDownload).path(), 'utf8'));
    expect(report.revision).toBe(2);
    expect(report.notesIncluded).toBe(false);
    expect(report.slides).toHaveLength(1);
  } finally {
    await app.close();
  }
});

test('the Library imports PowerPoint and edits its recovered geometry', async ({ page }) => {
  const app = await launchStudio('office');
  try {
    await page.goto(app.origin);
    await page.getByText('Import presentation', { exact: true }).click();
    await page.getByLabel('Presentation file').setInputFiles('artifacts/export-slice/field-editable.pptx');
    await page.getByRole('button', { name: 'Import file' }).click();
    await expect(page.getByRole('status')).toContainText('Imported 2 slides.');
    await page.getByRole('link', { name: 'Open imported presentation' }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('Đo lường thực địa');
    await page.getByText('Shapes and images', { exact: true }).click();
    await expect(page.getByLabel('Horizontal position')).toBeVisible();
    await page.getByLabel('Horizontal position').fill('512');
    await page.getByRole('button', { name: 'Save shape' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    const preview = page.getByRole('img', { name: 'Slide preview' });
    const uri = new URL(await preview.getAttribute('src'), page.url());
    expect(await (await page.request.get(uri.href)).text()).toMatch(/<rect x="512"/);
    await page.reload();
    await page.getByText('Shapes and images', { exact: true }).click();
    await expect(page.getByLabel('Horizontal position')).toHaveValue('512');
  } finally {
    await app.close();
  }
});
