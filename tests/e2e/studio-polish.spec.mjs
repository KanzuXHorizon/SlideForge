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
    await expect(page.getByText(/Overall score/i)).toBeVisible();
    await expect(page.getByText(/Ready to present/i)).toBeVisible();

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    await page.getByPlaceholder('Search commands…').fill('Editorial');
    const editorialBtn = dialog.getByRole('button', { name: /Theme: Editorial Premium/i });
    await expect(editorialBtn).toBeVisible();
    await editorialBtn.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: /Editorial Premium/i })).toHaveAttribute('aria-pressed', 'true');

    await mkdir('artifacts/polish/phase-c', { recursive: true });
    await page.screenshot({ path: 'artifacts/polish/phase-c/studio-editor.png' });

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(a11y.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
  } finally {
    await app.close();
  }
});
