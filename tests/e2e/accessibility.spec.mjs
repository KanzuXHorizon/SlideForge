import { mkdir } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

test('library and editor expose keyboard and accessibility support in both languages', async ({ page }) => {
  const app = await launchStudio('accessibility');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(app.origin);
    async function inspect() {
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    }
    await inspect();
    await page.getByLabel('Presentation name').fill('Keyboard rehearsal');
    await page.getByLabel('Presentation name').press('Enter');
    const input = page.getByLabel('Slide title');
    await expect(input).toBeVisible();
    await input.focus();
    await page.keyboard.type('Accessible title');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Slide body')).toBeFocused();
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await inspect();

    const paletteTrigger = page.getByRole('button', { name: 'Ctrl+K' });
    await paletteTrigger.click();
    const paletteDialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(paletteDialog).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(paletteDialog).toBeHidden();
    await expect(paletteTrigger).toBeFocused();

    const designPill = page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Design' });
    await designPill.click();
    await expect(designPill).toHaveAttribute('aria-pressed', 'true');
    const enNavFits = await page.locator('.inspector-nav').evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(enNavFits).toBe(true);

    await mkdir('artifacts/ui', { recursive: true });
    await page.screenshot({ path: 'artifacts/ui/studio-en.png' });
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
    const viNavFits = await page.locator('.inspector-nav').evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(viNavFits).toBe(true);
    await inspect();
    await page.screenshot({ path: 'artifacts/ui/studio-vi.png' });
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  } finally {
    await app.close();
  }
});

test('Studio fits the slide and keeps editing context across focus mode in both interface schemes', async ({ page }, testInfo) => {
  const app = await launchStudio('studio-focus');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Đánh giá kết quả nghiên cứu và tổng hợp dữ liệu theo khu vực');
    await page.getByLabel('Presentation name').press('Enter');
    const title = page.getByLabel('Slide title');
    await title.fill('Kết quả nghiên cứu');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.getByLabel('Interface language').selectOption('vi-VN');

    const preview = page.getByAltText('Xem trước trang chiếu');
    const measurements = [];
    for (const { width, height } of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1920, height: 720 }]) {
      await page.setViewportSize({ width, height });
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme });
        await preview.evaluate((image) => image.decode());
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        const metrics = await preview.evaluate((image) => {
          const documentView = image.ownerDocument;
          const view = documentView.defaultView;
          const rect = image.getBoundingClientRect();
          return {
            width: Math.round(rect.width), bottom: Math.round(rect.bottom),
            overflowX: documentView.documentElement.scrollWidth - view.innerWidth,
            overflowY: documentView.documentElement.scrollHeight - view.innerHeight,
            interfaceBackground: view.getComputedStyle(documentView.querySelector('.editor-bar')).backgroundColor,
          };
        });
        const name = `studio-vi-${width}x${height}-${colorScheme}`;
        const screenshot = testInfo.outputPath(`${name}.png`);
        await page.screenshot({ path: screenshot });
        await testInfo.attach(name, { path: screenshot, contentType: 'image/png' });
        const violations = result.violations.map(({ id, nodes }) => ({
          id, targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        }));
        measurements.push({ width, height, colorScheme, metrics, violations });
      }
    }
    console.log(JSON.stringify(measurements));
    await testInfo.attach('studio-measurements', { body: JSON.stringify(measurements, null, 2), contentType: 'application/json' });
    for (const { height, colorScheme, metrics, violations } of measurements) {
      expect(metrics.bottom).toBeLessThanOrEqual(height);
      expect(metrics.overflowX).toBe(0);
      expect(metrics.overflowY).toBe(0);
      expect(metrics.interfaceBackground).toBe(colorScheme === 'dark' ? 'rgb(24, 35, 51)' : 'rgb(255, 255, 255)');
      expect(violations).toEqual([]);
    }

    await page.getByRole('combobox', { name: 'Ngôn ngữ giao diện' }).selectOption('en-US');
    await page.setViewportSize({ width: 1280, height: 720 });
    const focus = page.getByRole('button', { name: 'Focus mode', exact: true });
    const slidePreview = page.getByAltText('Slide preview');
    const originalWidth = (await slidePreview.boundingBox()).width;
    await title.fill('Unsaved Vietnamese draft — luận văn');
    const draft = await title.inputValue();
    const sourceBeforeFocus = await slidePreview.getAttribute('src');
    await focus.focus();
    await page.keyboard.press('Space');
    await expect(focus).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('navigation', { name: 'Slides' })).toBeHidden();
    await expect(title).toBeHidden();
    await expect(slidePreview).toHaveAttribute('src', sourceBeforeFocus);
    const focusWidth = (await slidePreview.boundingBox()).width;
    expect(focusWidth).toBeGreaterThan(originalWidth);
    const focusWidths = JSON.stringify({ editor: Math.round(originalWidth), focus: Math.round(focusWidth) });
    console.log(focusWidths);
    await testInfo.attach('focus-widths', { body: focusWidths, contentType: 'application/json' });
    const focusScreenshot = testInfo.outputPath('studio-focus-1280x720-dark.png');
    await page.screenshot({ path: focusScreenshot });
    await testInfo.attach('studio-focus-1280x720-dark', { path: focusScreenshot, contentType: 'image/png' });
    await expect(focus).toBeFocused();
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeHidden();
    await focus.click();
    await expect(title).toHaveValue(draft);
    await expect(focus).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    await page.getByRole('button', { name: 'Grid', exact: true }).click();
    await focus.click();
    await expect(slidePreview).toBeVisible();
    await focus.click();
    await expect(slidePreview).toBeHidden();
    await expect(page.getByRole('button', { name: 'Grid', exact: true })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await app.close();
  }
});
