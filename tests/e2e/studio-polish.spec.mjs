import { mkdir } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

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
    await splitBtn.click();
    await expect(splitBtn).toHaveAttribute('aria-pressed', 'true');

    await page.locator('summary', { hasText: 'Template and content groups' }).click();
    await page.getByPlaceholder('Search templates').fill('Column');
    await page.getByLabel('Slide template').selectOption('chart_column');
    await page.getByRole('button', { name: 'Apply template' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');

    await page.locator('summary', { hasText: 'Design critique & preflight' }).click();
    await expect(page.getByText('Design review pending')).toBeVisible();
    await expect(page.getByText('Technical checks passed')).toBeVisible();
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
    await editorialBtn.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: /Editorial Premium/i })).toHaveAttribute('aria-pressed', 'true');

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
