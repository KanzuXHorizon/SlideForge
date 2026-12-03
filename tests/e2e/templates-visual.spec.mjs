import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { Studio } from '../../packages/service/dist/index.js';
import { sampleSlideForTemplate, templateRegistry } from '../../packages/templates/dist/index.js';
import { buildPresetTracks } from '../../packages/motion/dist/index.js';
import { compileSlide } from '../../packages/service/dist/compile.js';
import { renderSvg } from '../../packages/renderer/dist/index.js';
import { prepareImage } from '../../packages/assets/dist/index.js';

const examples = [
  ['cover', 'Field research seminar', 'Methods, findings and next studies', []],
  ['list', 'What we checked', 'Three sources of evidence', ['Sampling windows', 'Hardware calibration', 'Independent review']],
  ['cards', 'Evidence from the field', 'Three parts of the assessment', ['Field observations', 'Measurements', 'Follow-up interviews']],
  ['icon-grid', 'Data quality controls', 'Checks applied before analysis', ['Repeat readings', 'Record provenance', 'Log exceptions']],
  ['process', 'Research workflow', 'From planning to publication', ['Recruit', 'Measure', 'Analyze']],
  ['dashboard', 'Pilot outcomes', 'Sample counts and observed differences', ['24 observations', 'Two sites']],
];

const catalogShowcase = [
  'big-numbers', 'chart_column', 'chart_line', 'chart_waterfall', 'chart_pie', 'xygraph',
  'vennDiagram', 'swot_diagram', 'flow_chart', 'timeline', 'orgchart', 'table-v2',
  'gantt_chart', 'calendar-month', 'kanban', 'math', 'code', 'bilingual',
];

async function renderGrid(page, renders, outPath) {
  await page.setViewportSize({ width: 1380, height: 850 });
  await page.setContent('<!doctype html><html lang="en"><style>body{font:15px system-ui;margin:18px;background:#e9eff5;color:#192c48}main{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}figure{margin:0}img{display:block;width:100%;aspect-ratio:16/9;border:1px solid #d7e0e8}figcaption{font-weight:600;margin-top:4px}</style><main></main></html>');
  const dimensions = await page.evaluate(async (values) => {
    const main = document.querySelector('main');
    return Promise.all(values.map(async ({ id, source }) => {
      const image = new Image();
      image.src = source;
      image.alt = id;
      const figure = document.createElement('figure');
      const caption = document.createElement('figcaption');
      caption.textContent = id;
      figure.append(image, caption);
      main.append(figure);
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }));
  }, renders);
  expect(dimensions).toEqual(renders.map(() => [1920, 1080]));
  await page.screenshot({ path: outPath, fullPage: true });
}

test('cover composition retains real attached artwork alongside measured text', async ({ page }) => {
  const artwork = prepareImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520"><rect width="400" height="520" fill="#DDE3E9"/><path d="M 30 452 L 128 128 L 222 330 L 329 76 L 383 452 Z" fill="#155B98"/><circle cx="108" cy="97" r="37" fill="#BB671A"/></svg>'));
  const slide = sampleSlideForTemplate('title', 'vi-VN');
  const scene = compileSlide({ ...slide, reference: {
    template: 'title', items: [], charts: [], images: [artwork.descriptor.sha256],
  } }, undefined, 'vi-VN', { id: 'editorial-premium' });
  const svg = renderSvg(scene, (hash) => hash === artwork.descriptor.sha256
    ? { mime: artwork.descriptor.mime, base64: artwork.bytes.toString('base64') }
    : undefined);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.setContent(`<!doctype html><html lang="vi"><body style="margin:0">${svg}</body></html>`);
  await expect(page.locator('svg image')).toHaveCount(1);
  await expect(page.locator('svg image')).toHaveAttribute('href', /^data:image\/svg\+xml;base64,/);
  await page.evaluate(() => document.fonts.ready);
  await mkdir('artifacts/polish/measured-covers-final', { recursive: true });
  await page.screenshot({ path: 'artifacts/polish/measured-covers-final/editorial-artwork-vi.png' });
});

