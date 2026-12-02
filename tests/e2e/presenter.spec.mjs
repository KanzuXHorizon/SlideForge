import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';

test('two real windows synchronize builds, screen state and revision-bound presenter notes', async ({ page, browser }) => {
  const directory = mkdtempSync(join(tmpdir(), 'slideforge-presenter-'));
  const child = spawn(process.execPath, ['apps/server/dist/index.js'], {
    env: { ...process.env, SLIDEFORGE_DB: join(directory, 'studio.sqlite'), SLIDEFORGE_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const [address] = await Promise.race([
      once(child.stdout, 'data'), once(child, 'exit').then(([code]) => { throw new Error(`Server exited: ${code}`); }),
    ]);
    const origin = String(address).trim();
    await page.goto(origin);
    const command = async (data) => {
      const response = await page.request.post(origin + '/api/commands', { data, headers: { Origin: origin } });
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    };
    let deck = await command({ operation: 'createDeck', title: 'Presenter rehearsal', requestId: 'start' });
    const first = deck.slides[0].id;
    const second = '00000000-0000-4000-8000-000000000002';
    deck = await command({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: 'prepare',
      commands: [
        { operation: 'updateText', slideId: first, title: 'Measurements', body: 'Two sites' },
        { operation: 'updateNotes', slideId: first, notes: 'Private note for the pilot talk.' },
        { operation: 'updateMotion', slideId: first, motion: {
          stages: [{ id: 'reveal', trigger: 'onClick' }],
          tracks: [{
            id: 'headline', targetId: 'title', stageId: 'reveal', trigger: 'onClick', property: 'opacity', delayMs: 0, durationMs: 400, easing: 'linear',
            keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
          }],
        } },
        { operation: 'addSlide', slideId: second },
        { operation: 'updateText', slideId: second, title: 'Conclusions', body: 'Plan a larger sample.' },
        { operation: 'setTransition', slideId: second, transition: { type: 'push', direction: 'left', durationMs: 400, easing: 'linear' } },
      ],
    });
    await page.goto(origin + '/deck/' + deck.id);
    await page.setViewportSize({ width: 1280, height: 720 });
    const hostStarting = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/presentation-sessions');
    await page.getByRole('link', { name: 'Presenter view' }).click();
    const host = await (await hostStarting).json();
    await expect(page.getByText('Private note for the pilot talk.')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Next slide preview' })).toBeVisible();
    const position = page.getByRole('status', { name: 'Presentation position' });
    await expect(position).toContainText('Build 0 of 1');

    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: 'Open audience window' }).click();
    const front = await popup;
    await expect(front.getByRole('img', { name: 'Slide 1' })).toBeVisible();
    const stateUrl = origin + '/api/audience/' + host.audienceToken + '/state';
    const firstFrame = origin + '/api/audience/' + host.audienceToken + '/svg';
    const spectator = await browser.newContext();
    try {
      const response = await spectator.request.get(stateUrl);
      const audience = await response.json();
      expect(audience.stage).toBe(0);
      expect(Object.keys(audience).sort()).toEqual(['count', 'frameSeq', 'index', 'screen', 'seq', 'slideId', 'stage', 'stageCount']);
      expect((await spectator.request.get(origin + '/api/presentation-sessions/' + host.sessionId)).status()).toBe(403);
      expect((await spectator.request.get(origin + '/api/decks/' + deck.id)).status()).toBe(403);
      expect(await (await spectator.request.get(firstFrame)).text()).toContain('opacity="0"');
    } finally {
      await spectator.close();
    }
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(position).toContainText('Build 1 of 1');
    await expect.poll(async () => (await (await front.request.get(firstFrame)).text()).includes('opacity="1"')).toBe(true);
    await expect(front.getByRole('img', { name: 'Slide 1' })).toHaveAttribute('src', /play=1$/u);
    const playable = await (await front.request.get(firstFrame + '?play=1')).text();
    const motionProbe = await front.context().newPage();
    try {
      await motionProbe.setContent(playable);
      const opacity = await motionProbe.locator('svg').evaluate((svg) => {
        const animations = svg.getAnimations({ subtree: true });
        const target = animations[0]?.effect?.target;
        if (!target) return [];
        return [0, 200, 400].map((ms) => {
          for (const animation of animations) {
            animation.pause();
            animation.currentTime = ms;
          }
          return Number(globalThis.getComputedStyle(target).opacity);
        });
      });
      expect(opacity).toEqual([0, 0.5, 1]);
      await motionProbe.emulateMedia({ reducedMotion: 'reduce' });
      expect(await motionProbe.locator('svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length)).toBe(0);
    } finally {
      await motionProbe.close();
    }
    await expect(front.getByText('Private note for the pilot talk.')).toHaveCount(0);

    await command({
      operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: 'edit-after-present',
      commands: [{ operation: 'updateText', slideId: first, title: 'New unscreened revision', body: 'Two sites' }],
    });
    expect(await (await front.request.get(firstFrame)).text()).toContain('Measurements');
    expect(await (await front.request.get(firstFrame)).text()).not.toContain('New unscreened revision');
    await page.getByRole('button', { name: 'Black', exact: true }).click();
    await expect(front.getByRole('img', { name: 'Black screen' })).toBeVisible();
    await front.reload();
    await expect(front.getByRole('img', { name: 'Black screen' })).toBeVisible();
    await page.getByRole('button', { name: 'Slide', exact: true }).click();
    await expect(front.getByRole('img', { name: 'Slide 1' })).toBeVisible();
    await page.locator('h1').click();
    await page.keyboard.press('b');
    await expect(front.getByRole('img', { name: 'Black screen' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Black', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('b');
    await expect(front.getByRole('img', { name: 'Slide 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(front.getByRole('img', { name: 'Slide 2' })).toBeVisible();
    const pushed = await (await front.request.get(firstFrame + '?play=1')).text();
    expect(pushed).toContain('@keyframes sf-incoming');
    expect(pushed).toContain('transform:translate(50%,0%)');
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(position).toContainText('Build 1 of 1');
    await page.getByRole('button', { name: 'Pause timer' }).click();
    await expect(page.getByRole('button', { name: 'Resume timer' })).toBeVisible();
    await page.getByRole('button', { name: 'Reset timer' }).click();
    await expect(page.getByLabel('Elapsed time')).toHaveText('0:00');

    mkdirSync('artifacts/presenter-slice', { recursive: true });
    await page.screenshot({ path: 'artifacts/presenter-slice/host.png' });
    await front.screenshot({ path: 'artifacts/presenter-slice/audience.png' });
    await page.getByRole('button', { name: 'End presentation' }).click();
    await expect(front.getByRole('status')).toContainText('closed or unavailable');
  } finally {
    if (child.exitCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
    rmSync(directory, { recursive: true });
  }
});
