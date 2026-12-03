import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip from 'jszip';
import { chromium } from 'playwright';
import { Studio } from '../packages/service/dist/index.js';

const uid = (seed) => {
  const h = createHash('sha256').update(seed).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '5' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
};

async function loadBaselineNotes() {
  const pptxPath = 'artifacts/pen301-performance-2/Less-Is-More-Performance-2.pptx';
  const notes = [];
  if (existsSync(pptxPath)) {
    const zip = await JSZip.loadAsync(await readFile(pptxPath));
    for (let i = 1; i <= 5; i++) {
      const xml = await zip.file(`ppt/notesSlides/notesSlide${i}.xml`)?.async('string');
      const paras = [...(xml?.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g) ?? [])].map((m) =>
        [...m[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((t) =>
          t[1].replaceAll('&apos;', "'").replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>'),
        ).join(''),
      );
      const clean = paras.filter((p, idx) => !(idx === paras.length - 1 && /^\d+$/.test(p.trim())));
      notes.push(clean.join('\n').trim());
    }
  }
  return notes;
}

async function synthPngAsset(page, studio, width, height, html, omitBackground = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><html><body style="margin:0;overflow:hidden;width:${width}px;height:${height}px;background:transparent;">${html}</body></html>`);
  const png = await page.screenshot({ type: 'png', omitBackground });
  return studio.importLocalAsset(Buffer.from(png));
}

async function renderContactSheet(page, title, slidePngPaths, outPath) {
  const items = [];
  for (const [idx, p] of slidePngPaths.entries()) {
    const b64 = (await readFile(p)).toString('base64');
    items.push(`<figure><figcaption>Slide ${idx + 1}</figcaption><img src="data:image/png;base64,${b64}"></figure>`);
  }
  await page.setViewportSize({ width: 1600, height: 1080 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:16px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:20px;font-weight:700}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    figure{margin:0;background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    figcaption{font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px}
  </style></head><body><h1>${title}</h1><div class="grid">${items.join('')}</div></body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

async function renderThreeWaySheet(page, baselineDir, v1Dir, v2Pngs, outPath) {
  const rows = [];
  for (let i = 0; i < v2Pngs.length; i++) {
    const num = String(i + 1).padStart(2, '0');
    const baseFile = join(baselineDir, `slide-${num}.png`);
    const v1File = join(v1Dir, `slide-${num}.png`);
    const baseB64 = existsSync(baseFile) ? (await readFile(baseFile)).toString('base64') : '';
    const v1B64 = existsSync(v1File) ? (await readFile(v1File)).toString('base64') : '';
    const v2B64 = (await readFile(v2Pngs[i])).toString('base64');
    rows.push(`<div class="row">
      <div class="cell"><span>Baseline — Slide ${i + 1}</span><img src="data:image/png;base64,${baseB64}"></div>
      <div class="cell"><span>v1 Improved — Slide ${i + 1}</span><img src="data:image/png;base64,${v1B64}"></div>
      <div class="cell v2"><span>v2 Overhaul — Slide ${i + 1}</span><img src="data:image/png;base64,${v2B64}"></div>
    </div>`);
  }
  await page.setViewportSize({ width: 1800, height: 2200 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:15px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:22px;font-weight:700}
    .row{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid #1E293B}
    .cell{background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    .cell.v2{border-color:#0D9488}
    span{display:block;font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px}
  </style></head><body><h1>Less Is More — Three-Way Comparison (Baseline vs v1 vs v2)</h1>${rows.join('')}</body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

function buildDeck(studio, spec) {
  const created = studio.execute({
    operation: 'createDeck',
    title: spec.title,
    locale: spec.locale,
    requestId: `${spec.slug}-create`,
  });
  let deck = created;
  const commands = [{ operation: 'applyTheme', theme: spec.theme }];
  const slideIds = [deck.slides[0].id];

  for (let i = 1; i < spec.slides.length; i++) {
    const sid = uid(`${spec.slug}-slide-${i}`);
    slideIds.push(sid);
    commands.push({ operation: 'addSlide', slideId: sid, afterId: slideIds[i - 1] });
  }

  spec.slides.forEach((s, idx) => {
    const slideId = slideIds[idx];
    commands.push({ operation: 'switchTemplate', slideId, template: s.template });
    if (s.layout) commands.push({ operation: 'setSlideLayout', slideId, layout: s.layout });
    commands.push({ operation: 'updateSlide', slideId, title: s.title, body: s.body ?? '' });
    if (s.items?.length) commands.push({ operation: 'updateSmartItems', slideId, items: s.items });
    if (s.rows?.length) commands.push({ operation: 'updateDataset', slideId, rows: s.rows });
    if (s.chartStyle) commands.push({ operation: 'updateChartStyle', slideId, style: s.chartStyle });
    if (s.visualData) commands.push({ operation: 'updateVisualData', slideId, visualData: s.visualData });
    if (s.notes) commands.push({ operation: 'updateNotes', slideId, notes: s.notes });
    if (s.shapes?.length) {
      for (const shape of s.shapes) {
        commands.push({ operation: 'insertElement', slideId, element: shape });
      }
    }
  });

  if (spec.sources?.length) {
    for (const source of spec.sources) commands.push({ operation: 'upsertSource', source });
  }

  try {
    for (let i = 0; i < commands.length; i += 30) {
      const slice = commands.slice(i, i + 30);
      deck = studio.execute({
        operation: 'batch_commands',
        deckId: deck.id,
        expectedRevision: deck.revision,
        requestId: `${spec.slug}-compose-${i}`,
        commands: slice,
      });
    }
  } catch (err) {
    throw new Error(`buildDeck failed for ${spec.slug}: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }

  const imgCommands = [];
  spec.slides.forEach((s, idx) => {
    if (s.imageSha) {
      imgCommands.push({
        operation: 'insertElement',
        slideId: slideIds[idx],
        element: {
          id: uid(`${spec.slug}-img-${idx}`),
          shape: 'image',
          geometry: s.imageGeometry ?? { x: 1080, y: 260, width: 760, height: 520 },
          fill: '#FFFFFF',
          assetSha256: s.imageSha,
        },
      });
    }
  });
  if (imgCommands.length) {
    deck = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: deck.revision,
      requestId: `${spec.slug}-images`,
      commands: imgCommands,
    });
  }

  return deck;
}

