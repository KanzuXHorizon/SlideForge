import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';

const entity = (index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

test('the library moves and restores a deck with its identity and slide content', async ({ page }) => {
  const app = await launchStudio('deck-trash');
  try {
    await page.goto(app.origin);
    await page.getByLabel('Presentation name').fill('Restore my presentation');
    await page.getByRole('button', { name: 'New presentation' }).click();
    await page.getByLabel('Slide title').fill('A recoverable slide');
    await page.getByRole('button', { name: 'Save slide' }).click();
    await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('Saved');
    const original = page.url();
    await page.goto(app.origin);
    await page.getByRole('button', { name: 'Move Restore my presentation to Trash' }).click();
    await expect(page.getByRole('link', { name: 'Restore my presentation' })).toHaveCount(0);
    await page.getByText('Presentation Trash', { exact: true }).click();
    await page.reload();
    await page.getByText('Presentation Trash', { exact: true }).click();
    await page.getByRole('button', { name: 'Restore Restore my presentation' }).click();
    await page.getByRole('link', { name: 'Restore my presentation' }).click();
    await expect(page).toHaveURL(original);
    await expect(page.getByLabel('Slide title')).toHaveValue('A recoverable slide');
  } finally {
    await app.close();
  }
});

test('navigate, reorder, hide and recover a real 200-slide presentation', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const root = mkdtempSync(join(tmpdir(), 'slideforge-management-'));
  const server = spawn(process.execPath, ['apps/server/dist/index.js'], {
    env: { ...process.env, SLIDEFORGE_DB: join(root, 'studio.sqlite'), SLIDEFORGE_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const [output] = await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(([code]) => { throw new Error(`Server exited: ${code}`); }),
    ]);
    const origin = String(output).trim();
    await page.goto(origin);
    const command = async (data) => {
      const response = await page.request.post(origin + '/api/commands', { data, headers: { Origin: origin } });
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    };
    let seed = await command({ operation: 'createDeck', title: 'Large research deck', requestId: 'create' });
    const start = performance.now();
    for (let first = 2; first <= 200; first += 20) {
      const commands = [];
      for (let number = first; number <= Math.min(first + 19, 200); number++) {
        const slideId = entity(number);
        commands.push({ operation: 'addSlide', slideId });
        commands.push({ operation: 'updateText', slideId, title: `Observation ${number}`, body: `Study sample ${number}` });
      }
      seed = await command({
        operation: 'batch_commands', deckId: seed.id, expectedRevision: seed.revision, requestId: `seed-${first}`, commands,
      });
    }
    const seededMs = Math.round(performance.now() - start);
    expect(seed.slides).toHaveLength(200);
    await page.goto(origin + '/deck/' + seed.id);
    const nav = page.getByRole('navigation', { name: 'Slides' });
    const thumbnails = nav.locator('.thumbnail');
    const canvas = page.getByRole('img', { name: 'Slide preview' });
    await expect(thumbnails.first()).toBeVisible();
    const railMounted = await thumbnails.count();
    expect(railMounted).toBeLessThan(25);
    const at = performance.now();
    await page.getByLabel('Slide number').fill('198');
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await expect(nav.getByRole('button', { name: '198. Observation 198' })).toHaveAttribute('aria-current', 'true');
    await expect(canvas).toHaveAttribute('src', new RegExp(entity(198)));
    const jumpMs = Math.round(performance.now() - at);
    await nav.getByRole('button', { name: 'Outline', exact: true }).click();
    await expect(nav.getByRole('button', { name: '198. Observation 198' })).toHaveAttribute('aria-current', 'true');
    expect(await nav.locator('.thumbnail img').count()).toBe(0);
    await nav.getByRole('button', { name: 'Grid', exact: true }).click();
    await expect(nav.getByRole('button', { name: '198. Observation 198' })).toHaveAttribute('aria-current', 'true');
    const gridMounted = await thumbnails.count();
    expect(gridMounted).toBeLessThan(105);
    await page.getByLabel('Search slides').fill('Observation 198');
    await expect(thumbnails).toHaveCount(1);
    await expect(thumbnails.first()).toHaveAttribute('aria-current', 'true');
    await page.getByLabel('Search slides').clear();
    await nav.getByText('Slide actions', { exact: true }).click();
    await nav.getByRole('button', { name: 'Move earlier' }).click();
    await expect(nav.getByRole('button', { name: '197. Observation 198' })).toHaveAttribute('aria-current', 'true');
    await nav.getByRole('button', { name: 'Hide in presentation' }).click();
    await expect(nav.getByRole('button', { name: '197. Observation 198 (hidden)' })).toHaveAttribute('aria-current', 'true');
    const audience = await (await page.request.get(origin + '/api/present/' + seed.id)).json();
    expect(audience).toHaveLength(199);
    expect(audience).not.toContain(entity(198));

    await nav.getByRole('button', { name: 'Move to trash' }).click();
    await nav.getByRole('button', { name: 'Slide trash' }).click();
    await expect(nav.getByText('Observation 198', { exact: true })).toBeVisible();
    await nav.getByRole('button', { name: 'Restore slide' }).click();
    await expect(nav.getByText('Trash is empty.')).toBeVisible();
    await nav.getByText('Slide actions', { exact: true }).click();
    await page.getByLabel('Search slides').fill('Observation 198');
    await expect(thumbnails).toHaveCount(1);
    await expect(thumbnails.first()).toHaveText('197. Observation 198 (hidden)');
    await thumbnails.first().click();
    await page.getByLabel('Search slides').clear();
    mkdirSync('artifacts/slide-management', { recursive: true });
    await page.screenshot({ path: 'artifacts/slide-management/grid.png' });
    writeFileSync('artifacts/slide-management/measurements.json', JSON.stringify({ seededMs, jumpMs, railMounted, gridMounted }, null, 2));
  } finally {
    if (server.exitCode === null) {
      const exit = once(server, 'exit');
      server.kill();
      await exit;
    }
    rmSync(root, { recursive: true });
  }
});
