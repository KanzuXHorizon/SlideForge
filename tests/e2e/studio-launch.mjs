import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const CHROMIUM_UNSAFE_PORTS = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 5060, 5061, 6000, 6566,
  6665, 6666, 6667, 6668, 6669, 6697, 10080,
]);

export async function launchStudio(name) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const directory = mkdtempSync(join(tmpdir(), 'slideforge-' + name + '-'));
    const processHandle = spawn(process.execPath, ['apps/server/dist/index.js'], {
      env: { ...process.env, SLIDEFORGE_DB: join(directory, 'studio.sqlite'), SLIDEFORGE_PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    async function close() {
      if (processHandle.exitCode === null && processHandle.signalCode === null) {
        const stopped = once(processHandle, 'exit');
        if (processHandle.kill()) await stopped;
      }
      rmSync(directory, { recursive: true, force: true });
    }
    try {
      const [address] = await Promise.race([
        once(processHandle.stdout, 'data'),
        once(processHandle, 'exit').then(([code]) => { throw new Error('Studio exited: ' + code); }),
      ]);
      const origin = String(address).trim();
      const port = Number(new URL(origin).port);
      if (CHROMIUM_UNSAFE_PORTS.has(port)) {
        await close();
        continue;
      }
      return { origin, close };
    } catch (error) {
      await close();
      throw error;
    }
  }
  throw new Error('Could not bind a Chromium-safe ephemeral port for Studio');
}