async function exportAndRecord(studio, page, deck, spec, outDir) {
  await mkdir(outDir, { recursive: true });
  const validation = studio.validateDeck(deck.id, deck.revision, [spec.locale]);
  const preflight = studio.preflightDeck(deck.id, deck.revision, spec.locale);
  assert.equal(validation.ok, true, `${spec.slug} validation failed: ${JSON.stringify(validation)}`);
  assert.equal(preflight.ready, true, `${spec.slug} preflight failed: ${JSON.stringify(preflight.deckFindings)} / ${JSON.stringify(preflight.slideCritiques.flatMap((s) => s.critique.issues))}`);

  const slidePngs = [];
  for (const [idx, slide] of deck.slides.entries()) {
    const svgOut = await studio.exportDeck({
      deckId: deck.id, expectedRevision: deck.revision, format: 'svg', locale: spec.locale, slideIds: [slide.id],
    });
    const pngOut = await studio.exportDeck({
      deckId: deck.id, expectedRevision: deck.revision, format: 'png', locale: spec.locale, slideIds: [slide.id],
    });
    const num = String(idx + 1).padStart(2, '0');
    const pngPath = join(outDir, `slide-${num}.png`);
    await writeFile(join(outDir, `slide-${num}.svg`), svgOut.bytes);
    await writeFile(pngPath, pngOut.bytes);
    slidePngs.push(pngPath);
  }

  const pdfOut = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format: 'pdf', locale: spec.locale });
  await writeFile(join(outDir, `${spec.slug}.pdf`), pdfOut.bytes);

  const pptxOut = await studio.exportDeck({
    deckId: deck.id, expectedRevision: deck.revision, format: 'pptx', locale: spec.locale, includeNotes: true,
  });
  await writeFile(join(outDir, `${spec.slug}.pptx`), pptxOut.bytes);
  await writeFile(join(outDir, `${spec.slug}-pptx-fidelity.json`), JSON.stringify(pptxOut.fidelity, null, 2));

  await renderContactSheet(page, `${spec.title} (${spec.theme.id} · ${spec.locale} · Rubric ${preflight.rubric.total}/100)`, slidePngs, join(outDir, 'contact-sheet.png'));

  return {
    slug: spec.slug,
    title: spec.title,
    theme: spec.theme.id,
    locale: spec.locale,
    slideCount: deck.slides.length,
    validationOk: validation.ok,
    preflightReady: preflight.ready,
    blockingCount: preflight.blockingCount,
    warningCount: preflight.warningCount,
    rubric: preflight.rubric,
    storyAudit: preflight.storyAudit,
    deckFindings: preflight.deckFindings,
    compositionFingerprints: preflight.compositionFingerprints,
    pptxDiagnostics: pptxOut.fidelity.diagnostics,
    slidePngs,
    pptxPath: join(outDir, `${spec.slug}.pptx`),
  };
}

