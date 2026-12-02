import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Studio } from '../packages/service/dist/index.js';
import { reportArtifacts, seedReport } from './report-demo.mjs';

await mkdir(reportArtifacts, { recursive: true });
const db = resolve(reportArtifacts, 'trial.sqlite');
const studio = new Studio(db);
let deck;
try {
  const existing = studio.list().find(({ title }) => title === 'Báo cáo doanh thu tháng 11 · Dữ liệu mẫu');
  deck = existing ? studio.get(existing.id) : await seedReport(studio);
} finally {
  studio.close();
}
const server = spawn(process.execPath, ['apps/server/dist/index.js'], {
  env: { ...process.env, SLIDEFORGE_DB: db, SLIDEFORGE_PORT: process.env.SLIDEFORGE_PORT ?? '4173' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.once('SIGINT', () => server.kill());
process.once('SIGTERM', () => server.kill());
const exited = once(server, 'exit');
try {
  const [line] = await Promise.race([
    once(server.stdout, 'data', { signal: AbortSignal.timeout(12000) }),
    exited.then(([code]) => { throw new Error(`Studio exited before startup (code ${code}).`); }),
  ]);
  const url = new URL(`/deck/${deck.id}`, String(line).trim()).href;
  console.log(url);
  console.log(`CSV: ${resolve('fixtures/public/report-demo/december.csv')}`);
  if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
    const browser = spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true });
    browser.on('error', (error) => console.error(error.message));
  }
  const [exitCode] = await exited;
  process.exitCode = exitCode ?? 0;
} finally {
  if (server.exitCode === null && server.signalCode === null) server.kill();
}
