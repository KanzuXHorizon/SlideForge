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
    await mkdir('artifacts/ui', { recursive: true });
    await page.screenshot({ path: 'artifacts/ui/studio-en.png' });
    await page.getByLabel('Interface language').selectOption('vi-VN');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
    await inspect();
    await page.screenshot({ path: 'artifacts/ui/studio-vi.png' });
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  } finally {
    await app.close();
  }
});