test('render and inspect distinct first-wave academic templates', async ({ page }) => {
  const folder = await mkdtemp(join(tmpdir(), 'slideforge-template-'));
  const studio = new Studio(join(folder, 'templates.sqlite'));
  try {
    const renders = [];
    for (const [id, title, body, names] of examples) {
      const starting = studio.execute({ operation: 'createDeck', title, requestId: 'deck-' + id });
      const slideId = starting.slides[0].id;
      const template = id === 'list' ? { id, columns: 3, marker: 'number' } : { id };
      const items = names.map((name, index) => ({
        id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, title: name,
        body: ['First observation from the pilot.', 'Threshold checked during fieldwork.', 'Flag open questions for review.'][index],
        icon: ['check', 'diamond', 'circle'][index],
      }));
      const current = studio.execute({
        operation: 'batch_commands', deckId: starting.id, expectedRevision: 1, requestId: 'update-' + id,
        commands: [
          { operation: 'updateText', slideId, title, body },
          { operation: 'switchTemplate', slideId, template },
          { operation: 'updateSmartItems', slideId, items },
          ...(id === 'dashboard' ? [{
            operation: 'updateDataset', slideId, rows: [{ label: 'Hà Nội', value: 24 }, { label: 'Huế', value: -12 }],
          }] : []),
        ],
      });
      expect(current.slides[0].template.id).toBe(id);
      const svg = studio.slideSvg(current.id, slideId);
      expect(svg).toContain(title);
      for (const name of names) expect(svg).toContain(name);
      renders.push({
        id,
        source: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'),
        hash: createHash('sha256').update(svg).digest('hex'),
      });
    }
    expect(new Set(renders.map(({ hash }) => hash)).size).toBe(examples.length);
    await mkdir('artifacts/template-slice', { recursive: true });
    await renderGrid(page, renders, 'artifacts/template-slice/first-wave.png');
  } finally {
    studio.close();
    await rm(folder, { recursive: true });
  }
});

test('render EN/VI catalog contact sheets and motion preset frames', async ({ page }) => {
  const studio = new Studio(':memory:');
  try {
    await mkdir('artifacts/visual', { recursive: true });
    await mkdir('artifacts/motion', { recursive: true });
    for (const locale of ['en-US', 'vi-VN']) {
      const renders = catalogShowcase.map((id) => {
        const slide = sampleSlideForTemplate(id, locale);
        const deck = {
          version: 1, id: '00000000-0000-4000-8000-000000000009', revision: 1,
          title: 'Showcase', sourceLocale: locale, slides: [slide],
        };
        const svg = studio.revisionSvg(deck, slide.id, undefined, locale);
        return { id: `${id} (${locale})`, source: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') };
      });
      await renderGrid(page, renders, locale === 'en-US' ? 'artifacts/visual/catalog-en.png' : 'artifacts/visual/catalog-vi.png');
    }

    const created = studio.execute({ operation: 'createDeck', title: 'Motion presets', requestId: 'vis-mot-1' });
    const slideId = created.slides[0].id;
    const motion = {
      stages: [{ id: 'enter', trigger: 'onEnter' }],
      tracks: [
        ...buildPresetTracks('slide-in-left', 'title', 'enter'),
        ...buildPresetTracks('bar-grow', 'chart', 'enter'),
      ],
    };
    const updated = studio.execute({
      operation: 'batch_commands',
      deckId: created.id,
      expectedRevision: 1,
      requestId: 'vis-mot-2',
      commands: [
        { operation: 'updateText', slideId, title: 'Preset Frame Contact Sheet', body: 'Start, mid and end frames' },
        { operation: 'updateDataset', slideId, rows: [{ label: 'Hà Nội', value: 42 }, { label: 'Huế', value: -14 }] },
        { operation: 'updateMotion', slideId, motion },
      ],
    });
    const motionFrames = [0, 200, 400].map((t) => ({
      id: `${t} ms`,
      source: 'data:image/svg+xml;base64,' + Buffer.from(studio.revisionSvg(updated, slideId, { timeMs: t, reduced: false })).toString('base64'),
    }));
    await renderGrid(page, motionFrames, 'artifacts/motion/presets-contact.png');
  } finally {
    studio.close();
  }
});

for (const locale of ['en-US', 'vi-VN']) {
  test(`render every registered catalog template in ${locale}`, async ({ page }) => {
    const studio = new Studio(':memory:');
    try {
      await mkdir('artifacts/visual/full-catalog', { recursive: true });
      const perSheet = 18;
      for (let start = 0; start < templateRegistry.length; start += perSheet) {
        const renders = templateRegistry.slice(start, start + perSheet).map(({ id }) => {
          const slide = sampleSlideForTemplate(id, locale);
          const deck = {
            version: 1,
            id: '00000000-0000-4000-8000-000000000009',
            revision: 1,
            title: 'Full catalog review',
            sourceLocale: locale,
            slides: [slide],
          };
          const svg = studio.revisionSvg(deck, slide.id, undefined, locale);
          return { id, source: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') };
        });
        const sheet = String(start / perSheet + 1).padStart(2, '0');
        await renderGrid(page, renders, `artifacts/visual/full-catalog/${locale}-${sheet}.png`);
      }
    } finally {
      studio.close();
    }
  });
}
