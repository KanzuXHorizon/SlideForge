import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';
import { launchStudio } from './studio-launch.mjs';
import JSZip from 'jszip';
import { AxeBuilder } from '@axe-core/playwright';

const entity = (index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

test('copies selected slides and their image into another presentation', async ({ page }, testInfo) => {
  const { origin, close } = await launchStudio('copy-slides');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(origin);
    const post = async (route, options) => {
      const res = await page.request.post(origin + route, {
        ...options, headers: { Origin: origin, ...options.headers },
      });
      expect(res.ok(), await res.text()).toBe(true);
      return res.json();
    };
    const command = (data) => post('/api/commands', { data });
    const read = async (id) => (await page.request.get(`${origin}/api/decks/${id}`)).json();
    const source = await command({ operation: 'createDeck', requestId: 'source', title: 'Nghiên cứu thực địa', locale: 'vi-VN' });
    const destination = await command({ operation: 'createDeck', requestId: 'destination', title: 'Báo cáo học kỳ', locale: 'vi-VN' });
    const resource = await post('/api/assets/import', {
      data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#155B98"/></svg>'),
      headers: { 'Content-Type': 'application/octet-stream' },
    });
    const first = source.slides[0].id;
    const second = entity(805);
    const shape = {
      id: entity(806), shape: 'image', assetSha256: resource.sha256, fill: '#ffffff', alt: 'Bản đồ khu khảo sát',
      geometry: { x: 100, y: 400, width: 560, height: 280 }, crop: { x: 0.25, y: 0, width: 0.75, height: 1 },
    };
    const seeded = await command({
      operation: 'batch_commands', requestId: 'seed-copy', deckId: source.id, expectedRevision: source.revision,
      commands: [
        { operation: 'updateText', slideId: first, title: 'Khu khảo sát', body: '' },
        { operation: 'insertElement', slideId: first, element: shape },
        { operation: 'updateNotes', slideId: first, notes: 'Phần ghi chú khảo sát' },
        { operation: 'addSlide', slideId: second },
        { operation: 'updateText', slideId: second, title: 'Kết quả', body: 'Sáu điểm quan sát' },
      ],
    });
    await page.goto(`${origin}/deck/${source.id}`);
    await page.getByRole('button', { name: '2. Kết quả' }).click({ modifiers: ['Shift'] });
    await page.getByText('Slide actions', { exact: true }).click();
    const trigger = page.getByRole('button', { name: 'Copy to another presentation' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Copy to another presentation' });
    await expect(dialog.getByRole('option', { name: destination.title })).toBeAttached();
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.getByRole('combobox', { name: 'Interface language' }).selectOption('vi-VN');
    await page.getByRole('button', { name: 'Sao chép sang bài trình chiếu khác' }).click();
    const picker = page.getByRole('combobox', { name: 'Bài trình chiếu đích' });
    await picker.selectOption(destination.id);
    await page.screenshot({ path: testInfo.outputPath('cross-deck-copy-vi.png') });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map(({ id }) => id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('cross-deck-copy-vi-dark.png') });
    await command({
      operation: 'batch_commands', requestId: 'edit-destination', deckId: destination.id, expectedRevision: destination.revision,
      commands: [{ operation: 'renameDeck', title: 'Báo cáo cuối kỳ' }],
    });
    await page.getByRole('button', { name: 'Sao chép trang chiếu', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('This presentation changed.');
    expect((await read(destination.id)).slides).toHaveLength(1);
    await page.getByRole('button', { name: 'Tải lại danh sách bài trình chiếu' }).click();
    await expect(picker.locator('option:checked')).toHaveText('Báo cáo cuối kỳ');
    const started = performance.now();
    await page.getByRole('button', { name: 'Sao chép trang chiếu', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Đã sao chép 2 trang chiếu.' })).toBeVisible();
    console.log(JSON.stringify({ copySelectedSlides: 2, browserClickToFeedbackMs: Math.round(performance.now() - started) }));
    const copied = await read(destination.id);
    expect(copied.slides.map(({ title }) => title)).toEqual(['', 'Khu khảo sát', 'Kết quả']);
    expect(copied.slides[1]).toMatchObject({ shapes: [shape], notes: 'Phần ghi chú khảo sát' });
    expect(copied.slides[1].id).not.toBe(first);
    expect(copied.assets).toEqual([resource]);
    expect(await read(source.id)).toEqual(seeded);
    const open = page.getByRole('link', { name: 'Mở bài trình chiếu đích' });
    await expect(open).toBeFocused();
    await open.click();
    await page.getByRole('button', { name: '2. Khu khảo sát' }).click();
    const svg = await page.request.get(`${origin}/api/decks/${destination.id}/slides/${copied.slides[1].id}/svg`);
    expect(await svg.text()).toContain('aria-label="Bản đồ khu khảo sát"');
    const pptx = await post('/api/export', {
      data: { deckId: destination.id, expectedRevision: copied.revision, format: 'pptx' },
    });
    const zip = await JSZip.loadAsync(Buffer.from(pptx.base64, 'base64'));
    expect(await zip.file('ppt/slides/slide2.xml').async('string')).toContain('descr="Bản đồ khu khảo sát"');
    expect(Object.keys(zip.files).some((name) => /^ppt\/media\/.+\.svg$/u.test(name))).toBe(true);
    await page.getByRole('button', { name: 'Hoàn tác' }).click();
    await expect.poll(async () => (await read(destination.id)).slides.length).toBe(1);
  } finally {
    await close();
  }
});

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
