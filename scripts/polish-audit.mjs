/* global document */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { Studio } from '../packages/service/dist/index.js';
import { extensionTemplates, referenceTemplates, sampleSlideForTemplate } from '../packages/templates/dist/index.js';

const args = process.argv.slice(2);
const tagIdx = args.indexOf('--tag');
const tag = tagIdx >= 0 && args[tagIdx + 1] ? args[tagIdx + 1].replace(/[^A-Za-z0-9_-]/g, '') : 'current';
const outDir = `artifacts/polish/${tag}`;
const slidesDir = `${outDir}/slides`;

const showcaseIds = [
  'title', 'big-numbers', 'chart_column', 'chart_bar', 'chart_line', 'chart_area',
  'chart_waterfall', 'chart_pie', 'slicechart', 'vennDiagram', 'flow_chart', 'bilingual',
];

await mkdir(slidesDir, { recursive: true });
const studio = new Studio(':memory:');
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const targetTemplates = [...referenceTemplates, ...extensionTemplates];
  const hashes = new Set();
  let qualityPasses = 0;
  let qualityFails = 0;
  let genericTitles = 0;
  let textCount = 0;
  let textSizeSum = 0;
  let minFontSize = Infinity;
  const failures = [];

  for (const tpl of targetTemplates) {
    for (const locale of ['en-US', 'vi-VN']) {
      const slide = sampleSlideForTemplate(tpl.id, locale);
      if (/^(?:Sample:|Mẫu:)/u.test(slide.title)) genericTitles++;
      const q = studio.inspectQuality(slide, locale);
      if (q.ok) qualityPasses++;
      else {
        qualityFails++;
        failures.push({ id: tpl.id, locale, diagnostics: q.diagnostics });
      }
      const deck = {
        version: 1,
        id: '00000000-0000-4000-8000-0000000000aa',
        revision: 1,
        title: 'Polish Audit',
        sourceLocale: locale,
        slides: [slide],
      };
      const svg = studio.revisionSvg(deck, slide.id, undefined, locale);
      if (locale === 'en-US') hashes.add(createHash('sha256').update(svg).digest('hex'));
      for (const m of svg.matchAll(/font-size="(\d+(?:\.\d+)?)"/g)) {
        const size = Number(m[1]);
        textCount++;
        textSizeSum += size;
        if (size < minFontSize) minFontSize = size;
      }
      if (showcaseIds.includes(tpl.id)) {
        await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff">${svg}</body></html>`);
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: `${slidesDir}/${tpl.id}-${locale}.png` });
      }
    }
  }

  const denseChart = {
    ...sampleSlideForTemplate('chart_line', 'vi-VN'),
    title: 'Mười hai chuỗi theo dõi',
    body: 'Nét đường và màu phân biệt từng chuỗi trong chú giải.',
    chartStyle: { showLegend: true },
    visualData: {
      categories: Array.from({ length: 8 }, (_, index) => `T${index + 1}`),
      series: Array.from({ length: 12 }, (_, series) => ({
        name: `Đợt ${series + 1}`,
        values: Array.from({ length: 8 }, (_, category) =>
          5 + series * 3 + category * 0.5 + Math.sin(category * 0.8 + series * 0.6) * 1.8),
      })),
    },
  };
  const longFlow = {
    ...sampleSlideForTemplate('flow_chart', 'vi-VN'),
    title: 'Luồng duyệt hồ sơ',
    body: 'Nhãn dài tự xuống dòng trong khoảng nối.',
    visualData: { diagram: {
      nodes: [
        { id: 'receive', label: 'Tiếp nhận', role: 'start' },
        { id: 'check', label: 'Kiểm tra', role: 'decision' },
        { id: 'approve', label: 'Phê duyệt', role: 'step' },
        { id: 'record', label: 'Lưu hồ sơ', role: 'step' },
        { id: 'notify', label: 'Thông báo', role: 'end' },
      ],
      edges: [
        { from: 'receive', to: 'check' },
        { from: 'check', to: 'approve', label: 'Duyệt hồ sơ có đủ bằng chứng' },
        { from: 'approve', to: 'record' },
        { from: 'record', to: 'notify' },
      ],
    } },
  };
  for (const [name, slide, theme] of [
    ['dense-chart-light', denseChart, undefined],
    ['dense-chart-dark', denseChart, { id: 'dark-professional', name: 'Dark Professional' }],
    ['flowchart-long-label', longFlow, undefined],
  ]) {
    const deck = { version: 1, id: '00000000-0000-4000-8000-000000000ac', revision: 1,
      title: 'Visual stress fixtures', sourceLocale: 'vi-VN', slides: [slide], theme };
    const svg = studio.revisionSvg(deck, slide.id, undefined, 'vi-VN');
    await page.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${slidesDir}/${name}.png` });
  }

  // Theme comparison sheet if multiple themes are registered on Deck
  const themes = studio.listThemes();
  const themeCards = [];
  for (const theme of themes) {
    const baseSlide = sampleSlideForTemplate('chart_column', 'en-US');
    const deck = {
      version: 1,
      id: '00000000-0000-4000-8000-0000000000ab',
      revision: 1,
      title: 'Theme Comparison',
      theme: { id: theme.id, name: theme.name, accent: theme.accent, background: theme.background },
      slides: [baseSlide],
    };
    const svg = studio.revisionSvg(deck, baseSlide.id, undefined, 'en-US');
    themeCards.push({
      label: `${theme.name} (${theme.id})`,
      src: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'),
    });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.setContent('<!doctype html><html><style>body{margin:20px;font:14px system-ui;background:#e2e8f0;color:#0f172a}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0}img{width:100%;aspect-ratio:16/9;display:block;border:1px solid #cbd5e1}figcaption{margin-top:6px;font-weight:600}</style><main></main></html>');
  await page.evaluate(async (cards) => {
    const main = document.querySelector('main');
    for (const c of cards) {
      const fig = document.createElement('figure');
      const img = document.createElement('img');
      img.src = c.src;
      const cap = document.createElement('figcaption');
      cap.textContent = c.label;
      fig.append(img, cap);
      main.append(fig);
      await img.decode();
    }
  }, themeCards);
  await page.screenshot({ path: `${outDir}/themes-comparison.png`, fullPage: true });

  const summary = {
    tag,
    templatesAudited: targetTemplates.length,
    totalLocaleRenders: targetTemplates.length * 2,
    distinctEnSvgHashes: hashes.size,
    qualityPasses,
    qualityFails,
    genericSampleTitles: genericTitles,
    themesAvailable: themes.map((t) => t.id),
    avgFontSizePx: Number((textSizeSum / Math.max(1, textCount)).toFixed(1)),
    minFontSizePx: Number.isFinite(minFontSize) ? minFontSize : 0,
    failures: failures.slice(0, 10),
  };
  await writeFile(`${outDir}/audit.json`, JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify(summary));
} finally {
  await browser.close();
  studio.close();
}