async function main() {
  const studio = new Studio(':memory:');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1600, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  try {
    const baselineNotes = await loadBaselineNotes();
    assert.equal(baselineNotes.length, 5, 'Expected 5 baseline speaker notes from Less-Is-More-Performance-2.pptx');
    const footer = 'Nguyễn Thái Hảo | SE220990';

    // Crisp deterministic local PNG assets (Brand logos + architectural editorial hero + ultra-wide stress image)
    const logoLightAsset = await synthPngAsset(page, studio, 240, 72, `
      <div style="width:240px;height:72px;display:flex;align-items:center;gap:12px;background:transparent;font-family:system-ui,sans-serif;">
        <div style="width:44px;height:44px;border-radius:10px;background:#0F766E;display:flex;align-items:center;justify-content:center;color:#FFF;font-weight:800;font-size:24px;">A</div>
        <div style="color:#0F172A;font-weight:800;font-size:22px;letter-spacing:-0.02em;">ACME LABS</div>
      </div>`, true);
    const logoDarkAsset = await synthPngAsset(page, studio, 240, 72, `
      <div style="width:240px;height:72px;display:flex;align-items:center;gap:12px;background:transparent;font-family:system-ui,sans-serif;">
        <div style="width:44px;height:44px;border-radius:10px;background:#2DD4BF;display:flex;align-items:center;justify-content:center;color:#0F172A;font-weight:800;font-size:24px;">A</div>
        <div style="color:#F8FAFC;font-weight:800;font-size:22px;letter-spacing:-0.02em;">ACME LABS</div>
      </div>`, true);
    const heroPhotoAsset = await synthPngAsset(page, studio, 1600, 900, `
      <div style="width:1600px;height:900px;background:linear-gradient(125deg,#1C1917 0%,#292524 38%,#7C2D12 72%,#D97706 100%);position:relative;">
        <div style="position:absolute;right:120px;top:90px;width:540px;height:720px;border-radius:24px;background:linear-gradient(180deg,rgba(255,255,255,0.22),rgba(255,255,255,0.04));border:2px solid rgba(255,255,255,0.25);"></div>
        <div style="position:absolute;right:210px;top:180px;width:360px;height:360px;border-radius:999px;background:radial-gradient(circle,#FDE68A 0%,#D97706 55%,transparent 75%);opacity:0.85;"></div>
        <div style="position:absolute;right:160px;bottom:140px;width:460px;height:140px;border-radius:16px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.2);"></div>
      </div>`);
    const splitStudioAsset = await synthPngAsset(page, studio, 960, 900, `
      <div style="width:960px;height:900px;background:linear-gradient(155deg,#0F172A 0%,#1E293B 55%,#0F766E 100%);position:relative;">
        <div style="position:absolute;inset:72px;border-radius:24px;border:2px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.06);"></div>
        <div style="position:absolute;left:140px;top:150px;width:680px;height:38px;border-radius:8px;background:rgba(45,212,191,0.35);"></div>
        <div style="position:absolute;left:140px;top:240px;width:440px;height:440px;border-radius:24px;background:rgba(255,255,255,0.12);"></div>
      </div>`);
    const reflectedStudioAsset = await synthPngAsset(page, studio, 960, 900, `
      <div style="width:960px;height:900px;background:linear-gradient(145deg,#201A22 0%,#593028 66%,#B7703F 100%);position:relative;overflow:hidden">
        <div style="position:absolute;inset:100px 135px 85px 160px;background:linear-gradient(115deg,#482B32 0%,#B07958 100%);border-radius:340px 340px 12px 12px;box-shadow:30px 28px 65px rgba(32,21,24,0.48)"></div>
        <div style="position:absolute;left:265px;top:250px;width:420px;height:480px;background:linear-gradient(130deg,#F4D1A4 0%,#B7724E 77%);border-radius:260px 260px 6px 6px;box-shadow:inset 15px -25px 55px rgba(79,28,20,0.4)"></div>
        <div style="position:absolute;left:355px;top:545px;width:250px;height:205px;border-radius:65% 50% 16px 16px;background:#4A3238;box-shadow:16px 23px 48px rgba(35,20,26,0.44)"></div>
      </div>`);
    const wideStressAsset = await synthPngAsset(page, studio, 1500, 480, `
      <div style="width:1500px;height:480px;background:linear-gradient(90deg,#1E3A8A,#0D9488,#B45309);"></div>`);

    // 1. Less Is More v2 Overhaul
    const lessIsMoreV2Spec = {
      slug: 'less-is-more',
      title: 'Less Is More',
      locale: 'en-US',
      theme: { id: 'minimal-swiss', name: 'Minimal Swiss' },
      slides: [
        {
          template: { id: 'stackDiagram' },
          layout: 'compare-clean',
          title: 'Less Is More',
          body: 'Look at these two ways to express the exact same rule.',
          items: [
            {
              id: uid('lim2-1a'),
              badge: 'A',
              accentColor: '#64748B',
              title: 'Option A',
              body: 'When you study, choose one task and finish it before you start another one.',
            },
            {
              id: uid('lim2-1b'),
              badge: 'B',
              accentColor: '#0F766E',
              title: 'Option B',
              body: 'Finish one task before starting another.',
            },
          ],
          visualData: {
            subtitle: 'Which one is easier to read — A or B?',
            footer,
          },
          notes: baselineNotes[0],
        },
        {
          template: { id: 'textgrid_vertical_icons' },
          layout: 'open-metaphor',
          title: 'Too much. Too fast.',
          body: 'What went wrong in my first presentation on smartphone notifications.',
          items: [
            {
              id: uid('lim2-2a'),
              icon: 'layers',
              accentColor: '#0F766E',
              title: 'Too much information',
              body: 'Prepared too many facts and numbers for one short talk.',
            },
            {
              id: uid('lim2-2b'),
              icon: 'gauge',
              accentColor: '#D97706',
              title: 'Nervous & too fast',
              body: 'Spoke quickly under pressure and forgot planned details.',
            },
            {
              id: uid('lim2-2c'),
              icon: 'users',
              state: 'active',
              accentColor: '#0369A1',
              title: "Teacher's feedback",
              body: 'Slow down and look at the audience more while speaking.',
            },
          ],
          visualData: {
            subtitle: 'Lesson learned: A good talk is about what people understand, not how much we say.',
            footer,
          },
          notes: baselineNotes[1],
        },
        {
          template: { id: 'stackDiagram' },
          layout: 'priority-focus',
          title: 'One task at a time',
          body: 'Pick one important task, finish it cleanly, and leave the rest for later.',
          items: [
            {
              id: uid('lim2-3a'),
              state: 'active',
              badge: 'FOCUS NOW',
              icon: 'book-open',
              title: 'Homework first',
              body: 'Give full attention to one primary study task until it is done.',
            },
            { id: uid('lim2-3b'), icon: 'message-square', title: 'Messages', body: 'Check after finishing.' },
            { id: uid('lim2-3c'), icon: 'languages', title: 'English practice', body: 'Next scheduled block.' },
            { id: uid('lim2-3d'), icon: 'clipboard-check', title: 'Review & pack bag', body: 'Final wrap-up tonight.' },
          ],
          visualData: { footer },
          notes: baselineNotes[2],
        },
        {
          template: { id: 'stackDiagram' },
          layout: 'visual-before-after',
          title: 'Keep what matters',
          body: 'Remove extra words so you have time to look up and explain clearly.',
          items: [
            {
              id: uid('lim2-4a'),
              badge: 'BEFORE',
              title: 'Too many words',
              body: 'Audience reads dense paragraphs instead of listening.',
            },
            {
              id: uid('lim2-4b'),
              badge: 'AFTER',
              icon: 'lightbulb',
              title: 'One clear idea',
              body: 'One clean picture leaves time to speak calmly.',
            },
          ],
          visualData: {
            visualComparison: {
              beforeLines: 9,
              afterHeadline: 'One Focused Idea',
              afterIcon: 'lightbulb',
            },
            subtitle: 'Ask yourself before designing: What do I want people to remember?',
            footer,
          },
          notes: baselineNotes[3],
        },
        {
          template: { id: 'headline2' },
          layout: 'manifesto',
          title: 'Do less. Do it better.',
          body: 'Less does not mean doing nothing — keep what is essential, one task and one idea at a time.',
          visualData: {
            subtitle: 'KEY TAKEAWAY',
            footer,
          },
          notes: baselineNotes[4],
        },
      ],
    };

    const limDeck = buildDeck(studio, lessIsMoreV2Spec);
    const limSummary = await exportAndRecord(studio, page, limDeck, lessIsMoreV2Spec, 'artifacts/benchmarks/less-is-more/v2-improved');
    await renderThreeWaySheet(
      page,
      'artifacts/benchmarks/less-is-more/baseline',
      'artifacts/benchmarks/less-is-more/v1-improved',
      limSummary.slidePngs,
      'artifacts/benchmarks/less-is-more/three-way-comparison.png',
    );

    const corpusSpecs = [
      // 2. Branded Corporate EN
      {
        slug: 'branded-corporate-en',
        title: 'Acme Edge Platform Review',
        locale: 'en-US',
        theme: {
          id: 'modern-technology',
          name: 'Acme Brand',
          accent: '#0F766E',
          brand: {
            organization: 'Acme Research Labs',
            primaryLogoSha256: logoLightAsset.sha256,
            darkLogoSha256: logoDarkAsset.sha256,
            logoPlacement: 'top-right',
            logoMaxHeight: 40,
            secondaryAccent: '#D97706',
          },
          master: {
            header: { show: true, style: 'minimal', label: 'ACME TELEMETRY REVIEW', showProgress: true },
            footer: { left: 'Acme Research Labs', center: 'Q4 Engineering Brief', showSlideNumber: true, showTotalSlides: true },
            suppressOn: ['cover', 'statement'],
          },
        },
        slides: [
          {
            template: { id: 'title' },
            title: 'Regional Edge Telemetry Cut Latency by 42%',
            body: 'Q4 infrastructure review across global read clusters.',
            items: [
              { id: uid('bc-1a'), title: 'Scope', body: '4 global production regions' },
              { id: uid('bc-1b'), title: 'Author', body: 'Platform Core Team' },
            ],
            notes: 'Open with the flagship latency result.',
          },
          {
            template: { id: 'textBoxGrid' },
            layout: 'bento',
            title: 'Three architecture changes drove every gain.',
            body: '',
            items: [
              { id: uid('bc-2a'), badge: 'CORE WIN', icon: 'zap', state: 'active', accentColor: '#0F766E', title: 'P95 read latency fell 310ms to 180ms', body: 'Signed edge read replicas handle verified queries locally.' },
              { id: uid('bc-2b'), icon: 'shield-check', accentColor: '#0369A1', title: 'Zero stale commits', body: 'Revision tokens fence stale reads cleanly.' },
              { id: uid('bc-2c'), icon: 'cpu', accentColor: '#D97706', title: '31% lower origin CPU', body: 'Origin clusters stay cool under Q4 load.' },
            ],
            notes: 'Explain asymmetric priority on edge caching.',
          },
          {
            template: { id: 'compare_horizontal_bars' },
            title: 'Cache-hit ratio jumped cleanly across every region.',
            body: '',
            visualData: {
              valueUnit: '%',
              sourceLabel: 'Synthetic Q2 vs Q3 Telemetry',
              categories: ['US-East', 'EU-Central', 'AP-Southeast', 'SA-East'],
              series: [
                { name: 'Q2 Baseline', values: [54, 48, 41, 36] },
                { name: 'Q3 Edge Cache', values: [86, 82, 79, 71] },
              ],
            },
            notes: 'Highlight largest relative lift in AP-Southeast.',
          },
          {
            template: { id: 'table-v2' },
            title: 'Cluster SLA & cost breakdown',
            body: '',
            visualData: {
              sourceLabel: 'Q4 Cluster Cost Ledger (Synthetic)',
              table: {
                headers: ['Cluster', 'P95 Latency', 'Cost / M req', 'SLA'],
                rows: [
                  ['US-East Edge', '165 ms', '$0.82', '99.98%'],
                  ['EU-Central Edge', '182 ms', '$0.88', '99.97%'],
                  ['AP-Southeast Edge', '194 ms', '$0.94', '99.95%'],
                  ['Fleet Average', '180 ms', '$0.88', '99.97%'],
                ],
                align: ['left', 'right', 'right', 'right'],
                highlightRow: 0,
                summaryRow: true,
              },
            },
            notes: 'Highlight US-East benchmark row and fleet summary.',
          },
          {
            template: { id: 'headline2' },
            layout: 'manifesto',
            title: 'Fast by default. Verified everywhere.',
            body: 'One caching layer delivered speed, durability, and lower cloud cost.',
            visualData: { subtitle: 'NEXT STEP · Q1 ROLLOUT' },
            notes: 'Deliver crisp manifesto closing.',
          },
        ],
      },
      // 3. Photo Editorial EN
      {
        slug: 'photo-editorial-en',
        title: 'Calm Spatial Design',
        locale: 'en-US',
        theme: { id: 'editorial-premium', name: 'Editorial Premium' },
        slides: [
          {
            template: { id: 'image' },
            layout: 'photo-full-bleed',
            title: 'Space shapes how people think.',
            body: 'Editorial framing pairs full-bleed light with purposeful silence.',
            visualData: {
              subtitle: 'ARCHITECTURAL MONOGRAPH',
              sourceLabel: 'Studio Daylight Series',
              mediaMeta: { assetSha256: heroPhotoAsset.sha256, fit: 'cover', overlay: 'gradient-left', alt: 'Warm daylight studio composition' },
            },
            notes: 'Pause for 3 seconds on the full-bleed hero frame.',
          },
          {
            template: { id: 'image' },
            layout: 'photo-split-left',
            title: 'Frame the focal object cleanly.',
            body: 'Side-by-side splits dedicate half the canvas to atmospheric imagery without forcing text overlays.',
            visualData: {
              mediaMeta: { assetSha256: splitStudioAsset.sha256, fit: 'cover', mask: 'rounded', caption: 'Split-left photographic study with rounded framing' },
            },
            notes: 'Walk through the asymmetric balance.',
          },
          {
            template: { id: 'textgrid_vertical_icons' },
            layout: 'open-metaphor',
            title: 'Three tactile rules guide every spread.',
            body: '',
            items: [
              { id: uid('pe-3a'), icon: 'sun', title: 'Warm light', body: 'Preserve directional contrast around focal shapes.' },
              { id: uid('pe-3b'), icon: 'frame', state: 'active', title: 'Crop with intent', body: 'Fill frames cleanly with cover geometry.' },
              { id: uid('pe-3c'), icon: 'feather', title: 'Edit ruthlessly', body: 'Remove every element not carrying meaning.' },
            ],
            notes: 'Connect photographic framing to slide brevity.',
          },
          {
            template: { id: 'image' },
            layout: 'photo-split-right',
            title: 'Mirror splits to reset visual rhythm.',
            body: 'Reversing image and typography placement prevents repetitive scanning fatigue across middle slides.',
            visualData: {
              mediaMeta: { assetSha256: reflectedStudioAsset.sha256, fit: 'cover', mask: 'rounded', caption: 'Warm architectural study with a single focal object' },
            },
            notes: 'Note the intentional direction reversal.',
          },
          {
            template: { id: 'headline2' },
            layout: 'manifesto',
            title: 'Every pixel earns its silence.',
            body: 'Designed restraint invites audiences to look closer and remember longer.',
            visualData: { subtitle: 'CLOSING MAXIM' },
            notes: 'Close calmly.',
          },
        ],
      },
      // 4. Scientific Research VI
      {
        slug: 'scientific-research-vi',
        title: 'Nghiên cứu Độ cô đọng Trang chiếu',
        locale: 'vi-VN',
        theme: { id: 'scientific-research', name: 'Scientific Research' },
        slides: [
          {
            template: { id: 'title' },
            title: 'Ảnh hưởng của mật độ chữ đến khả năng ghi nhớ',
            body: 'Báo cáo minh họa tổng hợp (dữ liệu giả lập kiểm thử hệ thống).',
            items: [
              { id: uid('sr-c1'), title: 'Phương pháp', body: 'Thử nghiệm đối chứng 2 nhóm' },
              { id: uid('sr-c2'), title: 'Ngôn ngữ', body: 'Tiếng Việt có dấu đầy đủ' },
            ],
            notes: 'Giới thiệu câu hỏi nghiên cứu và bối cảnh thử nghiệm minh họa.',
          },
          {
            template: { id: 'research-method' },
            title: 'Thiết kế thực nghiệm đối chứng',
            body: 'Cấu trúc hóa câu hỏi, phương pháp, mẫu và giới hạn.',
            visualData: {
              research: {
                question: 'Trang chiếu ít chữ hơn có tăng điểm nhớ ý chính không?',
                method: 'Hai nhóm nghe cùng bài giảng 15 phút với hai bộ trang chiếu.',
                sample: 'n = 48 (dữ liệu tổng hợp)',
                results: 'Nhóm trang chiếu cô đọng trả lời đúng cao hơn ở bài kiểm tra nhanh.',
                limitation: 'Mẫu minh họa tổng hợp, không đại diện nghiên cứu thực địa.',
                source: 'Bộ dữ liệu kiểm thử tổng hợp SlideForge',
              },
            },
            notes: 'Nêu rõ giới hạn dữ liệu minh họa tổng hợp.',
          },
          {
            template: { id: 'chart_line' },
            layout: 'split-left',
            title: 'Tỷ lệ ghi nhớ theo tuần',
            body: 'Tuần 3 không thu thập dữ liệu nên giữ khoảng trống rõ ràng.',
            chartStyle: { showEndLabels: true, showLegend: false, focusSeriesIndex: 0, referenceLine: { label: 'Ngưỡng mục tiêu', value: 70 } },
            visualData: {
              valueUnit: '%',
              sourceLabel: 'Dữ liệu tổng hợp minh họa',
              categories: ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5'],
              series: [
                { name: 'Cô đọng', values: [86, 82, null, 79, 80] },
                { name: 'Dày đặc', values: [75, 62, null, 50, 44] },
              ],
            },
            notes: 'Giải thích khoảng trống Tuần 3 không nội suy giả.',
          },
          {
            template: { id: 'table-v2' },
            title: 'So sánh chỉ số trình bày',
            body: 'Các giá trị tổng hợp minh họa phục vụ kiểm thử bảng biểu.',
            visualData: {
              sourceLabel: 'Bảng tổng hợp kiểm thử (mẫu)',
              table: {
                headers: ['Chỉ tiêu', 'Cô đọng', 'Dày đặc'],
                rows: [
                  ['Số từ trung bình / trang', 28, 114],
                  ['Cỡ chữ thân tối thiểu (px)', 30, 18],
                  ['Thời gian quét ý chính (giây)', 3.2, 11.5],
                ],
                align: ['left', 'right', 'right'],
                highlightRow: 2,
              },
            },
            notes: 'Đọc các con số với đơn vị rõ ràng.',
          },
          {
            template: { id: 'citation-list' },
            title: 'Tài liệu tham khảo minh họa',
            body: 'Nguồn mẫu kiểm thử cấu trúc trích dẫn học thuật.',
            visualData: {
              citations: [
                { key: '[1]', authors: 'Nguyễn, A.', year: 2025, title: 'Nguyên tắc thiết kế bài giảng trực quan', venue: 'Tạp chí Giáo dục (Mẫu)' },
                { key: '[2]', authors: 'Trần, B.', year: 2024, title: 'Tải nhận thức trong trình chiếu học thuật', venue: 'Hội thảo Sư phạm (Mẫu)' },
              ],
            },
            notes: 'Tổng kết nguồn tham khảo.',
          },
        ],
      },
      // 5. Technical Architecture EN
      {
        slug: 'technical-architecture-en',
        title: 'SlideForge Engine Architecture',
        locale: 'en-US',
        theme: { id: 'modern-technology', name: 'Modern Technology' },
        slides: [
          {
            template: { id: 'title' },
            title: 'SlideForge Scene & MCP Pipeline',
            body: 'Single-authority compilation from semantic commands to verified outputs.',
            items: [
              { id: uid('ta-c1'), title: 'Clients', body: 'Studio UI & MCP SDK' },
              { id: uid('ta-c2'), title: 'Authority', body: 'SQLite CAS revisions' },
            ],
            notes: 'Open with single scene compiler architecture.',
          },
          {
            template: { id: 'architecture' },
            title: 'Typed request & validation flow',
            body: 'Every client mutation routes through revision checks and layout gates.',
            visualData: {
              diagram: {
                nodes: [
                  { id: 'cli', label: 'MCP / Studio', role: 'api' },
                  { id: 'svc', label: 'Studio Service', role: 'service' },
                  { id: 'val', label: 'Layout Fits?', role: 'decision' },
                  { id: 'db', label: 'SQLite Store', role: 'database' },
                  { id: 'rep', label: 'Repair Slide', role: 'process' },
                ],
                edges: [
                  { from: 'cli', to: 'svc', label: 'CAS' },
                  { from: 'svc', to: 'val' },
                  { from: 'val', to: 'db', label: 'Commit' },
                  { from: 'val', to: 'rep', label: 'Reflow' },
                ],
              },
            },
            notes: 'Walk through the CAS guard and repair path.',
          },
          {
            template: { id: 'code' },
            layout: 'split-left',
            title: 'Atomic batch command contract',
            body: 'Idempotency and revision locks reject stale concurrent edits.',
            visualData: {
              codeBlock: {
                language: 'ts',
                code: "const deck = studio.execute({\n  operation: 'batch_commands',\n  deckId,\n  expectedRevision: 3,\n  requestId: 'req-001',\n  commands: [{ operation: 'updateText', slideId, title, body }]\n});",
                highlightLines: [4, 5],
              },
            },
            notes: 'Point to expectedRevision and requestId.',
          },
          {
            template: { id: 'chart_column' },
            layout: 'split-right',
            title: 'Illustrative compile latency (ms)',
            body: 'Synthetic timing distribution across slide complexity tiers.',
            visualData: {
              valueUnit: 'ms',
              sourceLabel: 'Local synthetic timing benchmark',
              categories: ['Cover', 'Cards', 'Flowchart', 'Chart'],
              series: [{ name: 'Compile p50', values: [4.2, 5.1, 7.8, 6.4] }],
            },
            notes: 'Highlight sub-10ms scene compilation.',
          },
          {
            template: { id: 'textBoxGrid' },
            layout: 'bento',
            title: 'Architectural guarantees across four layers',
            body: '',
            items: [
              { id: uid('ta-i1'), icon: 'shield-check', state: 'active', accentColor: '#2563EB', title: 'Strict Zod runtime validation at every trust boundary', body: 'Invalid commands reject atomically without partial state drift.' },
              { id: uid('ta-i2'), icon: 'layers', title: 'Single scene graph', body: 'SVG, PNG, PDF, PPTX read one IR.' },
              { id: uid('ta-i3'), icon: 'lock', title: 'Private notes', body: 'Notes stay out of audience builds.' },
              { id: uid('ta-i4'), icon: 'check-circle-2', title: 'Parity verified', body: '67 MCP & Studio actions tested.' },
            ],
            notes: 'Summarize 4-item bento guarantees.',
          },
        ],
      },
      // 6. Financial Review EN
      {
        slug: 'financial-review-en',
        title: 'Quarterly Lab Budget Review',
        locale: 'en-US',
        theme: { id: 'academic-professional', name: 'Academic Professional' },
        slides: [
          {
            template: { id: 'title' },
            title: 'Annual Grant & Operating Review',
            body: 'Synthetic financial walkthrough with cumulative waterfall verification.',
            notes: 'Opening slide for financial review.',
          },
          {
            template: { id: 'big-numbers' },
            title: 'The grant has $50k left after Q3',
            body: 'Synthetic portfolio figures through the end of Q3.',
            visualData: {
              metrics: [
                { label: 'Opening Grant', value: 240, unit: 'k USD', context: 'Approved annual allocation' },
                { label: 'Spent through Q3', value: 190, unit: 'k USD', context: '79% of the annual grant' },
                { label: 'Available for Q4', value: 50, unit: 'k USD', emphasis: 'hero' },
              ],
            },
            notes: 'The portfolio table reconciles 240 thousand USD allocated, 190 spent and 50 remaining. Spending is 79% of the allocation, rounded to a whole percent.',
          },
          {
            template: { id: 'chart_waterfall' },
            title: 'Grant allocation bridge',
            body: 'Separate synthetic example with a partner contribution.',
            visualData: {
              valueUnit: 'k USD',
              sourceLabel: 'Synthetic partner-funded scenario',
              waterfall: [
                { kind: 'opening', label: 'Opening', value: 240 },
                { kind: 'change', label: 'Equipment', value: -65 },
                { kind: 'change', label: 'Match', value: 45 },
                { kind: 'subtotal', label: 'Mid-Year' },
                { kind: 'change', label: 'Fieldwork', value: -30 },
                { kind: 'total', label: 'Closing' },
              ],
            },
            notes: 'Walk through the subtotal and final balance.',
          },
          {
            template: { id: 'table-v2' },
            title: 'Department variance summary',
            body: '',
            visualData: {
              sourceLabel: 'Synthetic Q3 portfolio · USD thousands',
              table: {
                headers: ['Division', 'Allocated', 'Spent', 'Remaining'],
                rows: [
                  ['Compute', 110, 92, 18],
                  ['Fieldwork', 80, 58, 22],
                  ['Equipment', 50, 40, 10],
                  ['Total Portfolio', 240, 190, 50],
                ],
                align: ['left', 'right', 'right', 'right'],
                summaryRow: true,
              },
            },
            notes: 'Point to bold top-ruled Total Portfolio row.',
          },
          {
            template: { id: 'headline2' },
            layout: 'light',
            title: 'Clear numbers build trust.',
            body: 'Explicit subtotals, units, and source labels eliminate ambiguity.',
            items: [
              { id: uid('fr-c1'), title: 'Verify math', body: 'Derive totals from typed changes.' },
              { id: uid('fr-c2'), title: 'Label units', body: 'Always state currency and scope.' },
            ],
            visualData: { subtitle: 'SUMMARY PRINCIPLE' },
            notes: 'Close financial review.',
          },
        ],
      },
      // 7. Dark Keynote VI
      {
        slug: 'dark-keynote-vi',
        title: 'Trình Chiếu Hội Trường Tối',
        locale: 'vi-VN',
        theme: { id: 'dark-professional', name: 'Dark Professional' },
        slides: [
          {
            template: { id: 'title' },
            title: 'Quy trình Tạo Slide Chuyên Nghiệp',
            body: 'Từ ý tưởng cô đọng đến kiểm chứng trực quan trên màn hình lớn.',
            notes: 'Mở đầu bài trình bày hội trường tối.',
          },
          {
            template: { id: 'step_chevrons' },
            title: 'Bốn bước biên soạn chuẩn',
            body: 'Luôn kiểm tra bản dựng thực tế trước khi xuất bản.',
            items: [
              { id: uid('dk-1'), icon: 'compass', title: 'Lập kế hoạch', body: 'Xác định thông điệp cốt lõi.' },
              { id: uid('dk-2'), icon: 'layout-grid', title: 'Chọn bố cục', body: 'Khớp cấu trúc thông tin.' },
              { id: uid('dk-3'), icon: 'eye', title: 'Kiểm tra ảnh', body: 'Soát lỗi chữ và tương phản.' },
              { id: uid('dk-4'), icon: 'check-circle-2', title: 'Hoàn thiện', body: 'Xuất tệp và ghi chú riêng.' },
            ],
            notes: 'Giải thích từng bước trong quy trình.',
          },
          {
            template: { id: 'action-number' },
            title: 'Độ tương phản trên nền tối',
            body: 'Giữ tỷ lệ tương phản đạt chuẩn WCAG AA cho mọi nhãn dữ liệu.',
            visualData: {
              metrics: [{ label: 'Tỷ lệ tương phản tối thiểu', value: 4.5, unit: ':1', context: 'Chữ thân trên nền tối #0B1220' }],
            },
            notes: 'Nhấn mạnh độ đọc trên máy chiếu hội trường.',
          },
          {
            template: { id: 'headline2' },
            layout: 'manifesto',
            title: 'Rõ ràng tạo nên sức thuyết phục.',
            body: 'Ánh sáng, tỷ lệ và trật tự thị giác dẫn dắt sự chú ý của khán giả.',
            visualData: { subtitle: 'THÔNG ĐIỆP KẾT' },
            notes: 'Kết thúc bài thuyết trình.',
          },
        ],
      },
      // 8. Startup Launch EN
      {
        slug: 'startup-launch-en',
        title: 'Kestrel Cloud Launch',
        locale: 'en-US',
        theme: {
          id: 'modern-technology',
          name: 'Kestrel Indigo',
          accent: '#4F46E5',
          brand: { organization: 'Kestrel Systems', darkLogoSha256: logoDarkAsset.sha256, primaryLogoSha256: logoLightAsset.sha256, logoPlacement: 'top-right', logoMaxHeight: 38 },
        },
        slides: [
          {
            template: { id: 'image' },
            layout: 'photo-full-bleed',
            title: 'Zero-config previews for every commit.',
            body: 'Ephemeral environments spun up in under four seconds.',
            visualData: {
              subtitle: 'PRODUCT LAUNCH · V2.4',
              mediaMeta: { assetSha256: heroPhotoAsset.sha256, fit: 'cover', overlay: 'gradient-left' },
            },
            notes: 'Hero product reveal.',
          },
          {
            template: { id: 'textBoxGrid' },
            layout: 'bento',
            title: 'Built for high-velocity engineering teams.',
            body: '',
            items: [
              { id: uid('sl-2a'), badge: 'NEW', icon: 'rocket', state: 'active', accentColor: '#4F46E5', title: '3.4s cold preview boot using copy-on-write snapshots', body: 'Every pull request boots with seeded test state.' },
              { id: uid('sl-2b'), icon: 'lock', accentColor: '#0F766E', title: 'Scoped RBAC', body: 'Signed per-branch preview URLs.' },
              { id: uid('sl-2c'), icon: 'activity', accentColor: '#D97706', title: 'Live trace stream', body: 'Inspect stdout inside browser panes.' },
            ],
            notes: 'Walk through the hero speed claim.',
          },
          {
            template: { id: 'compare_horizontal_bars' },
            title: 'Preview provisioning time cut across all stacks.',
            body: '',
            visualData: {
              valueUnit: 's',
              sourceLabel: 'Internal Provisioning Benchmark (Synthetic)',
              categories: ['Next.js', 'Rust API', 'Python ML', 'Monorepo'],
              series: [
                { name: 'v1 Provision', values: [48, 62, 74, 95] },
                { name: 'v2 CoW Snapshot', values: [4, 7, 11, 14] },
              ],
            },
            notes: 'Show provisioning reduction across runtimes.',
          },
          {
            template: { id: 'headline2' },
            layout: 'manifesto',
            title: 'Review software running, not screenshots.',
            body: 'Available today for local teams and self-hosted clusters.',
            visualData: { subtitle: 'GET STARTED' },
            notes: 'Launch closing.',
          },
        ],
      },
      // 9. Longform Seminar EN (8 slides, rhythmic variety + master progress bar)
      {
        slug: 'longform-seminar-en',
        title: 'Designing High-Trust Presentations',
        locale: 'en-US',
        theme: {
          id: 'minimal-swiss',
          name: 'Seminar Master',
          master: {
            header: { show: true, style: 'minimal', label: 'DESIGN SEMINAR SERIES', showProgress: true },
            footer: { left: 'Design Systems Seminar', showSlideNumber: true, showTotalSlides: true },
            suppressOn: ['cover'],
          },
        },
        slides: [
          { template: { id: 'title' }, title: 'Designing High-Trust Presentations', body: 'An 8-slide field guide to signal, pace, and visual truth.', notes: 'Opening.' },
          {
            template: { id: 'agenda' },
            title: 'Session Roadmap',
            body: '',
            items: [
              { id: uid('ls-2a'), title: 'One claim per frame', body: 'Separate spoken nuance from visual anchors.' },
              { id: uid('ls-2b'), title: 'Encode relationships', body: 'Match layout geometry to conceptual structure.' },
              { id: uid('ls-2c'), title: 'Verify exported pixels', body: 'Audit charts, contrast, and PPTX fidelity.' },
            ],
            notes: 'Agenda overview.',
          },
          {
            template: { id: 'textgrid_vertical_icons' },
            layout: 'open-metaphor',
            title: 'Three cognitive traps weaken talks.',
            body: '',
            items: [
              { id: uid('ls-3a'), icon: 'file-warning', title: 'Wall of bullets', body: 'Forces split reading vs listening.' },
              { id: uid('ls-3b'), icon: 'boxes', state: 'active', title: 'Card monoculture', body: 'Same 3-box grid on every slide.' },
              { id: uid('ls-3c'), icon: 'alert-triangle', title: 'Unlabeled axes', body: 'Missing units invite mistrust.' },
            ],
            notes: 'Diagnose common slide failures.',
          },
          {
            template: { id: 'chart_line' },
            layout: 'split-left',
            title: 'Recall holds longer with concise visuals',
            body: 'Illustrative retention decay curves with 70% comprehension target.',
            chartStyle: { showEndLabels: true, focusSeriesIndex: 0, referenceLine: { label: 'Target', value: 70 } },
            visualData: {
              valueUnit: '%',
              sourceLabel: 'Illustrative Seminar Study',
              categories: ['Day 0', 'Day 1', 'Day 3', 'Day 7'],
              series: [
                { name: 'Visual First', values: [92, 84, 79, 75] },
                { name: 'Text Dense', values: [88, 64, 49, 36] },
              ],
            },
            notes: 'Interpret retention curve.',
          },
          {
            template: { id: 'stackDiagram' },
            layout: 'priority-focus',
            title: 'Design the hero takeaway first',
            body: '',
            items: [
              { id: uid('ls-5a'), state: 'active', badge: 'ANCHOR', icon: 'target', title: 'Core claim drives slide layout', body: 'Choose one dominant question or metric before adding detail.' },
              { id: uid('ls-5b'), icon: 'scissors', title: 'Trim filler prose', body: 'Move nuance to speaker notes.' },
              { id: uid('ls-5c'), icon: 'ruler', title: 'Verify 80px margins', body: 'Protect room framing.' },
            ],
            notes: 'Focus on priority.',
          },
          {
            template: { id: 'stackDiagram' },
            layout: 'visual-before-after',
            title: 'Visual proof beats dense narration',
            body: '',
            items: [
              { id: uid('ls-6a'), badge: 'BEFORE', title: 'Word-wall slide', body: '10 sentences competing at 18px.' },
              { id: uid('ls-6b'), badge: 'AFTER', icon: 'sparkles', title: 'Focused visual anchor', body: 'Clear icon, crisp headline, open margins.' },
            ],
            visualData: { visualComparison: { beforeLines: 10, afterHeadline: 'Clear Anchor', afterIcon: 'sparkles' } },
            notes: 'Show visual transformation.',
          },
          {
            template: { id: 'table-v2' },
            title: 'Pre-delivery verification checklist',
            body: '',
            visualData: {
              sourceLabel: 'Seminar QA Standard',
              table: {
                headers: ['Gate', 'Check', 'Threshold'],
                rows: [
                  ['Contrast', 'WCAG AA body & labels', '>= 4.5:1'],
                  ['Diversity', 'Consecutive layout repeats', '< 3 slides'],
                  ['Notes', 'Private cues excluded', '0 leaks'],
                ],
                align: ['left', 'left', 'right'],
                highlightRow: 1,
              },
            },
            notes: 'Walk through the verification table.',
          },
          {
            template: { id: 'headline2' },
            layout: 'manifesto',
            title: 'Design is argument made visible.',
            body: 'Respect your audience with clarity, evidence, and breathing room.',
            visualData: { subtitle: 'SEMINAR CLOSING' },
            notes: 'Closing line.',
          },
        ],
      },
      // 10. Edge Case Stress Deck
      {
        slug: 'edge-case-stress',
        title: 'Edge Case & Diacritics Stress Suite',
        locale: 'vi-VN',
        theme: { id: 'editorial-premium', name: 'Stress Theme' },
        slides: [
          {
            template: { id: 'title' },
            title: 'Kiểm thử dấu tiếng Việt và tỷ lệ khung ảnh cực biên',
            body: 'Đo lường độ chính xác của thuật toán ngắt dòng, khuyết dữ liệu và cắt ảnh cover.',
            notes: 'Kiểm tra dấu tiếng Việt trên phông chữ serif.',
          },
          {
            template: { id: 'image' },
            layout: 'photo-split-left',
            title: 'Ảnh siêu rộng 3:1 tự động cắt tỷ lệ cover gọn khung',
            body: 'Khung 50/50 giữ nguyên bố cục ngay cả khi ảnh gốc có tỷ lệ rộng 1500×480.',
            visualData: {
              mediaMeta: { assetSha256: wideStressAsset.sha256, fit: 'cover', mask: 'rounded', caption: 'Ảnh tỷ lệ 3.125:1 giữ bố cục cân đối' },
            },
            notes: 'Kiểm tra cover fit và rounded clip.',
          },
          {
            template: { id: 'chart_waterfall' },
            title: 'Biến động âm và tổng trung gian trên biểu đồ thác',
            body: 'Kiểm thử nhãn số âm lớn và thanh nối cộng dồn.',
            visualData: {
              valueUnit: 'tỷ',
              sourceLabel: 'Dữ liệu kiểm thử biên tổng hợp',
              waterfall: [
                { kind: 'opening', label: 'Đầu kỳ', value: 120 },
                { kind: 'change', label: 'Điều chỉnh giảm sâu', value: -165 },
                { kind: 'subtotal', label: 'Âm ròng' },
                { kind: 'change', label: 'Phục hồi quý IV', value: 95 },
                { kind: 'total', label: 'Cuối kỳ' },
              ],
            },
            notes: 'Kiểm tra nhãn dưới trục 0.',
          },
          {
            template: { id: 'table-v2' },
            title: 'Bảng nhiều dòng có ký tự đặc biệt và căn lề phải',
            body: '',
            visualData: {
              sourceLabel: 'Bộ kiểm thử định dạng số vi-VN',
              table: {
                headers: ['Tuyến kiểm thử', 'Mẫu (n)', 'Độ lệch', 'Kết luận'],
                rows: [
                  ['Dấu ghép NFD/NFC', 1200, '+0.0%', 'Đạt chuẩn'],
                  ['Khoảng trống null', 48, '—', 'An toàn'],
                  ['Dòng tổng kết', 1248, '0.0%', 'Hợp lệ'],
                ],
                align: ['left', 'right', 'right', 'center'],
                summaryRow: true,
              },
            },
            notes: 'Kiểm tra dấu, gạch ngang null, và dòng tổng kết.',
          },
        ],
      },
    ];

    const limResult = limSummary;
    const corpusResults = [];
    for (const spec of corpusSpecs) {
      const deck = buildDeck(studio, spec);
      const summary = await exportAndRecord(studio, page, deck, spec, join('artifacts/benchmarks/generalization', spec.slug));
      corpusResults.push(summary);
    }

    const report = {
      generatedAt: new Date().toISOString(),
      lessIsMore: limResult,
      generalization: corpusResults,
      totals: {
        decksRendered: 1 + corpusResults.length,
        allValidated: limResult.validationOk && corpusResults.every((r) => r.validationOk),
        allPreflightReady: limResult.preflightReady && corpusResults.every((r) => r.preflightReady),
        meanRubricScore: Number(([limResult, ...corpusResults].reduce((s, r) => s + r.rubric.total, 0) / (1 + corpusResults.length)).toFixed(1)),
      },
    };
    await writeFile('artifacts/benchmarks/summary.json', JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ generatedAt: report.generatedAt, totals: report.totals, decks: [limResult, ...corpusResults].map((r) => ({ slug: r.slug, slides: r.slideCount, rubric: r.rubric.total, warnings: r.warningCount })) }, null, 2));
  } finally {
    await browser.close();
    studio.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
