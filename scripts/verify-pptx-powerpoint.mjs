import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

async function exportWithPowerPointCom(pptxPath, outDir) {
  await mkdir(outDir, { recursive: true });
  const absPptx = resolve(pptxPath);
  const absOut = resolve(outDir);
  assert.ok(existsSync(absPptx), `Missing PPTX input: ${absPptx}`);

  const psFile = join(tmpdir(), `sf-ppt-verify-${Date.now()}-${Math.random().toString(36).slice(2)}.ps1`);
  const psScript = `$ErrorActionPreference = 'Stop'
$ppt = $null
$pres = $null
try {
  $ppt = New-Object -ComObject PowerPoint.Application
  $ppt.DisplayAlerts = 1
  $pres = $ppt.Presentations.Open('${absPptx.replaceAll("'", "''")}', $true, $false, $false)
  $ver = $ppt.Version
  $count = $pres.Slides.Count
  $pres.Export('${absOut.replaceAll("'", "''")}', 'PNG', 1920, 1080)
  Write-Output ("PPT_COM_OK|" + $ver + "|" + $count)
} finally {
  if ($pres -ne $null) { try { $pres.Close() } catch {} }
  if ($ppt -ne $null) { try { $ppt.Quit() } catch {} }
  [System.GC]::Collect()
  [System.GC]::WaitForPendingFinalizers()
}
`;
  await writeFile(psFile, psScript, 'utf8');
  try {
    const stdout = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psFile], {
      encoding: 'utf8',
      timeout: 90_000,
    }).trim();
    const match = stdout.match(/PPT_COM_OK\|([^|]+)\|(\d+)/u);
    assert.ok(match, `Unexpected PowerPoint COM output: ${stdout}`);
    return { version: match[1], slideCount: Number(match[2]) };
  } finally {
    await rm(psFile, { force: true }).catch(() => {});
  }
}

async function renderSideBySide(page, title, slideforgeDir, pptDir, slideCount, outPath) {
  const pptFiles = (await readdir(pptDir)).filter((f) => /\.png$/iu.test(f));
  const rows = [];
  for (let i = 1; i <= slideCount; i++) {
    const sfFile = join(slideforgeDir, `slide-${String(i).padStart(2, '0')}.png`);
    const pptName = pptFiles.find((f) => f.toLowerCase() === `slide${i}.png`);
    assert.ok(existsSync(sfFile), `Missing SlideForge PNG: ${sfFile}`);
    assert.ok(pptName, `Missing PowerPoint COM PNG Slide${i}.png in ${pptDir}`);
    const sfB64 = (await readFile(sfFile)).toString('base64');
    const pptB64 = (await readFile(join(pptDir, pptName))).toString('base64');
    rows.push(`<div class="row">
      <div class="cell"><span>SlideForge Native PNG — Slide ${i}</span><img src="data:image/png;base64,${sfB64}"></div>
      <div class="cell ppt"><span>Microsoft PowerPoint COM PNG — Slide ${i}</span><img src="data:image/png;base64,${pptB64}"></div>
    </div>`);
  }
  await page.setViewportSize({ width: 1500, height: 2200 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:15px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:20px;font-weight:700}
    .row{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid #1E293B}
    .cell{background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    .cell.ppt{border-color:#0EA5E9}
    span{display:block;font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px}
  </style></head><body><h1>${title}</h1>${rows.join('')}</body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

async function main() {
  const baseOut = 'artifacts/benchmarks/powerpoint-verification';
  await mkdir(baseOut, { recursive: true });
  const targets = [
    {
      slug: 'less-is-more-v2',
      title: 'Less Is More v2 — SlideForge PNG vs PowerPoint 16.0 COM Export',
      pptxPath: 'artifacts/benchmarks/less-is-more/v2-improved/less-is-more.pptx',
      slideforgeDir: 'artifacts/benchmarks/less-is-more/v2-improved',
    },
    {
      slug: 'branded-corporate-en',
      title: 'Branded Corporate EN — SlideForge PNG vs PowerPoint 16.0 COM Export',
      pptxPath: 'artifacts/benchmarks/generalization/branded-corporate-en/branded-corporate-en.pptx',
      slideforgeDir: 'artifacts/benchmarks/generalization/branded-corporate-en',
    },
  ];

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  try {
    const results = [];
    for (const target of targets) {
      const pptDir = join(baseOut, target.slug);
      const comInfo = await exportWithPowerPointCom(target.pptxPath, pptDir);
      const sheetPath = join(baseOut, `${target.slug}-comparison.png`);
      await renderSideBySide(page, target.title, target.slideforgeDir, pptDir, comInfo.slideCount, sheetPath);
      results.push({ slug: target.slug, powerPointVersion: comInfo.version, slideCount: comInfo.slideCount, sheetPath, pptDir });
    }
    await writeFile(join(baseOut, 'summary.json'), JSON.stringify({ verifiedAt: new Date().toISOString(), results }, null, 2));
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
