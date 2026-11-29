import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { Studio } from '../../packages/service/dist/index.js';

const examples = [
  ['cover', 'Field research seminar', 'Methods, findings and next studies', []],
  ['list', 'What we checked', 'Three sources of evidence', ['Sampling windows', 'Hardware calibration', 'Independent review']],
  ['cards', 'Evidence from the field', 'Three parts of the assessment', ['Field observations', 'Measurements', 'Follow-up interviews']],
  ['icon-grid', 'Data quality controls', 'Checks applied before analysis', ['Repeat readings', 'Record provenance', 'Log exceptions']],
  ['process', 'Research workflow', 'From planning to publication', ['Recruit', 'Measure', 'Analyze']],
  ['dashboard', 'Pilot outcomes', 'Sample counts and observed differences', ['24 observations', 'Two sites']],
];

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
    expect(dimensions).toEqual(examples.map(() => [1920, 1080]));
    await mkdir('artifacts/template-slice', { recursive: true });
    await page.screenshot({ path: 'artifacts/template-slice/first-wave.png', fullPage: true });
  } finally {
    studio.close();
    await rm(folder, { recursive: true });
  }
});
