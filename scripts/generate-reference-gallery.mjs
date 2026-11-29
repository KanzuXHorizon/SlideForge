import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { Studio } from '../packages/service/dist/index.js';

const uid = (seed) => {
  const h = createHash('sha256').update(seed).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '5' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
};

async function synthPngAsset(page, studio, width, height, html, omitBackground = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><html><body style="margin:0;overflow:hidden;width:${width}px;height:${height}px;background:transparent;">${html}</body></html>`);
  const png = await page.screenshot({ type: 'png', omitBackground });
  return studio.importLocalAsset(Buffer.from(png));
}

async function renderGrid(page, title, entries, outPath) {
  const cards = [];
  for (const entry of entries) {
    const b64 = (await readFile(entry.pngPath)).toString('base64');
    cards.push(`<figure><figcaption>${entry.label}</figcaption><img src="data:image/png;base64,${b64}"></figure>`);
  }
  await page.setViewportSize({ width: 1800, height: 1200 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:15px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:22px;font-weight:700}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    figure{margin:0;background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    figcaption{font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:8px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px}
  </style></head><body><h1>${title}</h1><div class="grid">${cards.join('')}</div></body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

async function renderSample(studio, dir, key, theme, slideCmds, locale = 'en-US') {
  const deck = studio.execute({ operation: 'createDeck', title: `Gallery ${key}`, locale, requestId: `gal-c-${key}` });
  const sid = deck.slides[0].id;
  const commands = [{ operation: 'applyTheme', theme }, ...slideCmds(sid)];
  const updated = studio.execute({ operation: 'batch_commands', deckId: deck.id, expectedRevision: deck.revision, requestId: `gal-b-${key}`, commands });
  const val = studio.validateDeck(updated.id, updated.revision, [locale]);
  assert.equal(val.ok, true, `Gallery ${key} validation failed: ${JSON.stringify(val)}`);
  const pngOut = await studio.exportDeck({ deckId: updated.id, expectedRevision: updated.revision, format: 'png', locale, slideIds: [sid] });
  const pngPath = join(dir, `${key}.png`);
  await writeFile(pngPath, pngOut.bytes);
  return pngPath;
}

async function main() {
  const outDir = 'artifacts/reference-gallery';
  await mkdir(outDir, { recursive: true });
  const studio = new Studio(':memory:');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1600, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  try {
    const heroPhoto = await synthPngAsset(page, studio, 1600, 900, `
      <div style="width:1600px;height:900px;background:linear-gradient(135deg,#0F172A 0%,#1E293B 45%,#0F766E 85%,#14B8A6 100%);position:relative;">
        <div style="position:absolute;right:120px;top:110px;width:520px;height:680px;border-radius:28px;border:2px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.08);"></div>
        <div style="position:absolute;right:210px;top:220px;width:340px;height:340px;border-radius:999px;background:radial-gradient(circle,#99F6E4,transparent 72%);opacity:0.75;"></div>
      </div>`);
    const logoLight = await synthPngAsset(page, studio, 220, 64, `
      <div style="width:220px;height:64px;display:flex;align-items:center;gap:10px;font-family:system-ui,sans-serif;">
        <div style="width:38px;height:38px;border-radius:9px;background:#0F766E;color:#FFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;">S</div>
        <span style="color:#0F172A;font-weight:800;font-size:20px;">SLIDEFORGE</span>
      </div>`, true);

    // Sheet 1: All 6 Built-in Themes
    const themes = [
      { id: 'editorial-premium', name: 'Editorial Premium', desc: 'Warm ivory paper, Lora serif + coral terracotta' },
      { id: 'academic-professional', name: 'Academic Professional', desc: 'Clean lecture ivory, navy ink, elevated cards' },
      { id: 'minimal-swiss', name: 'Minimal Swiss', desc: 'Swiss grid precision, sharp edges, open lines' },
      { id: 'scientific-research', name: 'Scientific Research', desc: 'High-clarity journal typography, open charts' },
      { id: 'modern-technology', name: 'Modern Technology', desc: 'Crisp tech slate, electric blue accents' },
      { id: 'dark-professional', name: 'Dark Professional', desc: 'Stage-ready obsidian canvas, bright cyan' },
    ];
    const themeEntries = [];
    for (const t of themes) {
      const pngPath = await renderSample(studio, outDir, `theme-${t.id}`, { id: t.id, name: t.name }, (sid) => [
        { operation: 'switchTemplate', slideId: sid, template: { id: 'textBoxGrid' } },
        { operation: 'setSlideLayout', slideId: sid, layout: 'bento' },
        { operation: 'updateText', slideId: sid, title: `${t.name} Theme System`, body: t.desc },
        {
          operation: 'updateSmartItems', slideId: sid, items: [
            { id: uid(`th-${t.id}-1`), icon: 'sparkles', state: 'active', badge: 'PRIMARY', title: 'Typography & contrast calibrated', body: 'WCAG AA >= 4.5:1 verified automatically.' },
            { id: uid(`th-${t.id}-2`), icon: 'palette', title: 'Tokens', body: 'Semantic accent + surface tiers.' },
            { id: uid(`th-${t.id}-3`), icon: 'grid', title: 'Bento grid', body: 'Asymmetric visual hierarchy.' },
          ],
        },
      ]);
      themeEntries.push({ label: `${t.name} (${t.id})`, pngPath });
    }
    await renderGrid(page, 'SlideForge Reference Gallery — 6 Built-in Theme Families', themeEntries, join(outDir, 'themes-gallery.png'));

    // Sheet 2: Adaptive Layout Archetypes
    const archetypes = [
      {
        key: 'arch-compare-clean',
        label: 'stackDiagram / compare-clean',
        theme: { id: 'minimal-swiss', name: 'Minimal Swiss' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'stackDiagram' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'compare-clean' },
          { operation: 'updateText', slideId: sid, title: 'Compare cleanly without color bias', body: '' },
          { operation: 'updateSmartItems', slideId: sid, items: [
            { id: uid('ar-cc1'), badge: 'A', accentColor: '#64748B', title: 'Option A', body: 'Verbose nested sentence structure.' },
            { id: uid('ar-cc2'), badge: 'B', accentColor: '#0F766E', title: 'Option B', body: 'Direct, scannable action sentence.' },
          ] },
        ],
      },
      {
        key: 'arch-open-metaphor',
        label: 'textgrid_vertical_icons / open-metaphor',
        theme: { id: 'editorial-premium', name: 'Editorial' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'textgrid_vertical_icons' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'open-metaphor' },
          { operation: 'updateText', slideId: sid, title: 'Unboxed open-metaphor composition', body: '' },
          { operation: 'updateSmartItems', slideId: sid, items: [
            { id: uid('ar-om1'), icon: 'layers', title: 'Structure', body: 'Chunk information logically.' },
            { id: uid('ar-om2'), icon: 'gauge', state: 'active', title: 'Cadence', body: 'Breathe between slides.' },
            { id: uid('ar-om3'), icon: 'target', title: 'Clarity', body: 'Emphasize one focal beat.' },
          ] },
        ],
      },
      {
        key: 'arch-priority-focus',
        label: 'stackDiagram / priority-focus',
        theme: { id: 'minimal-swiss', name: 'Minimal Swiss' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'stackDiagram' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'priority-focus' },
          { operation: 'updateText', slideId: sid, title: 'Priority-focus hero vs calm secondary stack', body: '' },
          { operation: 'updateSmartItems', slideId: sid, items: [
            { id: uid('ar-pf1'), state: 'active', badge: 'PRIMARY', icon: 'target', title: 'One dominant focus', body: 'Left 52% hero owns immediate attention.' },
            { id: uid('ar-pf2'), icon: 'inbox', title: 'Deferred item 1', body: 'Calm secondary tier.' },
            { id: uid('ar-pf3'), icon: 'clock', title: 'Deferred item 2', body: 'Zero competing arrows.' },
          ] },
        ],
      },
      {
        key: 'arch-visual-ba',
        label: 'stackDiagram / visual-before-after',
        theme: { id: 'academic-professional', name: 'Academic' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'stackDiagram' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'visual-before-after' },
          { operation: 'updateText', slideId: sid, title: 'Visual Before / After slide miniature mockup', body: '' },
          { operation: 'updateSmartItems', slideId: sid, items: [
            { id: uid('ar-vb1'), badge: 'BEFORE', title: 'Dense text wall', body: 'Paragraph competes with speech.' },
            { id: uid('ar-vb2'), badge: 'AFTER', icon: 'sparkles', title: 'Serene focal anchor', body: 'Audience stays engaged.' },
          ] },
          { operation: 'updateVisualData', slideId: sid, visualData: { visualComparison: { beforeLines: 9, afterHeadline: 'Single Focal Idea', afterIcon: 'sparkles' } } },
        ],
      },
      {
        key: 'arch-photo-bleed',
        label: 'image / photo-full-bleed',
        theme: { id: 'editorial-premium', name: 'Editorial' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'image' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'photo-full-bleed' },
          { operation: 'updateText', slideId: sid, title: 'Full-bleed photography with directional scrim', body: 'Automatic WCAG contrast inversion over media.' },
          { operation: 'updateVisualData', slideId: sid, visualData: { subtitle: 'PHOTO HERO', mediaMeta: { assetSha256: heroPhoto.sha256, fit: 'cover', overlay: 'gradient-left' } } },
        ],
      },
      {
        key: 'arch-manifesto',
        label: 'headline2 / manifesto + Brand Master',
        theme: {
          id: 'modern-technology',
          name: 'Branded Master',
          brand: { organization: 'SlideForge', primaryLogoSha256: logoLight.sha256, logoPlacement: 'top-right', logoMaxHeight: 38 },
          master: { header: { show: true, style: 'minimal', label: 'REFERENCE GALLERY', showProgress: true }, footer: { left: 'SlideForge System', center: 'Gallery v2', showSlideNumber: true, showTotalSlides: true } },
        },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'headline2' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'manifesto' },
          { operation: 'updateText', slideId: sid, title: 'Say less. Show truth.', body: 'Ultra-scale statement display paired with Brand Kit & 3-zone Master footer.' },
          { operation: 'updateVisualData', slideId: sid, visualData: { subtitle: 'MANIFESTO DISPLAY' } },
        ],
      },
    ];
    const archEntries = [];
    for (const a of archetypes) {
      const pngPath = await renderSample(studio, outDir, a.key, a.theme, a.cmds);
      archEntries.push({ label: a.label, pngPath });
    }
    await renderGrid(page, 'SlideForge Reference Gallery — Adaptive Layout Archetypes', archEntries, join(outDir, 'archetypes-gallery.png'));

    // Sheet 3: Data Visualization & Tables
    const charts = [
      {
        key: 'viz-dumbbell',
        label: 'compare_horizontal_bars (Dumbbell Gap)',
        theme: { id: 'scientific-research', name: 'Scientific' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'compare_horizontal_bars' } },
          { operation: 'updateText', slideId: sid, title: 'Dumbbell chart highlights Before -> After shifts', body: '' },
          { operation: 'updateVisualData', slideId: sid, visualData: { valueUnit: '%', sourceLabel: 'Telemetry Q2 vs Q3', categories: ['North', 'Europe', 'APAC'], series: [{ name: 'Q2', values: [45, 52, 39] }, { name: 'Q3', values: [81, 84, 77] }] } },
        ],
      },
      {
        key: 'viz-line',
        label: 'chart_line (Null Gap + Reference + End Labels)',
        theme: { id: 'scientific-research', name: 'Scientific' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'chart_line' } },
          { operation: 'setSlideLayout', slideId: sid, layout: 'split-left' },
          { operation: 'updateText', slideId: sid, title: 'Honest missing-period gaps', body: 'Direct endpoint labels keep eyes off legends.' },
          { operation: 'updateChartStyle', slideId: sid, style: { showEndLabels: true, showLegend: false, focusSeriesIndex: 0, referenceLine: { label: 'Goal', value: 75 } } },
          { operation: 'updateVisualData', slideId: sid, visualData: { valueUnit: '%', categories: ['W1', 'W2', 'W3', 'W4', 'W5'], series: [{ name: 'Focus', values: [88, 84, null, 81, 83] }, { name: 'Dense', values: [72, 60, null, 48, 42] }] } },
        ],
      },
      {
        key: 'viz-table',
        label: 'table-v2 (highlightRow + summaryRow)',
        theme: { id: 'minimal-swiss', name: 'Minimal Swiss' },
        cmds: (sid) => [
          { operation: 'switchTemplate', slideId: sid, template: { id: 'table-v2' } },
          { operation: 'updateText', slideId: sid, title: 'Tabular highlight & bold summary rule', body: '' },
          { operation: 'updateVisualData', slideId: sid, visualData: { sourceLabel: 'Synthetic Q4 Cost Table', table: { headers: ['Module', 'Before', 'After', 'Delta'], rows: [['Latency', 310, 180, '-42%'], ['CPU', 72, 49, '-32%'], ['Total Score', 68, 94, '+26']], align: ['left', 'right', 'right', 'right'], highlightRow: 0, summaryRow: true } } },
        ],
      },
    ];
    const vizEntries = [];
    for (const c of charts) {
      const pngPath = await renderSample(studio, outDir, c.key, c.theme, c.cmds);
      vizEntries.push({ label: c.label, pngPath });
    }
    await renderGrid(page, 'SlideForge Reference Gallery — Data Visualizations & Tables', vizEntries, join(outDir, 'dataviz-gallery.png'));

    console.log('Generated Reference Gallery sheets in', outDir);
  } finally {
    await browser.close();
    studio.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
