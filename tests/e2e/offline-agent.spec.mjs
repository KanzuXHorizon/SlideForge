import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

test('build an editable presentation from the library outline form', async ({ page }) => {
  const app = await launchStudio('outline');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Research review');
    await page.getByText('Create from outline', { exact: true }).click();
    await page.getByLabel('Slide outline').fill('Research question\nHow reliable are the observations?\n\nFindings\n- Calibrate the gauges\n- Save the logbook');
    await page.getByRole('button', { name: 'Build presentation offline' }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('Research review');
    await page.getByRole('button', { name: '3. Findings' }).click();
    await expect(page.getByLabel('Slide title')).toHaveValue('Findings');
    await page.getByText('Template and content groups', { exact: true }).click();
    await expect(page.getByLabel('Group 2 heading')).toHaveValue('Save the logbook');
    await page.reload();
    await expect(page.getByRole('button', { name: '3. Findings' })).toBeVisible();
  } finally {
    await app.close();
  }
});
