import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { chromium } from 'playwright';
import { Studio } from '../../packages/service/dist/index.js';

const record = (input) => {
  const sorted = [...input].sort((a, b) => a - b);
  const pick = (pt) => Number(sorted[Math.ceil(sorted.length * pt) - 1].toFixed(2));
  return { count: sorted.length, p50: pick(0.5), p95: pick(0.95) };
};
const ms = (start) => performance.now() - start;
const studio = new Studio(':memory:');
const browser = await chromium.launch();
const before = process.memoryUsage().rss;
try {
  const start = studio.execute({ operation: 'createDeck', title: 'Benchmark input', requestId: 'initial' });
  const slideId = start.slides[0].id;
  const rows = ['A', 'B', 'C', 'D', 'E', 'F'].map((label, index) => ({ label, value: index * 15 - 22 }));
  studio.execute({ operation: 'batch_commands', deckId: start.id, expectedRevision: 1, requestId: 'seed', commands: [
    { operation: 'updateText', slideId, title: 'Đo lường tại sáu điểm khảo sát', body: 'Đánh giá khả năng tái lập.' },
    { operation: 'updateDataset', slideId, rows },
  ] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.route(/^https?:\/\//, (route) => route.abort());
  const measurements = { compiler: [], frame: [] };
  let cold;
  for (let index = 0; index < 35; index++) {
    const time = performance.now();
    const svg = studio.slideSvg(start.id, slideId);
    const compile = ms(time);
    await page.setContent('<html><body style="margin:0">' + svg + '</body></html>');
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot();
    const frame = ms(time);
    assert.equal(png.readUInt32BE(16), 1920);
    if (index === 0) cold = { compile, frame };
    if (index >= 5) {
      measurements.compiler.push(compile);
      measurements.frame.push(frame);
    }
  }
  const report = {
    node: process.version, platform: os.platform(), architecture: os.arch(), cpu: os.cpus()[0]?.model,
    memoryGiB: Math.round(os.totalmem() / 2 ** 30), browser: browser.version(),
    scene: 'one slide with Vietnamese text and six signed bars', warmups: 5,
    cold, warmCompileMs: record(measurements.compiler), warmRenderAndCaptureMs: record(measurements.frame),
    processRssChangeMiB: Number(((process.memoryUsage().rss - before) / 2 ** 20).toFixed(2)),
  };
  await mkdir('artifacts/performance', { recursive: true });
  await writeFile('artifacts/performance/summary.json', JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
  assert.ok(report.warmCompileMs.p95 < 250);
  assert.ok(report.warmRenderAndCaptureMs.p95 < 1500);
} finally {
  await browser.close();
  studio.close();
}
