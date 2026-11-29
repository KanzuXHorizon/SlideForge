import { mkdtemp, readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { prepareImage } from '../../packages/assets/dist/index.js';
import { readArchive } from '../../packages/importer/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';

test('compare local source thumbnail and actual SlideForge scene for every RAW slide', async ({ page }) => {
  const directory = await mkdtemp(join(tmpdir(), 'slideforge-private-visual-'));
  const studio = new Studio(join(directory, 'compare.sqlite'));
  const destination = 'artifacts/private-raw-review';
  await mkdir(destination, { recursive: true });
  const inventory = JSON.parse(await readFile('fixtures/private/inventory.json', 'utf8'));
  const results = [];
  const screen = [];
  try {
    await page.route(/^https?:\/\//, (route) => route.abort());
    await page.setContent('<!doctype html><html lang="en"><style>body{margin:16px;font:16px system-ui;background:#e8edf2;color:#192c48}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}figure{margin:0}img{width:100%;aspect-ratio:16/9;display:block;object-fit:contain;background:white}</style><main></main></html>');
    await page.setViewportSize({ width: 980, height: 760 });
    for (const [archiveIndex, item] of inventory.fixtures.entries()) {
      const bytes = await readFile(item.path);
      const [{ deck }, reference] = await Promise.all([
        studio.importRaw(bytes),
        readArchive(bytes, (path) => path === 'data.json' || path.startsWith('thumbnails/')),
      ]);
      const raw = JSON.parse(reference.files.get('data.json').toString());
      const ids = Object.entries(raw.presentation.slideRefs).sort((a, b) => a[1] - b[1]).map(([id]) => id);
      for (const [index, slide] of deck.slides.entries()) {
        const sourceId = ids[index];
        const rawThumbs = Object.keys(raw.slides[sourceId].thumbnails);
        const matches = [...reference.files.keys()].filter((path) => path.startsWith('thumbnails/') &&
          (path.includes(sourceId) || rawThumbs.some((thumb) => path.includes(thumb))));
        expect(matches.length).toBe(1);
        const referenceImage = prepareImage(reference.files.get(matches[0]), 'private-reference');
        const source = `data:${referenceImage.descriptor.mime};base64,${referenceImage.bytes.toString('base64')}`;
        const generated = 'data:image/svg+xml;base64,' + Buffer.from(studio.slideSvg(deck.id, slide.id)).toString('base64');
        screen.push({ source, generated, name: `Archive ${archiveIndex + 1} · Slide ${index + 1}` });
      }
    }
    const compared = await page.evaluate(async (slides) => {
      const main = document.querySelector('main');
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 54;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      async function load(uri, captions) {
        const image = new Image();
        image.alt = captions;
        image.src = uri;
        await image.decode();
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        caption.textContent = captions;
        figure.append(caption, image);
        main.append(figure);
        context.fillStyle = 'white';
        context.fillRect(0, 0, 96, 54);
        context.drawImage(image, 0, 0, 96, 54);
        return { width: image.naturalWidth, height: image.naturalHeight, pixels: context.getImageData(0, 0, 96, 54).data };
      }
      const output = [];
      for (const { source, generated, name } of slides) {
        const original = await load(source, name + ' · Source');
        const studio = await load(generated, name + ' · SlideForge');
        let total = 0;
        for (let offset = 0; offset < original.pixels.length; offset++) total += Math.abs(original.pixels[offset] - studio.pixels[offset]);
        let nonBackgroundSamples = 0;
        for (let offset = 0; offset < studio.pixels.length; offset += 4) {
          if (studio.pixels[offset] !== studio.pixels[0] || studio.pixels[offset + 1] !== studio.pixels[1] ||
              studio.pixels[offset + 2] !== studio.pixels[2]) nonBackgroundSamples++;
        }
        output.push({
          renderedWidth: studio.width,
          renderedHeight: studio.height,
          sourceWidth: original.width,
          sourceHeight: original.height,
          meanAbsoluteRgbaDifference: Number((total / original.pixels.length / 255).toFixed(4)),
          nonBackgroundSamples,
        });
      }
      return output;
    }, screen);
    results.push(...compared);
    expect(results).toHaveLength(18);
    for (const row of results) {
      expect(row.renderedWidth).toBe(1920);
      expect(row.renderedHeight).toBe(1080);
      expect(row.sourceWidth).toBeGreaterThan(0);
      expect(row.meanAbsoluteRgbaDifference).toBeGreaterThan(0);
      expect(row.nonBackgroundSamples).toBeGreaterThan(10);
    }
    await page.screenshot({ path: join(destination, 'comparisons.png'), fullPage: true });
    await writeFile(join(destination, 'comparison.json'), JSON.stringify(results, null, 2) + '\n');
  } finally {
    studio.close();
    await rm(directory, { recursive: true });
  }
});
