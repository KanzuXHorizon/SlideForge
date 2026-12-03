import { mkdir } from 'node:fs/promises';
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

test('review a local brief, surface unverified claims, and build only the edited plan', async ({ page }) => {
  const app = await launchStudio('brief-plan');
  try {
    await page.goto(app.origin);
    await page.getByText('Plan from brief', { exact: true }).click();
    await page.getByLabel('Presentation brief').fill(
      'Prepare a quarterly report. Expected savings are 30%, but no measurements have been collected. Compare the result with last quarter.',
    );
    await page.getByRole('button', { name: 'Review brief' }).click();
    const plan = page.getByRole('region', { name: 'Presentation plan' });
    await expect(plan.getByText('Story arc:')).toBeVisible();
    await expect(plan.getByText('Needs verification')).toBeVisible();
    await expect(plan.getByRole('listitem').filter({ hasText: /^Expected savings are 30%, but no measurements have been collected\.$/u })).toBeVisible();
    await expect(page).toHaveURL(app.origin + '/');
    await plan.getByLabel('Presentation name').fill('Reviewed research brief');
    const first = plan.getByRole('group', { name: 'Planned slide 1' });
    await expect(first.getByLabel('Slide intent')).toBeVisible();
    await first.getByLabel('Slide title').fill('Evidence still to collect');
    await first.getByLabel('Slide body').fill('Confirm the baseline before estimating savings.');
    await mkdir('artifacts/brief-plan', { recursive: true });
    await page.screenshot({ path: 'artifacts/brief-plan/review.png', fullPage: true });
    await plan.locator('..').getByRole('button', { name: 'Build presentation offline' }).click();
    await expect(page).toHaveURL(/\/deck\//u);
    await expect(page.getByLabel('Slide title')).toHaveValue('Reviewed research brief');
    await page.getByRole('button', { name: '2. Evidence still to collect' }).click();
    await expect(page.getByLabel('Slide body')).toHaveValue('Confirm the baseline before estimating savings.');
  } finally {
    await app.close();
  }
});
