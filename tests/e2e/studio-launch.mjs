import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

export async function launchStudio(name) {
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
    rmSync(directory, { recursive: true });
  }
  try {
    const [address] = await Promise.race([
      once(processHandle.stdout, 'data'),
      once(processHandle, 'exit').then(([code]) => { throw new Error('Studio exited: ' + code); }),
    ]);
    return { origin: String(address).trim(), close };
  } catch (error) {
    await close();
    throw error;
  }
}
