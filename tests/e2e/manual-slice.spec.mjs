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
    await page.getByText('Speaker notes', { exact: true }).click();
    await page.getByLabel('Private speaker notes').fill('Presenter-only reminder');
    await expect(page.getByRole('status', { name: 'Save status' })).toContainText('Unsaved');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toContainText('Saved');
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
    const previewPath = await page.getByRole('img', { name: 'Slide preview' }).getAttribute('src');
    const render = await page.context().newPage();
    try {
      await render.goto(new URL(previewPath, page.url()).href);
      const geometry = await render.evaluate(async () => {
        const title = [...document.querySelectorAll('text')].find((node) => node.textContent === 'Kết quả thực địa');
        await document.fonts.load('700 56px "SlideForge Inter"', title.textContent);
        const { x, y, width, height } = title.getBBox();
        return { x, y, width, height, loaded: [...document.fonts].some((face) => face.status === 'loaded') };
      });
      expect(geometry.loaded).toBe(true);
      expect(geometry.x).toBeGreaterThanOrEqual(79);
      expect(geometry.y).toBeGreaterThanOrEqual(79);
      expect(geometry.width).toBeGreaterThan(250);
      expect(geometry.height).toBeGreaterThan(30);
      expect(geometry.x + geometry.width).toBeLessThanOrEqual(1841);
      await render.setViewportSize({ width: 1920, height: 1080 });
      await render.screenshot({ path: 'artifacts/manual-slice/canonical.png' });
    } finally {
      await render.close();
    }
    const audienceResponse = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/presentation-sessions');
    await page.getByRole('link', { name: 'Present', exact: true }).click();
    const audienceData = await (await audienceResponse).json();
    expect(audienceData.slides).toHaveLength(1);
    expect(typeof audienceData.slides[0].id).toBe('string');
    const audienceState = await (await page.request.get(new URL(`/api/audience/${audienceData.audienceToken}/state`, page.url()).href)).text();
    const audienceSvg = await (await page.request.get(new URL(`/api/audience/${audienceData.audienceToken}/svg`, page.url()).href)).text();
    expect(audienceState).not.toContain('Presenter-only reminder');
    expect(audienceSvg).not.toContain('Presenter-only reminder');
    const slide = page.getByRole('img', { name: 'Slide 1' });
    await expect(slide).toBeVisible();
    expect(await slide.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByLabel('Slide body')).toHaveCount(0);
    await page.screenshot({ path: 'artifacts/manual-slice/presenter.png' });
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Slide title')).toHaveValue('Kết quả thực địa');
    await page.getByText('Speaker notes', { exact: true }).click();
    await expect(page.getByLabel('Private speaker notes')).toHaveValue('Presenter-only reminder');
    await page.getByText('Motion preview', { exact: true }).click();
    await page.getByRole('button', { name: 'Add animation' }).click();
    await expect(page.getByText('Title · opacity · 400 ms')).toBeVisible();
    await page.reload();
    await page.getByText('Motion preview', { exact: true }).click();
    const seek = page.getByRole('slider', { name: 'Preview time' });
    await seek.press('Home');
    await expect(page.getByRole('img', { name: 'Slide preview' })).toHaveAttribute('src', /&t=0$/);
    await seek.press('End');
    await expect(page.getByRole('img', { name: 'Slide preview' })).toHaveAttribute('src', /&t=400$/);

    const sample = await page.context().newPage();
    try {
      await sample.setViewportSize({ width: 1920, height: 1080 });
      mkdirSync('artifacts/motion-slice', { recursive: true });
      for (const [time, opacity] of [[0, '0'], [200, '0.5'], [400, '1']]) {
        const frame = new URL(previewPath, page.url());
        frame.searchParams.set('t', String(time));
        await sample.goto(frame.href);
        await expect(sample.locator('g[opacity]').first()).toHaveAttribute('opacity', opacity);
        await sample.evaluate(() => document.fonts.ready);
        await sample.screenshot({ path: `artifacts/motion-slice/frame-${time}.png` });
      }
      const reduced = new URL(previewPath, page.url());
      reduced.searchParams.set('t', '0');
      reduced.searchParams.set('reduced', '1');
      await sample.goto(reduced.href);
      await expect(sample.locator('g[opacity]').first()).toHaveAttribute('opacity', '1');
    } finally {
      await sample.close();
    }
    await page.getByText('Template and content groups', { exact: true }).click();
    await page.getByLabel('Slide template').selectOption('cards');
    await page.getByRole('button', { name: 'Add group' }).click();
    await page.getByLabel('Group 1 heading').fill('Fieldwork takeaway');
    await page.getByLabel('Group 1 details').fill('Repeat the survey with a larger cohort.');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toContainText('Saved');
    await page.reload();
    await page.getByText('Template and content groups', { exact: true }).click();
    await expect(page.getByLabel('Slide template')).toHaveValue('cards');
    await expect(page.getByLabel('Group 1 heading')).toHaveValue('Fieldwork takeaway');
  } finally {
    if (child.exitCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
    rmSync(dir, { recursive: true });
  }
});
